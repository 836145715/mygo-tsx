// Package quickstart is the high-level entry point for embedding a mygo-tsx
// UI in a MyGo window. It wraps the common lifecycle (Engine.Load,
// instance.Close, App.WhenReady, NewWindow using Instance.Content, App.Run)
// while keeping the lower-level mygotsx Engine/Instance API available for
// hosts that need menus, multiple instances, custom window layouts or manual
// reload control.
//
// The package is an optional convenience layer: Runtime Core does not import
// MyGo in protocol/runtime/reconciler and does not import this package.
// quickstart depends on MyGo, mygotsx, mygotsx/compiler (for embedded TSX
// source compilation) and mygotsx/devbridge (for optional development manifest
// watching). Hosts that only ship a precompiled artifact can call RunBytes /
// RunFile / RunFS; those entry points still link the package (and the
// compiler) unless the host uses the lower-level API directly.
package quickstart

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"sort"
	"strings"
	"time"

	"github.com/egoist/mygo"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/devbridge"
)

// Options configures a quickstart app. Zero values are usable: MyGo defaults
// the window size to 800x600 and the engine uses its standard limits.
type Options struct {
	// Window options. Width and Height are in logical pixels; UseContentSize
	// makes them describe the native content area.
	Title          string
	Width          int
	Height         int
	MinWidth       int
	MinHeight      int
	MaxWidth       int
	MaxHeight      int
	UseContentSize bool

	// Engine configures the mygotsx.Engine created for the app.
	Engine mygotsx.EngineOptions
	// Mount configures the initial Instance (ID and Props). An empty ID lets
	// the engine assign one.
	Mount mygotsx.MountOptions
	// OnEngine runs after the Engine is created and before Load, for example
	// to register widgets/modules/services or create streams.
	OnEngine func(*mygotsx.Engine) error
	// MountProps, when set, is called after OnEngine and its result replaces
	// Mount.Props. Use it when initial props depend on objects created by
	// OnEngine (such as stream IDs).
	MountProps func(*mygotsx.Engine) map[string]any
	// OnReady is called after the Instance has loaded successfully and before
	// any window is created. It is the place to configure a menu, enable dev
	// state hooks or keep the instance for host-driven reloads.
	OnReady func(*mygotsx.Instance)
	// WindowSetup, when set, is called with each created MyGo window.
	WindowSetup func(*mygo.Window)
	// OnClose is called once after the Instance is closed, whether the app
	// exits normally, Run returns an error, or setup fails after OnEngine ran.
	OnClose func()

	// Dev, when non-nil, watches a Dev Bridge manifest (for example the file
	// written by `mygo-tsx dev --manifest` or `mygo-tsx dev --hmr --manifest`)
	// and applies successful build events through devbridge.Host.Apply: Reload
	// events and initial HMR bootstrap events call Instance.Reload, while HMR
	// update events (mode "hmr" with updateFile) prefer Instance.HotUpdate and
	// fall back to Reload. Failed build events keep the running UI.
	Dev *DevOptions
	// Packages makes bare TSX package roots available to RunSource (for
	// example "mygoui-tsx": os.DirFS("packages/mygoui-tsx")). Each FS must
	// contain a package entry (src/index.tsx, src/index.ts, index.tsx or
	// index.ts). Ignored for precompiled sources.
	Packages map[string]fs.FS
	// Context, when set, bounds startup compilation/load and the Dev watcher.
	// Cancellation before load returns an error.
	Context context.Context
	// OnError receives errors that are reported rather than returned: failed
	// Dev Bridge build/reload events (in addition to Dev.OnResult) and startup
	// or run errors from the non-E Run* wrappers. Run*E returns errors directly.
	OnError func(error)
}

// DevOptions configures optional Dev Bridge manifest watching in an app.
type DevOptions struct {
	// Manifest is the manifest.json path written by `mygo-tsx dev` or a custom
	// builder. It is required.
	Manifest string
	// Interval is the FileWatcher polling interval; <= 0 uses the default 50ms.
	Interval time.Duration
	// ReloadTimeout, when > 0, bounds each reload/hot-update Apply call.
	ReloadTimeout time.Duration
	// OnResult receives every applied build event result.
	OnResult func(devbridge.Result)
}

