package mygotsx

import (
	"sync"
	"sync/atomic"

	"mygotsx/registry"
	"mygotsx/runtime"
)

// Engine hosts configuration, the shared module compiler cache and the
// Engine-level Widget/Module registry. Each Engine is isolated from others.
type Engine struct {
	opts     EngineOptions
	compiler *runtime.Compiler
	reg      *registry.Registry
	nextID   atomic.Uint64

	// Content-addressed share of module source bytes for reload/error-card
	// retention, bounded by entry count and total bytes. Instances loaded from
	// the same artifact share one immutable byte slice instead of copying it
	// per Session.
	sourceMu    sync.Mutex
	sourceCache map[string][]byte
	sourceOrder []string
	sourceBytes int
}

const (
	maxSharedSources     = 16
	maxSharedSourceBytes = 8 << 20
)

// sharedSource returns an immutable copy of data shared by content key
// (compile hash). The returned slice must not be mutated.
func (e *Engine) sharedSource(key string, data []byte) []byte {
	if key == "" || len(data) > maxSharedSourceBytes {
		return append([]byte(nil), data...)
	}
	e.sourceMu.Lock()
	defer e.sourceMu.Unlock()
	if b, ok := e.sourceCache[key]; ok {
		return b
	}
	for len(e.sourceOrder) > 0 && (len(e.sourceOrder) >= maxSharedSources || e.sourceBytes+len(data) > maxSharedSourceBytes) {
		oldest := e.sourceOrder[0]
		e.sourceOrder = e.sourceOrder[1:]
		if b, ok := e.sourceCache[oldest]; ok {
			e.sourceBytes -= len(b)
			delete(e.sourceCache, oldest)
		}
	}
	if e.sourceCache == nil {
		e.sourceCache = make(map[string][]byte)
	}
	cp := append([]byte(nil), data...)
	e.sourceCache[key] = cp
	e.sourceOrder = append(e.sourceOrder, key)
	e.sourceBytes += len(cp)
	return cp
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

// RegisterService registers a typed Go service as a Session-bound virtual JS
// module under specifier (for example "host:calculator"). factory is called
// once per Session (each Instance gets its own service instance; Reload
// creates a fresh one and Close/Reload run its cleanup). The returned value
// must be a struct or non-nil pointer to a struct. Its exported methods are
// reflected into JS exports with their exact Go method names; unexported
// methods/fields are ignored. Supported signatures use JSON-shaped types
// (string, bool, integers, floats, []T, map[string]T, json-tagged structs,
// pointers, time.Time) plus an optional trailing error; unsupported methods
// fail Load/Reload with a clear error instead of being skipped. Lifecycle
// hooks Close()/Dispose() (with or without an error result) are not exported
// and run automatically when the Session closes or reloads; factories may
// also use HostSession.OnCleanup. A service specifier conflicts with an
// existing module or service registration of the same specifier.
func (e *Engine) RegisterService(specifier string, factory ServiceFactory) error {
	return e.reg.RegisterService(specifier, factory)
}

// NewStream creates an Engine-owned data-plane stream for custom widgets. The
// stream's ID is passed to TSX as a streamId/sourceId prop; Go calls Push /
// PushString on the stream, and widgets subscribed with
// WidgetContext.SubscribeStream receive bytes on the UI thread without JS.
func (e *Engine) NewStream() *Stream { return e.reg.NewStream() }
