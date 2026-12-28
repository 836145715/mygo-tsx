// Package registry implements the Engine-level Widget and Module registries.
// Each Engine owns its own Registry so multiple Engines are isolated.
//
// Widget factories and their Element builders depend on MyGo (this is the
// allowed extension layer dependency); Module factories produce host exports
// injected as virtual JS modules bound per Session.
package registry

import (
	"fmt"
	"regexp"
	"sort"
	"strings"
	"sync"

	"github.com/egoist/mygo/ui"

	"mygotsx/runtime"
)

// Element is the MyGo element type returned by widget builders. It is an
// alias so hosts importing registry do not need to know adapter internals.
type Element = ui.Element

// WidgetContext is passed to a WidgetFactory when its element is built in a
// MyGo view context. OnDispose registers cleanup that runs when the node
// leaves the tree.
type WidgetContext interface {
	NodeID() uint32
	Prop(key string) any
	OnDispose(fn func())
}

// WidgetFactory builds a custom native widget. It is called during view
// construction (ui.Current() is valid) and returns a builder that creates the
// element in that same context. Returning an error makes the renderer show an
// error card (or fail in DevMode).
type WidgetFactory func(ctx WidgetContext) (func() Element, error)

// HostSession is the minimal per-Session identity passed to ModuleFactory.
type HostSession interface {
	ID() string
}

// ModuleFactory builds host functions for one Session. The returned map keys
// must be valid JS identifiers; each becomes an export of the virtual module
// at specifier. Export functions are invoked through a per-Session global
// object that the virtual module captures and deletes.
type ModuleFactory func(sess HostSession) (map[string]runtime.HostFunc, error)

type moduleEntry struct {
	factory    ModuleFactory
	source     []byte
	globalName string
	exports    []string
}

// Registry holds one Engine's widgets and modules. It is safe for concurrent
// registration and lookup.
type Registry struct {
	mu      sync.RWMutex
	widgets map[string]WidgetFactory
	modules map[string]*moduleEntry
	nextMod int
}

// New returns an empty Registry.
func New() *Registry {
	return &Registry{
		widgets: make(map[string]WidgetFactory),
		modules: make(map[string]*moduleEntry),
	}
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
	if _, exists := r.modules[specifier]; exists {
		return fmt.Errorf("registry: module %q already registered", specifier)
	}
	r.nextMod++
	entry := &moduleEntry{
		factory:    factory,
		globalName: fmt.Sprintf("__mygo_host_mod_%d", r.nextMod),
		source:     []byte(fmt.Sprintf("// mygo-tsx host module %s: source is generated per Load\n", specifier)),
	}
	// The compiled virtual module source depends on export names, which are
	// only known when the factory is called per Session; main source is
	// finalized in BuildHostModules.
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
			return nil, nil, fmt.Errorf("registry: module %q factory: %w", spec, err)
		}
		names := make([]string, 0, len(exports))
		for name := range exports {
			if !jsIdent.MatchString(name) {
				return nil, nil, fmt.Errorf("registry: module %q export %q is not a valid JS identifier", spec, name)
			}
			names = append(names, name)
		}
		sort.Strings(names)
		var b strings.Builder
		fmt.Fprintf(&b, "const host = globalThis[%q];\n", entry.globalName)
		fmt.Fprintf(&b, "if (!host) throw new Error('mygo-tsx host module %s is not installed');\n", spec)
		fmt.Fprintf(&b, "delete globalThis[%q];\n", entry.globalName)
		for _, name := range names {
			fmt.Fprintf(&b, "export function %s(...args) { return host.%s(...args); }\n", name, name)
		}
		src := []byte(b.String())
		mods = append(mods, runtime.HostModule{
			Specifier: spec,
			Global:    entry.globalName,
			Source:    src,
			Host:      exports,
		})
		virtuals[spec] = src
	}
	return mods, virtuals, nil
}
