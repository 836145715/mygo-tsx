// Package compiler is the optional in-memory TSX compiler for mygo-tsx. It
// wraps esbuild's Go API, bundles @mygo-tsx/core as a built-in virtual module
// (the same ESM bundle embedded in runtime/) and produces a single-file ESM
// artifact with the static protocol metadata header that Engine.Load accepts.
//
// Core packages (protocol/, runtime/, reconciler/, adapter/, registry/, the
// root mygotsx package and packages/core) never import this package or
// esbuild; only hosts that need runtime TSX compilation pay the dependency
// cost.
package compiler

import (
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"path"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/evanw/esbuild/pkg/api"

	mygotsx "mygotsx"
	"mygotsx/protocol"
	"mygotsx/runtime"
)

// MaxTransformSourceBytes bounds an in-memory TSX source string accepted by
// TransformTSX / LoadTSX (2 MiB). Larger input is rejected before esbuild
// allocates parser state. TransformFS applies the same limit to each file it
// reads from the provided fs.FS.
const MaxTransformSourceBytes = 2 << 20

var disallowedImportPath = `^(?:(?:\.\.?(?:$|[/\\]))|[/\\]|[A-Za-z]:|(?i:file|https?|data):)`

const (
	fsEntryNamespace = "mygo-tsx-fs"
	fsPkgNamespace   = "mygo-tsx-pkg-"
	memoryNamespace  = "mygo-tsx"
	coreNamespace    = "mygo-tsx-core"
)

// Diagnostic is one structured compiler error or warning with location.
type Diagnostic struct {
	File   string
	Line   int
	Column int
	Text   string
}

// PackageSource makes a bare TSX package specifier available to TransformFS.
// For example {"mygoui-tsx", os.DirFS("packages/mygoui-tsx"), ""} bundles the
// workspace reference library from its package root. Entry is optional; when
// empty the compiler probes src/index.tsx, src/index.ts, index.tsx and
// index.ts. Relative imports inside the package resolve within FS, never on
// the host filesystem.
type PackageSource struct {
	Specifier string
	FS        fs.FS
	Entry     string
}

// TransformTSX compiles a TSX source string in memory into a single-file ESM
// artifact exporting __mygo_mount / __mygo_dispatch / __mygo_tsx_meta__ and
// default, with the static /* __MYGO_TSX_META__ ... */ header. @mygo-tsx/core
// and @mygo-tsx/core/jsx-runtime resolve to built-in virtual modules; the
// runtime's virtual __mygo_bridge module is the only external import.
//
// The compiler never reads the local filesystem: relative/absolute paths and
// file/URL schemes are rejected with a structured CompileError, while bare
// specifiers (such as registered "host:xxx" modules) stay external and are
// resolved by the Go runtime at Load time.
//
// On a syntax/compile failure, diagnostics contains every esbuild message
// (File/Line/Column/Text) and error is a *protocol.CompileError describing the
// first one.
func TransformTSX(filename, source string) ([]byte, []Diagnostic, error) {
	return TransformTSXContext(context.Background(), filename, source)
}

// TransformTSXContext is TransformTSX with context cancellation and the
// source size limit applied.
func TransformTSXContext(ctx context.Context, filename, source string) ([]byte, []Diagnostic, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, nil, &protocol.TimeoutError{Stage: "compile", Err: err}
	}
	if len(source) > MaxTransformSourceBytes {
		msg := fmt.Sprintf("mygo-tsx compiler: TSX source too large (%d bytes > %d limit)", len(source), MaxTransformSourceBytes)
		return nil, nil, &protocol.CompileError{File: filename, Message: msg, Err: fmt.Errorf("%s", msg)}
	}
	if filename == "" {
		filename = "ui.tsx"
	}
	absName := filename
	if abs, err := filepath.Abs(filename); err == nil {
		absName = abs
	}
	return runBuild(ctx, filename, absName, pluginForMemory(filename, source))
}