func validateOptions(opts Options) error {
	neg := func(name string, v int) error {
		if v < 0 {
			return fmt.Errorf("quickstart: %s must be >= 0 (got %d)", name, v)
		}
		return nil
	}
	for _, check := range []error{
		neg("Width", opts.Width),
		neg("Height", opts.Height),
		neg("MinWidth", opts.MinWidth),
		neg("MinHeight", opts.MinHeight),
		neg("MaxWidth", opts.MaxWidth),
		neg("MaxHeight", opts.MaxHeight),
	} {
		if check != nil {
			return check
		}
	}
	if opts.MaxWidth > 0 && opts.MinWidth > opts.MaxWidth {
		return fmt.Errorf("quickstart: MinWidth (%d) exceeds MaxWidth (%d)", opts.MinWidth, opts.MaxWidth)
	}
	if opts.MaxHeight > 0 && opts.MinHeight > opts.MaxHeight {
		return fmt.Errorf("quickstart: MinHeight (%d) exceeds MaxHeight (%d)", opts.MinHeight, opts.MaxHeight)
	}
	if opts.Dev != nil {
		if strings.TrimSpace(opts.Dev.Manifest) == "" {
			return errors.New("quickstart: Dev.Manifest is required when Dev is set")
		}
		if opts.Dev.ReloadTimeout < 0 {
			return fmt.Errorf("quickstart: Dev.ReloadTimeout must be >= 0 (got %s)", opts.Dev.ReloadTimeout)
		}
	}
	return nil
}

type sourceLoader func(context.Context) (mygotsx.ModuleSource, error)

func prepare(opts Options, load sourceLoader) (*App, error) {
	if err := validateOptions(opts); err != nil {
		return nil, err
	}
	ctx := opts.Context
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, fmt.Errorf("quickstart: canceled before load: %w", err)
	}
	src, err := load(ctx)
	if err != nil {
		return nil, err
	}
	engine := mygotsx.NewEngine(opts.Engine)
	if opts.OnEngine != nil {
		if err := opts.OnEngine(engine); err != nil {
			if opts.OnClose != nil {
				opts.OnClose()
			}
			return nil, fmt.Errorf("quickstart: engine setup: %w", err)
		}
	}
	mount := opts.Mount
	if opts.MountProps != nil {
		mount.Props = opts.MountProps(engine)
	}
	inst, err := engine.Load(ctx, src, mount)
	if err != nil {
		if opts.OnEngine != nil && opts.OnClose != nil {
			opts.OnClose()
		}
		return nil, fmt.Errorf("quickstart: load UI: %w", err)
	}
	app := &App{Engine: engine, Instance: inst, opts: opts}
	if opts.OnReady != nil {
		opts.OnReady(inst)
	}
	return app, nil
}

func loadArtifactBytes(src []byte) (mygotsx.ModuleSource, error) {
	if len(src) == 0 {
		return mygotsx.ModuleSource{}, errors.New("quickstart: compiled UI bytes are empty")
	}
	return mygotsx.FromBytes(src), nil
}

func loadArtifactFile(p string) (mygotsx.ModuleSource, error) {
	if strings.TrimSpace(p) == "" {
		return mygotsx.ModuleSource{}, errors.New("quickstart: UI file path is empty")
	}
	src, err := mygotsx.FromFile(p)
	if err != nil {
		return mygotsx.ModuleSource{}, fmt.Errorf("quickstart: read UI file %q: %w", p, err)
	}
	return src, nil
}

func loadArtifactFS(fsys fs.FS, p string) (mygotsx.ModuleSource, error) {
	if fsys == nil {
		return mygotsx.ModuleSource{}, errors.New("quickstart: nil fs.FS for UI artifact")
	}
	if strings.TrimSpace(p) == "" {
		return mygotsx.ModuleSource{}, errors.New("quickstart: UI artifact path is empty")
	}
	data, err := fs.ReadFile(fsys, p)
	if err != nil {
		return mygotsx.ModuleSource{}, fmt.Errorf("quickstart: read UI artifact %q from fs: %w", p, err)
	}
	if len(data) == 0 {
		return mygotsx.ModuleSource{}, fmt.Errorf("quickstart: UI artifact %q is empty", p)
	}
	src := mygotsx.FromBytesNamed(path.Base(p), data)
	src.File = p
	return src, nil
}

func compileSource(ctx context.Context, fsys fs.FS, entry string, packages map[string]fs.FS) (mygotsx.ModuleSource, error) {
	if fsys == nil {
		return mygotsx.ModuleSource{}, errors.New("quickstart: nil fs.FS for TSX source")
	}
	if strings.TrimSpace(entry) == "" {
		return mygotsx.ModuleSource{}, errors.New("quickstart: TSX source entry path is empty")
	}
	var pkgSources []compiler.PackageSource
	if len(packages) > 0 {
		specs := make([]string, 0, len(packages))
		for spec := range packages {
			specs = append(specs, spec)
		}
		sort.Strings(specs)
		for _, spec := range specs {
			pfs := packages[spec]
			if pfs == nil {
				return mygotsx.ModuleSource{}, fmt.Errorf("quickstart: package %q has a nil fs.FS", spec)
			}
			pkgSources = append(pkgSources, compiler.PackageSource{Specifier: spec, FS: pfs})
		}
	}
	out, _, err := compiler.TransformFS(ctx, fsys, entry, pkgSources...)
	if err != nil {
		return mygotsx.ModuleSource{}, fmt.Errorf("quickstart: compile TSX %q: %w", entry, err)
	}
	name := path.Base(entry)
	if ext := path.Ext(name); ext != "" {
		name = strings.TrimSuffix(name, ext)
	}
	if name == "" || name == "." {
		name = "ui"
	}
	return mygotsx.FromBytesNamed(name+".js", out), nil
}

