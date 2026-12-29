// Package registry implements the Engine-level Widget and Module registries.
// Each Engine owns its own Registry so multiple Engines are isolated.
//
// Widget factories and their Element builders depend on MyGo (this is the
// allowed extension layer dependency); Module factories produce host exports
// injected as virtual JS modules bound per Session.
package registry

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"

	"github.com/egoist/mygo/ui"

	"mygotsx/runtime"
)

// Element is the MyGo element type returned by widget builders. It is an
// alias so hosts importing registry do not need to know adapter internals.
type Element = ui.Element

// WidgetContext is passed to a WidgetFactory when its element is built in a
// MyGo view context. Prop returns the current property value (initial props
// from createNode plus later setProp updates). PropSignal returns a stable
// MyGo *ui.Signal[any] that can be bound directly inside the widget element
// (for example ui.Text(func() string { ... })); the signal is written on the
// UI thread whenever the JS side updates the prop. OnProp registers a
// callback invoked on the UI thread for prop updates (and once immediately
// with the current value). Emit sends an event back to the JS node's on* event
// handler (for example onChange); no JS object is exposed to Go. OnDispose
// registers cleanup that runs when the node leaves the tree or the instance
// closes. Stream and SubscribeStream resolve Engine-owned integer stream
// handles passed as props (streamId / sourceId) for the high-frequency data
// plane; stream payloads are delivered on the UI thread and never pass through
// moejs.
type WidgetContext interface {
	NodeID() uint32
	Prop(key string) any
	PropString(key string) string
	PropInt(key string) int
	PropSignal(key string) *ui.Signal[any]
	OnProp(key string, fn func(value any))
	Emit(event string, payload map[string]any)
	OnDispose(fn func())
	Stream(id uint32) (*Stream, bool)
	SubscribeStream(id uint32, fn func(data []byte)) bool
}

// WidgetFactory builds a custom native widget. It is called during view
// construction (ui.Current() is valid) and returns a builder that creates the
// element in that same context. Returning an error makes the renderer show an
// error card (or fail in DevMode).
type WidgetFactory func(ctx WidgetContext) (func() Element, error)

// HostSession is the minimal per-Session identity passed to ModuleFactory.
// OnCleanup registers cleanup that runs when the Instance closes or reloads
// (the old Session's module bindings are torn down before a new Session is
// installed).
type HostSession interface {
	ID() string
	OnCleanup(fn func())
}

// ModuleFactory builds host functions for one Session. The returned map keys
// must be valid JS identifiers; each becomes an export of the virtual module
// at specifier. Export functions are invoked through a per-Session random
// global object that the virtual module captures and deletes at top level;
// the runtime only installs globals for modules the artifact actually imports.
type ModuleFactory func(sess HostSession) (map[string]runtime.HostFunc, error)

type moduleExports struct {
	host  map[string]runtime.HostFunc
	async map[string]runtime.AsyncHostFunc
}

type moduleEntry struct {
	factory func(sess HostSession) (moduleExports, error)
	source  []byte
	exports []string
	kind    string // "module" or "service" (for diagnostics/errors)
}

var fallbackGlobalSeq atomic.Uint64

// randomGlobalName returns an unpredictable per-Session global property name
// for one virtual host module. The generated module captures and deletes it
// at top level, and the runtime only installs it when the artifact imports the
// module, so user code cannot discover or retain the capability table.
func randomGlobalName() string {
	var b [12]byte
	if _, err := rand.Read(b[:]); err == nil {
		return "__mygo_host_" + hex.EncodeToString(b[:])
	}
	return fmt.Sprintf("__mygo_host_fallback_%d", fallbackGlobalSeq.Add(1))
}

// Registry holds one Engine's widgets and modules. It is safe for concurrent
// registration and lookup.
type Registry struct {
	mu       sync.RWMutex
	widgets  map[string]WidgetFactory
	modules  map[string]*moduleEntry
	nextMod  int
	streams  map[uint32]*Stream
	nextStrm uint32
}

// New returns an empty Registry.
func New() *Registry {
	return &Registry{
		widgets: make(map[string]WidgetFactory),
		modules: make(map[string]*moduleEntry),
		streams: make(map[uint32]*Stream),
	}
}

// NewStream creates a new Engine-owned data-plane stream and returns it.
func (r *Registry) NewStream() *Stream {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.nextStrm++
	if r.nextStrm == 0 {
		r.nextStrm = 1
	}
	s := newStream(r.nextStrm)
	r.streams[s.id] = s
	return s
}

// LookupStream returns the stream with integer handle id, if any. It never
// exposes another Engine's streams because each Engine owns its own Registry.
func (r *Registry) LookupStream(id uint32) (*Stream, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	s, ok := r.streams[id]
	return s, ok
}