// TransformFS compiles the TSX entry (a slash-separated path in fsys) into the
// same single-file ESM artifact as TransformTSX. Relative imports resolve
// within fsys only; reads never touch the host filesystem. @mygo-tsx/core is
// built in; bare specifiers are either bundled from packages or left external
// for the Go runtime (host modules and services). Each file read from fsys is
// bounded by MaxTransformSourceBytes.
func TransformFS(ctx context.Context, fsys fs.FS, entry string, packages ...PackageSource) ([]byte, []Diagnostic, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, nil, &protocol.TimeoutError{Stage: "compile", Err: err}
	}
	if fsys == nil {
		return nil, nil, fsCompileError(entry, "mygo-tsx compiler: TransformFS requires a non-nil fs.FS")
	}
	cleanEntry := path.Clean(strings.TrimPrefix(strings.ReplaceAll(entry, "\\", "/"), "./"))
	if entry == "" || cleanEntry == "." || !fs.ValidPath(cleanEntry) {
		return nil, nil, fsCompileError(entry, fmt.Sprintf("mygo-tsx compiler: invalid entry path %q", entry))
	}
	resolvedEntry, err := resolveFSFile(fsys, cleanEntry)
	if err != nil {
		return nil, nil, fsCompileError(cleanEntry, fmt.Sprintf("mygo-tsx compiler: entry %s: %v", cleanEntry, err))
	}
	plugin, err := pluginForFS(fsys, resolvedEntry, packages)
	if err != nil {
		return nil, nil, fsCompileError(resolvedEntry, err.Error())
	}
	return runBuild(ctx, resolvedEntry, resolvedEntry, plugin)
}

func fsCompileError(file, msg string) *protocol.CompileError {
	return &protocol.CompileError{File: file, Message: msg, Err: fmt.Errorf("%s", msg)}
}

type fsRoot struct {
	fsys fs.FS
}

