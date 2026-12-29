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
	"path/filepath"
	"strings"

	"github.com/evanw/esbuild/pkg/api"

	mygotsx "mygotsx"
	"mygotsx/protocol"
	"mygotsx/runtime"
)

// MaxTransformSourceBytes bounds an in-memory TSX source string accepted by
// TransformTSX / LoadTSX (2 MiB). Larger input is rejected before esbuild
// allocates parser state.
const MaxTransformSourceBytes = 2 << 20

var disallowedImportPath = `^(?:(?:\.\.?(?:$|[/\\]))|[/\\]|[A-Za-z]:|(?i:file|https?|data):)`

// Diagnostic is one structured compiler error or warning with location.
type Diagnostic struct {
	File   string
	Line   int
	Column int
	Text   string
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
	coreSource := string(runtime.CoreVirtualSource())
	jsxRuntimeShim := `export { jsx, jsxs, jsxDEV, Fragment } from "@mygo-tsx/core";`
	userPath := "/mygotsx/" + filepath.Base(filename)
	entrySource := `import * as __core from "@mygo-tsx/core";
import __App from "mygo-tsx-user";
export const __mygo_tsx_meta__ = __core.__mygo_tsx_meta__;
export function __mygo_mount(props) { return __core.__mountComponent(__App, props); }
export function __mygo_dispatch(cbId, payloadJson) { return __core.__dispatchEvent(cbId, payloadJson); }
export function __mygo_export_dev_state() { return __core.__mygo_export_dev_state(); }
export function __mygo_restore_dev_state(state) { return __core.__mygo_restore_dev_state(state); }
export default __App;
`

	notAllowed := func(specifier string) error {
		return fmt.Errorf(
			"mygo-tsx compiler: import %q is not allowed in in-memory TSX (local files and arbitrary imports are disabled; only @mygo-tsx/core, @mygo-tsx/core/jsx-runtime and registered host modules may be imported)",
			specifier,
		)
	}

	plugin := api.Plugin{
		Name: "mygo-tsx-compiler",
		Setup: func(build api.PluginBuild) {
			build.OnResolve(api.OnResolveOptions{Filter: `^mygo-tsx-user$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{Path: userPath, Namespace: "mygo-tsx"}, nil
			})
			build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{Path: "/mygotsx/core.js", Namespace: "mygo-tsx-core"}, nil
			})
			build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core/jsx-runtime$`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{Path: "/mygotsx/jsx-runtime.js", Namespace: "mygo-tsx-core"}, nil
			})
			build.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: "mygo-tsx"}, func(args api.OnLoadArgs) (api.OnLoadResult, error) {
				if args.Path == userPath {
					contents := source
					// No ResolveDir: the plugin resolves every import below and
					// never lets esbuild fall back to filesystem resolution.
					return api.OnLoadResult{Contents: &contents, Loader: api.LoaderTSX}, nil
				}
				err := fmt.Errorf("mygo-tsx compiler: unknown virtual file %s", args.Path)
				return api.OnLoadResult{}, err
			})
			build.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: "mygo-tsx-core"}, func(args api.OnLoadArgs) (api.OnLoadResult, error) {
				var contents string
				if strings.HasSuffix(args.Path, "jsx-runtime.js") {
					contents = jsxRuntimeShim
				} else {
					contents = coreSource
				}
				return api.OnLoadResult{Contents: &contents, Loader: api.LoaderJS}, nil
			})
			// Reject relative paths, absolute paths (POSIX/Windows/UNC) and
			// file/URL schemes before esbuild could resolve them from disk.
			build.OnResolve(api.OnResolveOptions{Filter: disallowedImportPath}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{}, notAllowed(args.Path)
			})
			// Host modules registered via Engine.RegisterModule (e.g. "host:who")
			// are resolved by the Go runtime at Load time; keep bare specifiers
			// external instead of failing esbuild resolution. They never read disk.
			build.OnResolve(api.OnResolveOptions{Filter: `^[^./]`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{Path: args.Path, External: true}, nil
			})
			// Catch-all: any remaining specifier (for example dot-prefixed
			// non-relative forms) is also rejected explicitly.
			build.OnResolve(api.OnResolveOptions{Filter: `.*`}, func(args api.OnResolveArgs) (api.OnResolveResult, error) {
				return api.OnResolveResult{}, notAllowed(args.Path)
			})
		},
	}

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
			return nil, diags, &protocol.CompileError{File: first.File, Line: first.Line, Column: first.Column, Message: first.Text, Err: fmt.Errorf("%s", first.Text)}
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
		if msg.Location.File != "" && !strings.HasPrefix(msg.Location.File, "/mygotsx/") {
			d.File = msg.Location.File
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