var jsIdent = regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$]*$`)

// RegisterWidget registers a custom widget under name (used as the TSX node
// type / bridge component name).
func (r *Registry) RegisterWidget(name string, factory WidgetFactory) error {
	if name == "" {
		return fmt.Errorf("registry: widget name is empty")
	}
	if factory == nil {
		return fmt.Errorf("registry: widget %q has nil factory", name)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, exists := r.widgets[name]; exists {
		return fmt.Errorf("registry: widget %q already registered", name)
	}
	r.widgets[name] = factory
	return nil
}

// RegisterModule registers a JS module specifier whose exports come from
// factory per Session. Export names are validated when the factory is called
// at Load time; the module source is then synthesized from those names.
func (r *Registry) RegisterModule(specifier string, factory ModuleFactory) error {
	if specifier == "" {
		return fmt.Errorf("registry: module specifier is empty")
	}
	if factory == nil {
		return fmt.Errorf("registry: module %q has nil factory", specifier)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if existing, exists := r.modules[specifier]; exists {
		if existing.kind == "service" {
			return fmt.Errorf("registry: module %q conflicts with an already registered service", specifier)
		}
		return fmt.Errorf("registry: module %q already registered", specifier)
	}
	r.nextMod++
	modFactory := factory
	entry := &moduleEntry{
		kind: "module",
		factory: func(sess HostSession) (moduleExports, error) {
			host, err := modFactory(sess)
			return moduleExports{host: host}, err
		},
		source: []byte(fmt.Sprintf("// mygo-tsx host module %s: source is generated per Load\n", specifier)),
	}
	// The compiled virtual module source depends on export names, which are
	// only known when the factory is called per Session; main source is
	// finalized in BuildHostModules.
	r.modules[specifier] = entry
	return nil
}

// RegisterService registers a typed Go service under specifier. The factory is
// called once per Session and must return a struct or pointer to a struct;
// its exported methods become the exports of the virtual JS module. The same
// specifier cannot be registered twice or conflict with RegisterModule.
func (r *Registry) RegisterService(specifier string, factory ServiceFactory) error {
	if specifier == "" {
		return fmt.Errorf("registry: service specifier is empty")
	}
	if factory == nil {
		return fmt.Errorf("registry: service %q has nil factory", specifier)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if existing, exists := r.modules[specifier]; exists {
		if existing.kind == "service" {
			return fmt.Errorf("registry: service %q already registered", specifier)
		}
		return fmt.Errorf("registry: service %q conflicts with an already registered module", specifier)
	}
	r.nextMod++
	entry := &moduleEntry{
		kind: "service",
		factory: func(sess HostSession) (moduleExports, error) {
			var service any
			var panicErr error
			func() {
				defer func() {
					if rec := recover(); rec != nil {
						panicErr = fmt.Errorf("service %q: factory panicked: %v", specifier, rec)
					}
				}()
				service = factory(sess)
			}()
			if panicErr != nil {
				return moduleExports{}, panicErr
			}
			host, async, err := buildServiceExports(specifier, sess, service)
			if err != nil {
				return moduleExports{}, err
			}
			return moduleExports{host: host, async: async}, nil
		},
		source: []byte(fmt.Sprintf("// mygo-tsx host service %s: source is generated per Load\n", specifier)),
	}
	r.modules[specifier] = entry
	return nil
}

// Widgets returns a copy of the registered widget map (used by the adapter).
func (r *Registry) Widgets() map[string]WidgetFactory {
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make(map[string]WidgetFactory, len(r.widgets))
	for k, v := range r.widgets {
		out[k] = v
	}
	return out
}

// HasModule reports whether specifier is registered.
func (r *Registry) HasModule(specifier string) bool {
	r.mu.RLock()
	defer r.mu.RUnlock()
	_, ok := r.modules[specifier]
	return ok
}

// BuildHostModules instantiates all registered module factories for sess and
// returns runtime host modules plus the virtual module sources needed by the
// compiler (specifier -> JS source).
func (r *Registry) BuildHostModules(sess HostSession) ([]runtime.HostModule, map[string][]byte, error) {
	r.mu.RLock()
	specs := make([]string, 0, len(r.modules))
	for spec := range r.modules {
		specs = append(specs, spec)
	}
	sort.Strings(specs)
	entries := make([]*moduleEntry, len(specs))
	for i, spec := range specs {
		e := *r.modules[spec]
		entries[i] = &e
	}
	r.mu.RUnlock()

	var mods []runtime.HostModule
	virtuals := make(map[string][]byte, len(entries))
	for i, spec := range specs {
		entry := entries[i]
		exports, err := entry.factory(sess)
		if err != nil {
			if entry.kind == "service" {
				return nil, nil, fmt.Errorf("registry: %w", err)
			}
			return nil, nil, fmt.Errorf("registry: module %q factory: %w", spec, err)
		}
		names := make([]string, 0, len(exports.host)+len(exports.async))
		seenNames := make(map[string]bool, len(exports.host)+len(exports.async))
		addName := func(name string) error {
			if !jsIdent.MatchString(name) {
				if entry.kind == "service" {
					return fmt.Errorf("registry: service %q: export %q is not a valid JS identifier", spec, name)
				}
				return fmt.Errorf("registry: module %q export %q is not a valid JS identifier", spec, name)
			}
			if seenNames[name] {
				if entry.kind == "service" {
					return fmt.Errorf("registry: service %q: duplicate export %q", spec, name)
				}
				return fmt.Errorf("registry: module %q export %q is duplicated", spec, name)
			}
			seenNames[name] = true
			names = append(names, name)
			return nil
		}
		for name := range exports.host {
			if err := addName(name); err != nil {
				return nil, nil, err
			}
		}
		for name := range exports.async {
			if err := addName(name); err != nil {
				return nil, nil, err
			}
		}
		sort.Strings(names)
		globalName := randomGlobalName()
		var b strings.Builder
		fmt.Fprintf(&b, "const host = globalThis[%q];\n", globalName)
		fmt.Fprintf(&b, "if (!host) throw new Error(%s);\n", strconv.Quote("mygo-tsx host module "+spec+" is not installed"))
		fmt.Fprintf(&b, "delete globalThis[%q];\n", globalName)
		for _, name := range names {
			fmt.Fprintf(&b, "export function %s(...args) { return host.%s(...args); }\n", name, name)
		}
		src := []byte(b.String())
		mods = append(mods, runtime.HostModule{
			Specifier: spec,
			Global:    globalName,
			Source:    src,
			Host:      exports.host,
			AsyncHost: exports.async,
		})
		virtuals[spec] = src
	}
	return mods, virtuals, nil
}