func pluginForMemory(filename, source string) api.Plugin {
	userPath := "/mygotsx/" + filepath.Base(filename)
	return api.Plugin{
		Name: "mygo-tsx-compiler",
		Setup: func(build api.PluginBuild) {
			registerCoreVirtuals(build)
			build.OnResolve(api.OnResolveOptions{Filter: `^mygo-tsx-user$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{Path: userPath, Namespace: memoryNamespace}, nil
			})
			build.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: memoryNamespace}, func(args api.OnLoadArgs) (api.OnLoadResult, error) {
				if args.Path == userPath {
					contents := source
					// No ResolveDir: the plugin resolves every import below and
					// never lets esbuild fall back to filesystem resolution.
					return api.OnLoadResult{Contents: &contents, Loader: api.LoaderTSX}, nil
				}
				err := fmt.Errorf("mygo-tsx compiler: unknown virtual file %s", args.Path)
				return api.OnLoadResult{}, err
			})
			registerSharedResolvers(build, false)
		},
	}
}

func pluginForFS(fsys fs.FS, entry string, packages []PackageSource) (api.Plugin, error) {
	roots := map[string]fsRoot{
		fsEntryNamespace: {fsys: fsys},
	}
	type resolvedPackage struct {
		spec  string
		entry string
		ns    string
	}
	var resolvedPackages []resolvedPackage
	seen := map[string]bool{}
	for i, pkg := range packages {
		spec := strings.TrimSpace(pkg.Specifier)
		if spec == "" {
			return api.Plugin{}, fmt.Errorf("mygo-tsx compiler: package %d has an empty specifier", i)
		}
		if seen[spec] {
			return api.Plugin{}, fmt.Errorf("mygo-tsx compiler: duplicate package specifier %q", spec)
		}
		if pkg.FS == nil {
			return api.Plugin{}, fmt.Errorf("mygo-tsx compiler: package %q has a nil fs.FS", spec)
		}
		seen[spec] = true
		pkgEntry := pkg.Entry
		if strings.TrimSpace(pkgEntry) == "" {
			var err error
			pkgEntry, err = detectPackageEntry(pkg.FS)
			if err != nil {
				return api.Plugin{}, fmt.Errorf("mygo-tsx compiler: package %q: %v", spec, err)
			}
		} else {
			clean := path.Clean(strings.TrimPrefix(strings.ReplaceAll(pkgEntry, "\\", "/"), "./"))
			if !fs.ValidPath(clean) {
				return api.Plugin{}, fmt.Errorf("mygo-tsx compiler: package %q has invalid entry %q", spec, pkgEntry)
			}
			resolved, err := resolveFSFile(pkg.FS, clean)
			if err != nil {
				return api.Plugin{}, fmt.Errorf("mygo-tsx compiler: package %q entry %s: %v", spec, clean, err)
			}
			pkgEntry = resolved
		}
		ns := fmt.Sprintf("%s%d", fsPkgNamespace, i)
		roots[ns] = fsRoot{fsys: pkg.FS}
		resolvedPackages = append(resolvedPackages, resolvedPackage{spec: spec, entry: pkgEntry, ns: ns})
	}

	return api.Plugin{
		Name: "mygo-tsx-fs-compiler",
		Setup: func(build api.PluginBuild) {
			registerCoreVirtuals(build)
			build.OnResolve(api.OnResolveOptions{Filter: `^mygo-tsx-user$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{Path: entry, Namespace: fsEntryNamespace}, nil
			})
			for _, rootNS := range sortedNamespaces(roots) {
				root := roots[rootNS]
				build.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: rootNS}, func(args api.OnLoadArgs) (api.OnLoadResult, error) {
					return loadFSFile(root.fsys, args.Path)
				})
			}
			for _, pkg := range resolvedPackages {
				pkg := pkg
				exactFilter := `^` + regexp.QuoteMeta(pkg.spec) + `$`
				subFilter := `^` + regexp.QuoteMeta(pkg.spec) + `/`
				build.OnResolve(api.OnResolveOptions{Filter: exactFilter}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
					return api.OnResolveResult{Path: pkg.entry, Namespace: pkg.ns}, nil
				})
				build.OnResolve(api.OnResolveOptions{Filter: subFilter}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
					sub := path.Clean(strings.TrimPrefix(args.Path, pkg.spec+"/"))
					resolved, err := resolveFSFile(roots[pkg.ns].fsys, sub)
					if err != nil {
						return api.OnResolveResult{}, fmt.Errorf("mygo-tsx compiler: cannot resolve %q: %v", args.Path, err)
					}
					return api.OnResolveResult{Path: resolved, Namespace: pkg.ns}, nil
				})
			}
			build.OnResolve(api.OnResolveOptions{Filter: `^\.{1,2}(?:[/\\]|$)`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				root, ok := roots[args.Namespace]
				if !ok {
					return api.OnResolveResult{}, fmt.Errorf("mygo-tsx compiler: cannot resolve %q from %q", args.Path, args.Importer)
				}
				target := path.Join(path.Dir(args.Importer), args.Path)
				resolved, err := resolveFSFile(root.fsys, target)
				if err != nil {
					return api.OnResolveResult{}, fmt.Errorf("mygo-tsx compiler: cannot resolve %q from %q: %v", args.Path, args.Importer, err)
				}
				return api.OnResolveResult{Path: resolved, Namespace: args.Namespace}, nil
			})
			registerSharedResolvers(build, true)
		},
	}, nil
}

func sortedNamespaces(roots map[string]fsRoot) []string {
	// Entry namespace first keeps diagnostics and resolution deterministic;
	// package namespaces are indexed, so sort only to be explicit.
	names := make([]string, 0, len(roots))
	for ns := range roots {
		names = append(names, ns)
	}
	for i := 0; i < len(names); i++ {
		for j := i + 1; j < len(names); j++ {
			if names[j] < names[i] {
				names[i], names[j] = names[j], names[i]
			}
		}
	}
	return names
}

