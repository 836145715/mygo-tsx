// Package mygotsx is the public Go API for embedding TSX-written native UI
// into MyGo applications: Engine / Instance, module loading, extension
// registries and lifecycle management.
package mygotsx

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"

	"mygotsx/adapter/mygo"
	"mygotsx/protocol"
	"mygotsx/reconciler"
	"mygotsx/registry"
	"mygotsx/runtime"
)

// EngineOptions configures an Engine.
type EngineOptions struct {
	// MaxMemoryBytes is the per-instance JS memory limit in bytes. Zero uses
	// the default 32 MiB; a negative value disables the limit.
	MaxMemoryBytes int64
	// ExecTimeout bounds one synchronous JS task (load/mount/callback).
	// Zero defaults to 2 seconds.
	ExecTimeout time.Duration
	// DevMode makes unknown components/props/styles fail fast with
	// structured errors instead of degrading.
	DevMode bool
	// DisableEval disables eval / new Function in the JS runtime.
	DisableEval bool
	// MaxDynamicSource bounds dynamic code source length (0 = moejs 1 MiB
	// default, negative = unlimited).
	MaxDynamicSource int
}

// DefaultMemoryLimit is the default per-instance JS memory limit (32 MiB).
const DefaultMemoryLimit int64 = 32 << 20

// DefaultExecTimeout is the default per-task timeout.
const DefaultExecTimeout = 2 * time.Second

// Public extension type aliases (defined in registry/runtime without
// leaking moejs into the public API).
type (
	// WidgetFactory builds a custom native widget; see registry.WidgetFactory.
	WidgetFactory = registry.WidgetFactory
	// WidgetContext is passed to WidgetFactory during view construction.
	WidgetContext = registry.WidgetContext
	// ModuleFactory builds a Session-bound host JS module's exports.
	ModuleFactory = registry.ModuleFactory
	// HostSession is the per-Session identity passed to ModuleFactory.
	HostSession = registry.HostSession
	// HostFunc is a Go function exposed to JS via a virtual module.
	HostFunc = runtime.HostFunc
)

// Element and Content alias the MyGo UI types so hosts can use them without
// this package re-exporting MyGo internals.
type (
	Element = mygo.Element
	Content = mygo.Content
)

// Engine hosts configuration, the shared module compiler cache and the
// Engine-level Widget/Module registry. Each Engine is isolated from others.
type Engine struct {
	opts     EngineOptions
	compiler *runtime.Compiler
	reg      *registry.Registry
	nextID   atomic.Uint64
}

// NewEngine creates an Engine with defaults applied.
func NewEngine(opts EngineOptions) *Engine {
	if opts.MaxMemoryBytes == 0 {
		opts.MaxMemoryBytes = DefaultMemoryLimit
	}
	if opts.ExecTimeout <= 0 {
		opts.ExecTimeout = DefaultExecTimeout
	}
	return &Engine{
		opts:     opts,
		compiler: runtime.NewCompiler(),
		reg:      registry.New(),
	}
}

// RegisterWidget registers a custom native widget under name. Registering a
// duplicate name or empty name returns an error.
func (e *Engine) RegisterWidget(name string, factory WidgetFactory) error {
	return e.reg.RegisterWidget(name, factory)
}

// RegisterModule registers a host capability module specifier. Its exports
// are generated per Session by factory, installed as a virtual JS module and
// accessible only through an injected per-Session host object.
func (e *Engine) RegisterModule(specifier string, factory ModuleFactory) error {
	return e.reg.RegisterModule(specifier, factory)
}

// ModuleSource describes a compiled ES module artifact. Source bytes may be
// provided directly (FromBytes) or read from a file (FromFile / File). Meta
// optionally supplies static protocol metadata when the source has no magic
// comment; if both exist they must agree.
type ModuleSource struct {
	// Name is the module/filename used in errors and stack traces.
	Name string
	// Source is the module bytes. When nil and File is set, Load reads File.
	Source []byte
	// File is an optional path read at Load time when Source is nil.
	File string
	// Meta is optional static metadata (sidecar).
	Meta *protocol.Meta
}

// FromBytes returns a ModuleSource from in-memory bytes with the default
// module name "ui.js".
func FromBytes(src []byte) ModuleSource {
	return ModuleSource{Name: "ui.js", Source: src}
}

// FromBytesNamed returns a ModuleSource from in-memory bytes with name.
func FromBytesNamed(name string, src []byte) ModuleSource {
	return ModuleSource{Name: name, Source: src}
}

// FromFile reads path and returns a ModuleSource named after its base name.
func FromFile(path string) (ModuleSource, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return ModuleSource{}, &protocol.CompileError{File: path, Message: "cannot read module file", Err: err}
	}
	name := filepath.Base(path)
	return ModuleSource{Name: name, Source: data, File: path}, nil
}

// MountOptions are per-Load/mount options.
type MountOptions struct {
	// ID is an optional instance identifier for host logs.
	ID string
}

// Instance is one loaded module mounted into a UI area. It owns an isolated
// Session (handles, event loop, memory limit).
type Instance struct {
	engine  *Engine
	id      string
	adapter *mygo.Adapter
	session *reconciler.Session

	closed atomic.Bool
	errMu  sync.Mutex
	err    error
}

