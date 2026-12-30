// Package mygotsx is the public Go API for embedding TSX-written native UI
// into MyGo applications: Engine / Instance, module loading, extension
// registries and lifecycle management.
package mygotsx

import (
	"time"

	"mygotsx/adapter/mygo"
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
	// TrustCustomShaders allows TSX ShaderBox to compile arbitrary Kage
	// source (`shader` prop). Off by default; only enable for explicitly
	// trusted plugins/authors because a pathological shader can hang the GPU
	// (TDR). Built-in presets and whitelisted uniforms are always available.
	TrustCustomShaders bool
	// EnableHostActions exposes the generic host action bridge to TSX via
	// `host` from @mygo-tsx/core: clipboard read/write, openURL, native file
	// picker, OS file drop subscription, and reactive window preferences,
	// active/zoom/vibrancy/hidden state. Off by default (untrusted TSX has no
	// host capabilities); when enabled, openURL is restricted to http/https/
	// mailto/tel and file access is limited to paths the user picks/drops.
	EnableHostActions bool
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
	// ServiceFactory builds one per-Session typed Go service instance for
	// Engine.RegisterService. It must return a struct or pointer to a struct.
	ServiceFactory = registry.ServiceFactory
	// HostSession is the per-Session identity passed to ModuleFactory.
	HostSession = registry.HostSession
	// HostFunc is a Go function exposed to JS via a virtual module.
	HostFunc = runtime.HostFunc
	// Stream is an Engine-owned high-frequency data-plane channel for custom
	// widgets (integer streamId/sourceId handles).
	Stream = registry.Stream
)

// Element and Content alias the MyGo UI types so hosts can use them without
// this package re-exporting MyGo internals.
type (
	Element = mygo.Element
	Content = mygo.Content
)

// MountOptions are per-Load/mount options.
type MountOptions struct {
	// ID is an optional instance identifier for host logs.
	ID string
	// Props are initial props passed to the root component via
	// __mygo_mount(props). They are JSON-serializable values (strings,
	// numbers, booleans, arrays, objects).
	Props map[string]any
}