func registerCoreVirtuals(build api.PluginBuild) {
	coreSource := string(runtime.CoreVirtualSource())
	jsxRuntimeShim := `export { jsx, jsxs, jsxDEV, Fragment } from "@mygo-tsx/core";`
	build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
		return api.OnResolveResult{Path: "/mygotsx/core.js", Namespace: coreNamespace}, nil
	})
	build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core/jsx-runtime$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
		return api.OnResolveResult{Path: "/mygotsx/jsx-runtime.js", Namespace: coreNamespace}, nil
	})
	build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core/hmr$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
		return api.OnResolveResult{Path: "/mygotsx/hmr.js", Namespace: coreNamespace}, nil
	})
	build.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: coreNamespace}, func(args api.OnLoadArgs) (api.OnLoadResult, error) {
		var contents string
		switch {
		case strings.HasSuffix(args.Path, "jsx-runtime.js"):
			contents = jsxRuntimeShim
		case strings.HasSuffix(args.Path, "hmr.js"):
			contents = `const hot = { accept() { return hot; }, dispose() { return hot; }, decline() { return hot; }, data: {} }; export { hot };`
		default:
			contents = coreSource
		}
		return api.OnLoadResult{Contents: &contents, Loader: api.LoaderJS}, nil
	})
}

func registerSharedResolvers(build api.PluginBuild, fsMode bool) {
	notAllowed := func(specifier string) error {
		return fmt.Errorf(
			"mygo-tsx compiler: import %q is not allowed in in-memory TSX (local files and arbitrary imports are disabled; only @mygo-tsx/core, @mygo-tsx/core/jsx-runtime and registered host modules may be imported)",
			specifier,
		)
	}
	if fsMode {
		notAllowed = func(specifier string) error {
			return fmt.Errorf(
				"mygo-tsx compiler: import %q is not allowed (imports outside the provided fs.FS, absolute paths and file/URL schemes are disabled; only relative modules inside the fs.FS, @mygo-tsx/core and registered host modules may be imported)",
				specifier,
			)
		}
	}
	// Reject relative paths (in memory mode), absolute paths (POSIX/Windows/UNC)
	// and file/URL schemes before esbuild could resolve them from disk.
	build.OnResolve(api.OnResolveOptions{Filter: disallowedImportPath}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
		return api.OnResolveResult{}, notAllowed(args.Path)
	})
	// Host modules registered via Engine.RegisterModule (e.g. "host:who")
	// are resolved by the Go runtime at Load time; keep bare specifiers
	// external instead of failing esbuild resolution. They never read disk.
	build.OnResolve(api.OnResolveOptions{Filter: `^[^./]`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
		return api.OnResolveResult{Path: args.Path, External: true}, nil
	})
	// Catch-all: any remaining specifier (for example dot-prefixed non-relative
	// forms) is also rejected explicitly.
	build.OnResolve(api.OnResolveOptions{Filter: `.*`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
		return api.OnResolveResult{}, notAllowed(args.Path)
	})
}

func detectPackageEntry(fsys fs.FS) (string, error) {
	candidates := []string{
		"src/index.tsx", "src/index.ts", "index.tsx", "index.ts",
		"src/index.jsx", "src/index.js", "index.jsx", "index.js",
	}
	for _, c := range candidates {
		if st, err := fs.Stat(fsys, c); err == nil && !st.IsDir() {
			return c, nil
		}
	}
	return "", fmt.Errorf("no package entry found (tried %s)", strings.Join(candidates, ", "))
}

var fsImportExtensions = []string{".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"}

func resolveFSFile(fsys fs.FS, target string) (string, error) {
	clean := path.Clean(target)
	if clean == "." || strings.HasPrefix(clean, "/") || !fs.ValidPath(clean) {
		return "", fmt.Errorf("path %q is outside the fs.FS", target)
	}
	isFile := func(p string) bool {
		if !fs.ValidPath(p) {
			return false
		}
		st, err := fs.Stat(fsys, p)
		return err == nil && !st.IsDir()
	}
	if isFile(clean) {
		return clean, nil
	}
	if ext := path.Ext(clean); ext == "" || !containsString(fsImportExtensions, ext) {
		for _, ext := range fsImportExtensions {
			if isFile(clean + ext) {
				return clean + ext, nil
			}
		}
	}
	if isFile(path.Join(clean, "index.tsx")) {
		return path.Join(clean, "index.tsx"), nil
	}
	for _, c := range []string{"index.tsx", "index.ts", "index.jsx", "index.js"} {
		candidate := path.Join(clean, c)
		if isFile(candidate) {
			return candidate, nil
		}
	}
	return "", fmt.Errorf("file %q not found in fs.FS", clean)
}