// PrepareBytes loads compiled ESM artifact bytes without opening a window.
// The returned App can be driven by a custom host or headless test via
// App.Instance and closed with App.Close.
func PrepareBytes(src []byte, opts Options) (*App, error) {
	return prepare(opts, func(context.Context) (mygotsx.ModuleSource, error) {
		return loadArtifactBytes(src)
	})
}

// PrepareFile loads a compiled ESM artifact from disk without opening a
// window.
func PrepareFile(p string, opts Options) (*App, error) {
	return prepare(opts, func(context.Context) (mygotsx.ModuleSource, error) {
		return loadArtifactFile(p)
	})
}

// PrepareFS loads a compiled ESM artifact from fsys without opening a window.
func PrepareFS(fsys fs.FS, p string, opts Options) (*App, error) {
	return prepare(opts, func(context.Context) (mygotsx.ModuleSource, error) {
		return loadArtifactFS(fsys, p)
	})
}

// PrepareSource compiles a TSX entry from fsys (and optional Options.Packages)
// at startup, loads the resulting artifact, and returns a prepared App
// without opening a window. Relative imports resolve inside fsys only.
func PrepareSource(fsys fs.FS, entry string, opts Options) (*App, error) {
	return prepare(opts, func(ctx context.Context) (mygotsx.ModuleSource, error) {
		return compileSource(ctx, fsys, entry, opts.Packages)
	})
}

// ReloadSource recompiles the TSX entry from fsys and calls Instance.Reload.
// It is a small convenience for dev menus or host-driven reload buttons in
// source-compiled apps; it uses the same compiler settings as RunSource
// (without extra Options.Packages).
func ReloadSource(ctx context.Context, inst *mygotsx.Instance, fsys fs.FS, entry string) error {
	if inst == nil {
		return errors.New("quickstart: nil instance")
	}
	src, err := compileSource(ctx, fsys, entry, nil)
	if err != nil {
		return err
	}
	return inst.Reload(ctx, src)
}

// RunBytes runs compiled ESM artifact bytes in a MyGo window. On error it
// calls Options.OnError when set (otherwise writes the error to stderr) and
// exits with status 1; use RunBytesE for error handling without exiting.
func RunBytes(src []byte, opts Options) { exitOnError(RunBytesE(src, opts), opts) }

// RunBytesE is RunBytes returning any error instead of exiting.
func RunBytesE(src []byte, opts Options) error {
	app, err := PrepareBytes(src, opts)
	if err != nil {
		return err
	}
	return app.Run()
}

// RunFile runs a compiled ESM artifact from disk in a MyGo window. On error it
// reports via Options.OnError or stderr and exits with status 1.
func RunFile(p string, opts Options) { exitOnError(RunFileE(p, opts), opts) }

// RunFileE is RunFile returning any error instead of exiting.
func RunFileE(p string, opts Options) error {
	app, err := PrepareFile(p, opts)
	if err != nil {
		return err
	}
	return app.Run()
}

// RunFS runs a compiled ESM artifact from fsys in a MyGo window. On error it
// reports via Options.OnError or stderr and exits with status 1.
func RunFS(fsys fs.FS, p string, opts Options) { exitOnError(RunFSE(fsys, p, opts), opts) }

// RunFSE is RunFS returning any error instead of exiting.
func RunFSE(fsys fs.FS, p string, opts Options) error {
	app, err := PrepareFS(fsys, p, opts)
	if err != nil {
		return err
	}
	return app.Run()
}

// RunSource compiles TSX from fsys (for example an embedded embed.FS) at
// startup and runs it in a MyGo window. On error it reports via Options.OnError
// or stderr and exits with status 1.
func RunSource(fsys fs.FS, entry string, opts Options) {
	exitOnError(RunSourceE(fsys, entry, opts), opts)
}

// RunSourceE is RunSource returning any error instead of exiting.
func RunSourceE(fsys fs.FS, entry string, opts Options) error {
	app, err := PrepareSource(fsys, entry, opts)
	if err != nil {
		return err
	}
	return app.Run()
}

func exitOnError(err error, opts Options) {
	if err == nil {
		return
	}
	if opts.OnError != nil {
		opts.OnError(err)
	} else {
		fmt.Fprintf(os.Stderr, "mygo-tsx: %v\n", err)
	}
	os.Exit(1)
}
