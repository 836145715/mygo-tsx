package runtime

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"errors"
	"fmt"
	"sort"
	"sync"

	"github.com/MoeForge/moejs"

	"mygotsx/protocol"
)

//go:embed bridge.js
var bridgeSource []byte

// Generated ESM bundles of @mygo-tsx/core (packages/core) embedded as
// built-in virtual modules so modules importing "@mygo-tsx/core" (or
// "@mygo-tsx/core/jsx-runtime") can be linked without on-disk dependencies.
// Regenerate with `go run ./cmd/build-core` (check staleness with `-check`).
//
//go:embed core_virtual.js
var coreSource []byte

//go:embed jsx_runtime_virtual.js
var jsxRuntimeSource []byte

// CoreVirtualSource returns the embedded ESM bundle of @mygo-tsx/core used
// as a built-in virtual module. The optional compiler subpackage uses it to
// bundle TSX in memory without on-disk dependencies.
func CoreVirtualSource() []byte { return append([]byte(nil), coreSource...) }

// JSXRuntimeVirtualSource returns the embedded automatic JSX runtime bundle.
func JSXRuntimeVirtualSource() []byte { return append([]byte(nil), jsxRuntimeSource...) }

// Module is an immutable compiled (and linked) JavaScript module graph. It
// wraps a moejs.Module without exposing moejs types to callers, and can be
// loaded by any number of independent Script sessions concurrently.
type Module struct {
	mod  *moejs.Module
	name string
	hash string
	// required lists every specifier reachable from the entry's static import
	// graph (including __mygo_bridge and registered host modules). Script only
	// installs the globals of modules actually imported; an unimported host
	// module's capability table is never placed on globalThis.
	required map[string]bool
}

// Name returns the module name given to Compile.
func (m *Module) Name() string {
	if m == nil {
		return ""
	}
	return m.name
}

// Hash returns the content hash of the compiled module graph.
func (m *Module) Hash() string {
	if m == nil {
		return ""
	}
	return m.hash
}

// Compiler caches compiled and linked moejs modules by source content hash.
// It is safe for concurrent use by multiple Sessions / Instances.
type Compiler struct {
	mu       sync.Mutex
	compiled map[string]*moejs.Module
	linked   map[string]*moejs.Module

	bridgeOnce sync.Once
	bridgeMod  *moejs.Module
	bridgeErr  error
}

// NewCompiler returns an empty module compiler/cache.
func NewCompiler() *Compiler {
	return &Compiler{
		compiled: make(map[string]*moejs.Module),
		linked:   make(map[string]*moejs.Module),
	}
}

func (c *Compiler) bridge() (*moejs.Module, error) {
	c.bridgeOnce.Do(func() {
		c.bridgeMod, c.bridgeErr = moejs.Compile("__mygo_bridge.js", string(bridgeSource))
	})
	return c.bridgeMod, c.bridgeErr
}

func contentKey(name string, src []byte) string {
	h := sha256.New()
	h.Write([]byte(name))
	h.Write([]byte{0})
	h.Write(src)
	return hex.EncodeToString(h.Sum(nil))
}