func containsString(list []string, v string) bool {
	for _, s := range list {
		if s == v {
			return true
		}
	}
	return false
}

func loadFSFile(fsys fs.FS, file string) (api.OnLoadResult, error) {
	data, err := fs.ReadFile(fsys, file)
	if err != nil {
		return api.OnLoadResult{}, fmt.Errorf("mygo-tsx compiler: cannot read %s: %v", file, err)
	}
	if len(data) > MaxTransformSourceBytes {
		return api.OnLoadResult{}, fmt.Errorf("mygo-tsx compiler: source %s too large (%d bytes > %d limit)", file, len(data), MaxTransformSourceBytes)
	}
	loader, err := loaderForPath(file)
	if err != nil {
		return api.OnLoadResult{}, err
	}
	contents := string(data)
	return api.OnLoadResult{Contents: &contents, Loader: loader}, nil
}

func loaderForPath(file string) (api.Loader, error) {
	switch path.Ext(file) {
	case ".tsx":
		return api.LoaderTSX, nil
	case ".ts":
		return api.LoaderTS, nil
	case ".jsx":
		return api.LoaderJSX, nil
	case ".js", ".mjs":
		return api.LoaderJS, nil
	case ".json":
		return api.LoaderJSON, nil
	default:
		return api.LoaderNone, fmt.Errorf("mygo-tsx compiler: unsupported source extension for %q", file)
	}
}

func runBuild(ctx context.Context, filename, absName string, plugin api.Plugin) ([]byte, []Diagnostic, error) {
	entrySource := `import * as __core from "@mygo-tsx/core";
import __App from "mygo-tsx-user";
export const __mygo_tsx_meta__ = __core.__mygo_tsx_meta__;
export function __mygo_mount(props) { return __core.__mountComponent(__App, props); }
export function __mygo_dispatch(cbId, payloadJson) { return __core.__dispatchEvent(cbId, payloadJson); }
export function __mygo_export_dev_state() { return __core.__mygo_export_dev_state(); }
export function __mygo_restore_dev_state(state) { return __core.__mygo_restore_dev_state(state); }
export function __mygo_store_apply(key, entryJson) { return __core.__mygo_store_apply(key, entryJson); }
export function __mygo_store_reset(key) { return __core.__mygo_store_reset(key); }
export function __mygo_devtools_set_enabled(enabled) { return __core.__mygo_devtools_set_enabled(enabled); }
export function __mygo_devtools_snapshot() { return JSON.stringify({ core: JSON.parse(__core.__mygo_core_metrics()), hmr: null }); }
export default __App;
`
	options := api.BuildOptions{
		Stdin: &api.StdinOptions{
			Contents:   entrySource,
			Sourcefile: "entry.js",
			Loader:     api.LoaderJS,
		},
		Bundle:            true,
		Write:             false,
		Format:            api.FormatESModule,
		Platform:          api.PlatformNeutral,
		Target:            api.ES2022,
		JSX:               api.JSXAutomatic,
		JSXImportSource:   "@mygo-tsx/core",
		External:          []string{"__mygo_bridge"},
		Plugins:           []api.Plugin{plugin},
		LogLevel:          api.LogLevelSilent,
		Charset:           api.CharsetUTF8,
		TreeShaking:       api.TreeShakingTrue,
		LegalComments:     api.LegalCommentsNone,
		Sourcemap:         api.SourceMapNone,
		SourcesContent:    api.SourcesContentExclude,
		KeepNames:         false,
		IgnoreAnnotations: false,
	}
	buildCtx, ctxErr := api.Context(options)
	if ctxErr != nil {
		diags := make([]Diagnostic, 0, len(ctxErr.Errors))
		for _, msg := range ctxErr.Errors {
			diags = append(diags, toDiagnostic(filename, absName, msg))
		}
		if len(diags) > 0 {
			first := diags[0]
			return nil, diags, &protocol.CompileError{
				File: first.File, Line: first.Line, Column: first.Column, Message: first.Text,
				Err:      fmt.Errorf("%s", first.Text),
				Location: &protocol.SourceLocation{File: first.File, Line: first.Line, Column: first.Column},
			}
		}
		return nil, nil, &protocol.CompileError{File: filename, Message: ctxErr.Error(), Err: ctxErr}
	}
	done := make(chan struct{})
	if ctx.Done() != nil {
		go func() {
			select {
			case <-ctx.Done():
				buildCtx.Cancel()
			case <-done:
			}
		}()
	}
	result := buildCtx.Rebuild()
	close(done)
	buildCtx.Dispose()
	if err := ctx.Err(); err != nil {
		return nil, nil, &protocol.TimeoutError{Stage: "compile", Err: err}
	}
	if len(result.Errors) > 0 {
		diags := make([]Diagnostic, 0, len(result.Errors))
		for _, msg := range result.Errors {
			diags = append(diags, toDiagnostic(filename, absName, msg))
		}
		first := diags[0]
		return nil, diags, &protocol.CompileError{
			File:    first.File,
			Line:    first.Line,
			Column:  first.Column,
			Message: first.Text,
			Err:     fmt.Errorf("%s", first.Text),
			Location: &protocol.SourceLocation{
				File: first.File, Line: first.Line, Column: first.Column,
			},
		}
	}
	if len(result.OutputFiles) == 0 {
		return nil, nil, &protocol.CompileError{File: filename, Message: "compiler produced no output"}
	}
	meta := protocol.Meta{
		ProtocolVersion:  protocol.ProtocolVersion,
		MinEngineVersion: protocol.EngineVersion,
	}
	headerBytes, err := protocol.FormatHeader(meta)
	if err != nil {
		return nil, nil, err
	}
	out := make([]byte, 0, len(headerBytes)+1+len(result.OutputFiles[0].Contents))
	out = append(out, headerBytes...)
	out = append(out, '\n')
	out = append(out, result.OutputFiles[0].Contents...)
	return out, nil, nil
}