// Load validates static metadata (before any module code executes),
// compiles/links the module with the engine's virtual modules, creates a
// Session, mounts the root component and queues the initial UI batch.
//
// The returned Instance's Content()/Render() may be called afterwards on the
// UI thread; the queued batch is applied on the next UI frame.
func (e *Engine) Load(ctx context.Context, src ModuleSource, opts MountOptions) (*Instance, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ctx.Err(); err != nil {
		return nil, &protocol.TimeoutError{Stage: "load", Err: err}
	}
	data := src.Source
	if len(data) == 0 && src.File != "" {
		b, err := os.ReadFile(src.File)
		if err != nil {
			return nil, &protocol.CompileError{File: src.File, Message: "cannot read module file", Err: err}
		}
		data = b
	}
	if len(data) == 0 {
		return nil, &protocol.CompileError{File: src.Name, Message: "empty module source"}
	}
	// Pre-execution static metadata validation.
	if _, err := protocol.ValidateSource(data, src.Meta); err != nil {
		return nil, err
	}
	name := src.Name
	if name == "" {
		name = "ui.js"
	}
	id := opts.ID
	if id == "" {
		id = fmt.Sprintf("instance-%d", e.nextID.Add(1))
	}
	mods, virtuals, err := e.reg.BuildHostModules(hostSession{id: id})
	if err != nil {
		return nil, &protocol.RuntimeError{Message: err.Error(), Phase: "module"}
	}
	mod, err := e.compiler.Compile(ctx, name, data, virtuals)
	if err != nil {
		return nil, err
	}

	adapter := mygo.NewAdapter(mygo.Options{
		DevMode: e.opts.DevMode,
		Widgets: e.reg.Widgets(),
	})
	inst := &Instance{engine: e, id: id, adapter: adapter}

	memLimit := e.opts.MaxMemoryBytes
	if memLimit < 0 {
		memLimit = 0
	}
	sess, err := reconciler.NewSession(ctx, reconciler.Options{
		Compiler:           e.compiler,
		Module:             mod,
		Dispatcher:         adapter,
		Applier:            adapter,
		MemoryLimit:        memLimit,
		ExecTimeout:        e.opts.ExecTimeout,
		DisableDynamicCode: e.opts.DisableEval,
		MaxDynamicSource:   e.opts.MaxDynamicSource,
		Modules:            mods,
		DevMode:            e.opts.DevMode,
		OnError:            inst.recordError,
	})
	if err != nil {
		return nil, err
	}
	inst.session = sess
	adapter.SetOnEvent(func(nodeID uint32, event string, payload map[string]any) {
		sess.DispatchEvent(nodeID, event, payload)
	})
	adapter.SetOnReload(nil)

	rootID, err := sess.Mount(ctx)
	if err != nil {
		_ = sess.Close()
		return nil, err
	}
	adapter.SetRoot(rootID)
	return inst, nil
}

type hostSession struct{ id string }

func (h hostSession) ID() string { return h.id }

func (ins *Instance) recordError(err error) {
	if err == nil {
		return
	}
	ins.errMu.Lock()
	if ins.err == nil {
		ins.err = err
	}
	ins.errMu.Unlock()
	ins.adapter.ShowError(err)
}

// ID returns the instance identifier.
func (ins *Instance) ID() string { return ins.id }

// Content returns a MyGo *ui.Content suitable for WindowOptions.Content.
// Call it on the UI thread (or pass it to a window before running).
func (ins *Instance) Content() *Content {
	return mygo.View(func() { ins.Render() })
}

// Render builds the instance's UI in the current MyGo view construction
// context (ui.Current() must be valid) and returns the root wrapper element.
// Batches queued before Render are dispatched through the captured Context
// and applied on the next UI frame (Tester.Frame in headless tests).
func (ins *Instance) Render() Element {
	if ins.adapter == nil {
		return Element{}
	}
	return ins.adapter.Render()
}

// Reload is reserved for Phase 2 (Session rebuild + view replacement). In
// Phase 1 it returns a clear structured unsupported error.
func (ins *Instance) Reload(ctx context.Context, src ModuleSource) error {
	if ins.closed.Load() {
		return protocol.ErrClosed
	}
	return &protocol.RuntimeError{Message: "Reload is not supported in Phase 1", Phase: "reload"}
}

// Err returns the most recent structured error recorded for this instance.
func (ins *Instance) Err() error {
	ins.errMu.Lock()
	err := ins.err
	ins.errMu.Unlock()
	if err != nil {
		return err
	}
	if ins.session != nil {
		return ins.session.Err()
	}
	return nil
}

// Close invalidates handles immediately, terminates the JS event loop and
// posts UI cleanup asynchronously to the UI thread (call Tester.Frame to
// drain in headless tests, or use Done()). Calling Close from a JS callback
// is rejected with a structured BridgeError without deadlocking or closing
// the instance.
func (ins *Instance) Close() error {
	if ins.session == nil {
		ins.closed.Store(true)
		return nil
	}
	if err := ins.session.Close(); err != nil {
		return err
	}
	ins.closed.Store(true)
	return nil
}

// Done returns a channel closed when the UI-thread cleanup posted by Close
// has completed (after the UI dispatcher drains).
func (ins *Instance) Done() <-chan struct{} {
	if ins.session == nil {
		ch := make(chan struct{})
		close(ch)
		return ch
	}
	return ins.session.Done()
}

// Wait waits for Close's UI cleanup using ctx.
func (ins *Instance) Wait(ctx context.Context) error {
	if ins.session == nil {
		return nil
	}
	return ins.session.Wait(ctx)
}