// Compile compiles and links src (an ES module) with the built-in
// __mygo_bridge virtual module plus the supplied virtuals (specifier ->
// module source). Compiled modules are cached by content hash so loading the
// same artifact in several Instances compiles it only once.
//
// virtuals may contain "@mygo-tsx/core" and host-module specifiers; the
// resolver never reads the filesystem or network.
func (c *Compiler) Compile(ctx context.Context, name string, src []byte, virtuals map[string][]byte) (*Module, error) {
	if err := ctx.Err(); err != nil {
		return nil, &protocol.TimeoutError{Stage: "compile", Err: err}
	}
	c.mu.Lock()
	defer c.mu.Unlock()

	entryHash := contentKey(name, src)
	entry, err := c.compileLocked(ctx, name, entryHash, src)
	if err != nil {
		return nil, err
	}

	type virtualEntry struct {
		spec string
		hash string
		mod  *moejs.Module
	}
	var list []virtualEntry
	seen := map[string]bool{}
	// Built-in virtual modules: __mygo_bridge, @mygo-tsx/core and its
	// jsx-runtime. Explicit virtuals may override core/jsx-runtime.
	builtins := map[string][]byte{
		"@mygo-tsx/core":             coreSource,
		"@mygo-tsx/core/jsx-runtime": jsxRuntimeSource,
	}
	for spec, v := range virtuals {
		if spec == "" || spec == "__mygo_bridge" {
			continue
		}
		if seen[spec] {
			continue
		}
		seen[spec] = true
		vh := contentKey(spec+".js", v)
		m, cerr := c.compileLocked(ctx, spec+".js", vh, v)
		if cerr != nil {
			return nil, cerr
		}
		list = append(list, virtualEntry{spec: spec, hash: vh, mod: m})
	}
	for spec, v := range builtins {
		if seen[spec] || len(v) == 0 {
			continue
		}
		seen[spec] = true
		vh := contentKey(spec+".js", v)
		m, cerr := c.compileLocked(ctx, spec+".js", vh, v)
		if cerr != nil {
			return nil, cerr
		}
		list = append(list, virtualEntry{spec: spec, hash: vh, mod: m})
	}
	sort.Slice(list, func(i, j int) bool { return list[i].spec < list[j].spec })

	bridgeMod, err := c.bridge()
	if err != nil {
		return nil, MapError(err, "compile", 0)
	}
	bridgeHash := contentKey("__mygo_bridge.js", bridgeSource)

	bySpec := make(map[string]*moejs.Module, len(list)+1)
	bySpec["__mygo_bridge"] = bridgeMod
	for _, v := range list {
		bySpec[v.spec] = v.mod
	}
	required := reachableSpecifiers(entry, bySpec)

	linkKey := entryHash
	for _, v := range list {
		linkKey += "|" + v.spec + ":" + v.hash
	}
	linkKey += "|__mygo_bridge:" + bridgeHash

	linked, ok := c.linked[linkKey]
	if !ok {
		resolve := func(_ moejs.Referrer, specifier string) (*moejs.Module, error) {
			if m, ok := bySpec[specifier]; ok {
				return m, nil
			}
			return nil, fmt.Errorf("unknown module %q", specifier)
		}
		var lerr error
		linked, lerr = moejs.Link(entry, resolve)
		if lerr != nil {
			return nil, MapError(lerr, "link", 0)
		}
		c.linked[linkKey] = linked
	}
	return &Module{mod: linked, name: name, hash: entryHash, required: required}, nil
}

// reachableSpecifiers walks the static module requests from entry through
// known virtual modules and returns the set of specifiers the link graph can
// actually evaluate. It is used to install host globals only for modules the
// artifact imports.
func reachableSpecifiers(entry *moejs.Module, bySpec map[string]*moejs.Module) map[string]bool {
	required := map[string]bool{}
	seenModules := map[*moejs.Module]bool{}
	var visit func(m *moejs.Module)
	visit = func(m *moejs.Module) {
		if m == nil || seenModules[m] {
			return
		}
		seenModules[m] = true
		for _, spec := range m.Requests() {
			required[spec] = true
			if dep, ok := bySpec[spec]; ok {
				visit(dep)
			}
		}
	}
	visit(entry)
	return required
}

func (m *Module) requires(specifier string) bool {
	if m == nil {
		return false
	}
	return m.required[specifier]
}

func (c *Compiler) compileLocked(ctx context.Context, name, key string, src []byte) (*moejs.Module, error) {
	if m, ok := c.compiled[key]; ok {
		return m, nil
	}
	if err := ctx.Err(); err != nil {
		return nil, &protocol.TimeoutError{Stage: "compile", Err: err}
	}
	mod, err := moejs.CompileWith(name, string(src), moejs.CompileOptions{Context: ctx})
	if err != nil {
		if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
			return nil, &protocol.TimeoutError{Stage: "compile", Err: err}
		}
		return nil, MapError(err, "compile", 0)
	}
	c.compiled[key] = mod
	return mod, nil
}

// CompileSource is a convenience for tests and tools that want to compile
// without any extra virtual modules.
func (c *Compiler) CompileSource(ctx context.Context, name string, src []byte) (*Module, error) {
	return c.Compile(ctx, name, src, nil)
}