func toDiagnostic(displayName, absName string, msg api.Message) Diagnostic {
	d := Diagnostic{File: displayName, Text: msg.Text}
	if msg.Location != nil {
		d.File = displayName
		locFile := stripLocationNamespace(msg.Location.File)
		if locFile != "" && !strings.HasPrefix(locFile, "/mygotsx/") {
			d.File = locFile
		}
		d.Line = msg.Location.Line
		d.Column = msg.Location.Column + 1
		d.Text = msg.Text
		if msg.Location.LineText != "" {
			d.Text = msg.Text + " (" + strings.TrimSpace(msg.Location.LineText) + ")"
		}
	} else if absName != "" {
		d.File = absName
	}
	return d
}

func stripLocationNamespace(file string) string {
	for _, prefix := range []string{memoryNamespace + ":", fsEntryNamespace + ":", coreNamespace + ":", fsPkgNamespace} {
		if strings.HasPrefix(file, prefix) {
			rest := strings.TrimPrefix(file, prefix)
			if prefix == fsPkgNamespace {
				// Package namespaces are "mygo-tsx-pkg-<n>:<path>".
				if idx := strings.Index(rest, ":"); idx >= 0 {
					return rest[idx+1:]
				}
				return file
			}
			return rest
		}
	}
	return file
}

// LoadTSX compiles source with TransformTSX and loads the resulting artifact
// into engine as a new Instance. Compile errors are returned as structured
// *protocol.CompileError values without touching engine state.
func LoadTSX(ctx context.Context, engine *mygotsx.Engine, filename, source string, opts mygotsx.MountOptions) (*mygotsx.Instance, error) {
	out, _, err := TransformTSXContext(ctx, filename, source)
	if err != nil {
		return nil, err
	}
	name := filepath.Base(filename)
	if ext := filepath.Ext(name); ext != "" {
		name = strings.TrimSuffix(name, ext)
	}
	if name == "" || name == "." {
		name = "ui"
	}
	return engine.Load(ctx, mygotsx.FromBytesNamed(name+".js", out), opts)
}

// MarshalMeta is a small helper used by tests/tools to inspect the header of a
// compiled artifact.
func MarshalMeta(meta protocol.Meta) (string, error) {
	b, err := json.Marshal(meta)
	return string(b), err
}
