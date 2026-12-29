// Package mygotsx is the public Go API for embedding TSX-written native UI
// into MyGo applications: Engine / Instance, module loading, extension
// registries and lifecycle management.
package mygotsx

import (
	"context"
	"crypto/ed25519"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"

	"mygotsx/adapter/mygo"
	"mygotsx/archive"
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
	// TrustCustomShaders allows TSX ShaderBox to compile arbitrary Kage
	// source (`shader` prop). Off by default; only enable for explicitly
	// trusted plugins/authors because a pathological shader can hang the GPU
	// (TDR). Built-in presets and whitelisted uniforms are always available.
	TrustCustomShaders bool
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
	// Archive optionally holds a signed .mygopkg archive. When set, Load
	// verifies it against TrustedKeys, extracts ui.js and uses the manifest
	// metadata before compiling (Source/File are ignored).
	Archive []byte
	// TrustedKeys is the host-provided Ed25519 public key trust set used to
	// verify Archive. An empty set rejects the archive.
	TrustedKeys []ed25519.PublicKey
}

// FromArchiveBytes creates a ModuleSource from in-memory signed archive bytes.
// The archive is verified immediately; Load/Reload verify it again.
func FromArchiveBytes(data []byte, trustedKeys ...ed25519.PublicKey) (ModuleSource, error) {
	pkg, err := archive.Open(data, trustedKeys...)
	if err != nil {
		return ModuleSource{}, err
	}
	meta := &protocol.Meta{
		ProtocolVersion:  pkg.Manifest.ProtocolVersion,
		MinEngineVersion: pkg.Manifest.MinEngineVersion,
		ModuleID:         pkg.Manifest.ModuleID,
	}
	name := pkg.Manifest.ModuleID
	if name == "" {
		name = archive.EntryName
	}
	return ModuleSource{
		Name:        name,
		Source:      append([]byte(nil), pkg.Module...),
		Meta:        meta,
		Archive:     append([]byte(nil), data...),
		TrustedKeys: append([]ed25519.PublicKey(nil), trustedKeys...),
	}, nil
}

// FromPackageFile reads a .mygopkg archive from path, verifies its signature
// against trustedKeys and returns a ModuleSource suitable for Engine.Load /
// Instance.Reload.
func FromPackageFile(path string, trustedKeys ...ed25519.PublicKey) (ModuleSource, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return ModuleSource{}, &protocol.CompileError{File: path, Message: "cannot read package file", Err: err}
	}
	src, err := FromArchiveBytes(data, trustedKeys...)
	if err != nil {
		return ModuleSource{}, err
	}
	if src.Name == archive.EntryName || src.Name == "" {
		src.Name = filepath.Base(path)
	}
	src.File = path
	return src, nil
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
	// Props are initial props passed to the root component via
	// __mygo_mount(props). They are JSON-serializable values (strings,
	// numbers, booleans, arrays, objects).
	Props map[string]any
}

// ctxLock is a context-aware mutex used to serialize Load/Reload/Close on an
// Instance. A waiting Reload can give up when its context is canceled instead
// of blocking behind a long-running Close/Reload.
type ctxLock struct {
	ch chan struct{}
}

func newCtxLock() *ctxLock {
	ch := make(chan struct{}, 1)
	ch <- struct{}{}
	return &ctxLock{ch: ch}
}

func (l *ctxLock) Lock(ctx context.Context) error {
	if ctx == nil {
		ctx = context.Background()
	}
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-l.ch:
		if err := ctx.Err(); err != nil {
			l.ch <- struct{}{}
			return err
		}
		return nil
	}
}

func (l *ctxLock) LockBackground() { _ = l.Lock(context.Background()) }

func (l *ctxLock) Unlock() { l.ch <- struct{}{} }

// stagedDispatcher buffers Session callbacks (initial UI batches) until a
// Reload swap commits. It lets a new Session be created and mounted while the
// old Session is still live, so a failure during Swapping can discard the
// staged Session and keep the old Session and UI completely intact. On Commit
// every buffered callback is forwarded to the real UI dispatcher in FIFO order
// after the old Session's cleanup has been posted.
type stagedDispatcher struct {
	mu         sync.Mutex
	target     reconciler.Dispatcher
	queue      []func()
	forwarding bool
	aborted    bool
}

func newStagedDispatcher(target reconciler.Dispatcher) *stagedDispatcher {
	return &stagedDispatcher{target: target}
}

func (s *stagedDispatcher) Post(fn func()) {
	if fn == nil {
		return
	}
	s.mu.Lock()
	if s.aborted {
		s.mu.Unlock()
		return
	}
	if s.forwarding {
		target := s.target
		s.mu.Unlock()
		target.Post(fn)
		return
	}
	s.queue = append(s.queue, fn)
	s.mu.Unlock()
}

// Commit switches to passthrough and flushes queued callbacks in order while
// holding the lock so concurrent Post calls cannot overtake queued work.
func (s *stagedDispatcher) Commit() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.aborted {
		s.queue = nil
		return
	}
	s.forwarding = true
	for len(s.queue) > 0 {
		q := s.queue
		s.queue = nil
		for _, fn := range q {
			s.target.Post(fn)
		}
	}
}

// Abort discards all buffered callbacks and ignores later posts.
func (s *stagedDispatcher) Abort() {
	s.mu.Lock()
	s.aborted = true
	s.queue = nil
	s.mu.Unlock()
}

// stagedErrorRecorder captures errors from a Session that is being staged for
// a Reload swap without touching the live instance error state or error card.
type stagedErrorRecorder struct {
	mu  sync.Mutex
	err error
}

func (r *stagedErrorRecorder) record(err error) {
	if err == nil {
		return
	}
	r.mu.Lock()
	if r.err == nil {
		r.err = err
	}
	r.mu.Unlock()
}

func (r *stagedErrorRecorder) take() error {
	r.mu.Lock()
	defer r.mu.Unlock()
	err := r.err
	r.err = nil
	return err
}

// ReloadStatus is a point-in-time snapshot of an Instance's reload history.
// Generation starts at 1 for the initial Load and increments after each
// successful Reload; Attempts counts every Reload call that started while the
// instance was open (including validation/compile failures and cancellations).
type ReloadStatus struct {
	Generation            uint64
	Attempts              uint64
	Successes             uint64
	Failures              uint64
	Rollbacks             uint64
	LastSuccessAttempt    uint64
	LastSuccessGeneration uint64
	LastFailureAttempt    uint64
	LastFailureStage      string
	LastOK                bool
}

// DevStateSnapshot is an explicit, coarse-grained developer state snapshot
// used to restore declared state after a development Reload. Host holds
// host-declared JSON-shaped state; JS holds the value returned by the
// module's explicit dev state snapshot hook (defineDevState). This is NOT
// module-level HMR or automatic signal/store preservation.
type DevStateSnapshot struct {
	Host map[string]any `json:"host,omitempty"`
	JS   any            `json:"js,omitempty"`
	// Generation records the successful session generation the snapshot was
	// exported from.
	Generation uint64 `json:"generation,omitempty"`
}

// DevStateHooks are optional host callbacks for explicit state
// snapshot/injection. ExportHost runs before a Reload swap and returns the
// host state to keep; ImportHost runs before the new Session mounts (and on
// manual RestoreDevState) to apply the snapshot. Both are called on the
// goroutine invoking Reload/Export/Restore, not on the JS loop; hooks must be
// safe for that use and must not call Instance.Reload/Close re-entrantly.
type DevStateHooks struct {
	ExportHost func() (map[string]any, error)
	ImportHost func(state map[string]any) error
}

// Instance is one loaded module mounted into a UI area. It owns an isolated
// Session (handles, event loop, memory limit).
type Instance struct {
	engine  *Engine
	id      string
	adapter *mygo.Adapter

	lifecycle  *ctxLock
	session    *reconciler.Session
	active     atomic.Pointer[reconciler.Session]
	lastOpts   MountOptions
	lastSrc    ModuleSource
	hasLastSrc bool
	cleanups   []func()

	closed atomic.Bool
	errMu  sync.Mutex
	err    error

	reloadMu     sync.Mutex
	reloadStatus ReloadStatus

	devStateMu      sync.Mutex
	devStateEnabled bool
	devStateHooks   DevStateHooks
}

type hostSession struct {
	id  string
	mu  sync.Mutex
	fns []func()
}

func (h *hostSession) ID() string { return h.id }

func (h *hostSession) OnCleanup(fn func()) {
	if fn == nil {
		return
	}
	h.mu.Lock()
	h.fns = append(h.fns, fn)
	h.mu.Unlock()
}

func (h *hostSession) runCleanups() {
	h.mu.Lock()
	fns := h.fns
	h.fns = nil
	h.mu.Unlock()
	for i := len(fns) - 1; i >= 0; i-- {
		func() {
			defer func() { _ = recover() }()
			fns[i]()
		}()
	}
}

func (ins *Instance) runCleanupsLocked() {
	fns := ins.cleanups
	ins.cleanups = nil
	for i := len(fns) - 1; i >= 0; i-- {
		func() {
			defer func() { _ = recover() }()
			fns[i]()
		}()
	}
}

func (ins *Instance) readAndValidateSource(src ModuleSource) (string, []byte, error) {
	data := src.Source
	name := src.Name
	var override *protocol.Meta
	if len(src.Archive) > 0 {
		pkg, err := archive.Open(src.Archive, src.TrustedKeys...)
		if err != nil {
			return "", nil, err
		}
		data = pkg.Module
		name = src.Name
		if name == "" {
			if pkg.Manifest.ModuleID != "" {
				name = pkg.Manifest.ModuleID
			} else {
				name = archive.EntryName
			}
		}
		archMeta := protocol.Meta{
			ProtocolVersion:  pkg.Manifest.ProtocolVersion,
			MinEngineVersion: pkg.Manifest.MinEngineVersion,
			ModuleID:         pkg.Manifest.ModuleID,
		}
		if src.Meta != nil {
			if src.Meta.ProtocolVersion != 0 && src.Meta.ProtocolVersion != archMeta.ProtocolVersion {
				return "", nil, &protocol.ProtocolError{Reason: "ModuleSource.Meta conflicts with archive manifest", ExpectedVersion: archMeta.ProtocolVersion, ActualVersion: src.Meta.ProtocolVersion}
			}
			if src.Meta.MinEngineVersion != "" && archMeta.MinEngineVersion != "" && src.Meta.MinEngineVersion != archMeta.MinEngineVersion {
				return "", nil, &protocol.ProtocolError{Reason: "ModuleSource.Meta conflicts with archive manifest", MinEngineVersion: archMeta.MinEngineVersion, EngineVersion: src.Meta.MinEngineVersion}
			}
			if archMeta.MinEngineVersion == "" {
				archMeta.MinEngineVersion = src.Meta.MinEngineVersion
			}
			if archMeta.ModuleID == "" {
				archMeta.ModuleID = src.Meta.ModuleID
			}
		}
		override = &archMeta
	} else {
		if len(data) == 0 && src.File != "" {
			b, err := os.ReadFile(src.File)
			if err != nil {
				return "", nil, &protocol.CompileError{File: src.File, Message: "cannot read module file", Err: err}
			}
			data = b
		}
		override = src.Meta
	}
	if len(data) == 0 {
		return "", nil, &protocol.CompileError{File: src.Name, Message: "empty module source"}
	}
	if _, err := protocol.ValidateSource(data, override); err != nil {
		return "", nil, err
	}
	if name == "" {
		name = "ui.js"
	}
	return name, data, nil
}

func (ins *Instance) newSession(ctx context.Context, mod *runtime.Module, mods []runtime.HostModule, hs *hostSession, opts MountOptions, dispatcher reconciler.Dispatcher, onError func(error)) (*reconciler.Session, error) {
	if dispatcher == nil {
		dispatcher = ins.adapter
	}
	if onError == nil {
		onError = ins.recordError
	}
	memLimit := ins.engine.opts.MaxMemoryBytes
	if memLimit < 0 {
		memLimit = 0
	}
	sess, err := reconciler.NewSession(ctx, reconciler.Options{
		Compiler:           ins.engine.compiler,
		Module:             mod,
		Dispatcher:         dispatcher,
		Applier:            ins.adapter,
		MemoryLimit:        memLimit,
		ExecTimeout:        ins.engine.opts.ExecTimeout,
		DisableDynamicCode: ins.engine.opts.DisableEval,
		MaxDynamicSource:   ins.engine.opts.MaxDynamicSource,
		Modules:            mods,
		InitialProps:       opts.Props,
		DevMode:            ins.engine.opts.DevMode,
		WindowSize: func() (float64, float64, bool) {
			w, h, ok := ins.adapter.WindowSize()
			return float64(w), float64(h), ok
		},
		OnError: onError,
	})
	if err != nil {
		return nil, err
	}
	return sess, nil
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
	name, data, err := (&Instance{engine: e}).readAndValidateSource(src)
	if err != nil {
		return nil, err
	}
	id := opts.ID
	if id == "" {
		id = fmt.Sprintf("instance-%d", e.nextID.Add(1))
	}
	hs := &hostSession{id: id}
	mods, virtuals, err := e.reg.BuildHostModules(hs)
	if err != nil {
		hs.runCleanups()
		return nil, &protocol.RuntimeError{Message: err.Error(), Phase: "module"}
	}
	mod, err := e.compiler.Compile(ctx, name, data, virtuals)
	if err != nil {
		hs.runCleanups()
		return nil, err
	}

	adapter := mygo.NewAdapter(mygo.Options{
		DevMode:        e.opts.DevMode,
		Widgets:        e.reg.Widgets(),
		Streams:        e.reg,
		TrustedShaders: e.opts.TrustCustomShaders,
	})
	inst := &Instance{engine: e, id: id, adapter: adapter, lifecycle: newCtxLock(), lastOpts: opts}
	inst.reloadStatus = ReloadStatus{Generation: 1, LastSuccessGeneration: 1, LastOK: true}
	adapter.SetReloadInfo(inst.adapterReloadInfo())
	inst.cleanups = append(inst.cleanups, hs.runCleanups)

	sess, err := inst.newSession(ctx, mod, mods, hs, opts, nil, nil)
	if err != nil {
		inst.runCleanupsLocked()
		return nil, err
	}
	adapter.BeginSession(sess)
	inst.session = sess
	inst.active.Store(sess)
	adapter.SetOnEvent(func(nodeID uint32, event string, payload map[string]any) {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchEvent(nodeID, event, payload)
		}
	})
	adapter.SetOnWindowSize(func(w, h float32) {
		if cur := inst.active.Load(); cur != nil {
			cur.DispatchWindowSize(w, h)
		}
	})
	adapter.SetOnReload(func() {
		go func() {
			src, ok := inst.lastSource()
			if !ok {
				return
			}
			_ = inst.Reload(context.Background(), src)
		}()
	})

	rootID, err := sess.Mount(ctx)
	if err != nil {
		_ = sess.Close()
		inst.active.Store(nil)
		inst.runCleanupsLocked()
		return nil, err
	}
	adapter.SetRoot(rootID)
	inst.storeLastSource(mod.Hash(), src, data)
	// The fresh Session mounted before Render binds a size; replay the
	// current content size once its windowSize() subscriber exists.
	adapter.PushWindowSize()
	return inst, nil
}

func (ins *Instance) storeLastSource(hash string, src ModuleSource, data []byte) {
	cp := ModuleSource{Name: src.Name, File: src.File, Meta: src.Meta}
	if len(data) > 0 {
		cp.Source = ins.engine.sharedSource(hash, data)
	}
	if len(src.Archive) > 0 {
		cp.Archive = append([]byte(nil), src.Archive...)
		cp.TrustedKeys = append([]ed25519.PublicKey(nil), src.TrustedKeys...)
	}
	ins.lastSrc = cp
	ins.hasLastSrc = true
}

func (ins *Instance) lastSource() (ModuleSource, bool) {
	if !ins.hasLastSrc {
		return ModuleSource{}, false
	}
	cp := ins.lastSrc
	if len(cp.Source) > 0 {
		cp.Source = append([]byte(nil), cp.Source...)
	}
	if len(cp.Archive) > 0 {
		cp.Archive = append([]byte(nil), cp.Archive...)
		cp.TrustedKeys = append([]ed25519.PublicKey(nil), cp.TrustedKeys...)
	}
	return cp, true
}

func (ins *Instance) recordError(err error) {
	if err == nil || ins.closed.Load() {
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

// InstanceStats is a point-in-time snapshot of an Instance's active Session
// for host diagnostics and tests. All counts are zero after Close.
type InstanceStats struct {
	// Nodes, Styles and Callbacks are the current Session handle-table sizes.
	Nodes     int
	Styles    int
	Callbacks int
	// PendingOps is the number of buffered-but-uncommitted bridge ops.
	PendingOps int
	// DroppedOps counts bridge ops/events discarded after close or failure.
	DroppedOps uint64
	// Batches counts committed batches applied or queued by the Session.
	Batches uint64
	// AppliedOps counts bridge ops applied on the UI thread.
	AppliedOps uint64
	// Builds, Cleanups and Reloads are adapter counters for node builds,
	// OnCleanup callbacks and reload root replacements.
	Builds   uint64
	Cleanups uint64
	Reloads  uint64
	// CanvasDraws counts offscreen Canvas redraws; LiveCanvases is the number
	// of offscreen Canvas resources retained by live node records.
	CanvasDraws  uint64
	LiveCanvases int
	// LiveShaders is the number of ShaderBox node records retaining a compiled
	// shader reference (zero after unmount/Close/Reload rollback cleanup).
	LiveShaders int

	// Generation is the current successful session generation (1 after the
	// initial Load, incremented by each successful Reload). ReloadAttempts,
	// ReloadSuccesses, ReloadFailures and ReloadRollbacks are instance-level
	// reload counters, reported only while the instance is open.
	Generation      uint64
	ReloadAttempts  uint64
	ReloadSuccesses uint64
	ReloadFailures  uint64
	ReloadRollbacks uint64
}

// InstanceDiagnostics is a public point-in-time snapshot for host logging and
// AI repair loops. Error remains the original structured error (use
// protocol.CodeOf to classify). Reload carries the cumulative reload history
// (success/failure/rollback counts, generation and last failure stage).
type InstanceDiagnostics struct {
	ID      string
	State   string // "active", "error", "closed" or "idle"
	ErrCode string
	Error   error
	Stats   InstanceStats
	Reload  ReloadStatus
}

// ReloadStatus returns a point-in-time snapshot of the instance's reload
// history.
func (ins *Instance) ReloadStatus() ReloadStatus {
	ins.reloadMu.Lock()
	defer ins.reloadMu.Unlock()
	return ins.reloadStatus
}

func (ins *Instance) adapterReloadInfo() mygo.ReloadInfo {
	st := ins.ReloadStatus()
	return mygo.ReloadInfo{
		Generation:            st.Generation,
		Attempts:              st.Attempts,
		Successes:             st.Successes,
		Failures:              st.Failures,
		Rollbacks:             st.Rollbacks,
		LastSuccessAttempt:    st.LastSuccessAttempt,
		LastSuccessGeneration: st.LastSuccessGeneration,
		LastFailureAttempt:    st.LastFailureAttempt,
		LastFailureStage:      st.LastFailureStage,
	}
}

func (ins *Instance) syncReloadInfo() {
	ins.adapter.SetReloadInfo(ins.adapterReloadInfo())
}

func (ins *Instance) nextReloadAttempt() uint64 {
	ins.reloadMu.Lock()
	defer ins.reloadMu.Unlock()
	ins.reloadStatus.Attempts++
	ins.reloadStatus.LastOK = false
	return ins.reloadStatus.Attempts
}

func (ins *Instance) finishReloadAttempt(attempt uint64, stage string, err error, rolledBack bool) {
	ins.reloadMu.Lock()
	st := &ins.reloadStatus
	if err == nil {
		st.Successes++
		st.Generation++
		st.LastSuccessAttempt = attempt
		st.LastSuccessGeneration = st.Generation
		st.LastOK = true
	} else {
		st.Failures++
		if rolledBack {
			st.Rollbacks++
		}
		st.LastFailureAttempt = attempt
		st.LastFailureStage = stage
		st.LastOK = false
	}
	ins.reloadMu.Unlock()
	ins.syncReloadInfo()
}

// Diagnostics returns a consistent snapshot of the instance's state, last
// structured error and Session/adapter counters.
func (ins *Instance) Diagnostics() InstanceDiagnostics {
	state := "idle"
	if ins.closed.Load() {
		state = "closed"
	} else if ins.active.Load() != nil {
		state = "active"
	}
	err := ins.Err()
	if err != nil && state != "closed" {
		state = "error"
	}
	return InstanceDiagnostics{
		ID:      ins.id,
		State:   state,
		ErrCode: protocol.CodeOf(err),
		Error:   err,
		Stats:   ins.Stats(),
		Reload:  ins.ReloadStatus(),
	}
}

// Stats returns a snapshot of the active Session's handles and counters.
func (ins *Instance) Stats() InstanceStats {
	if ins.closed.Load() {
		return InstanceStats{}
	}
	sess := ins.active.Load()
	if sess == nil {
		// During a swap or after an unrecoverable failure there is no active
		// Session, but reload counters remain observable.
		st := ins.ReloadStatus()
		return InstanceStats{
			Generation:      st.Generation,
			ReloadAttempts:  st.Attempts,
			ReloadSuccesses: st.Successes,
			ReloadFailures:  st.Failures,
			ReloadRollbacks: st.Rollbacks,
		}
	}
	st := ins.ReloadStatus()
	return InstanceStats{
		Nodes:           sess.NodeCount(),
		Styles:          sess.StyleCount(),
		Callbacks:       sess.CallbackCount(),
		PendingOps:      sess.PendingOps(),
		DroppedOps:      sess.DroppedOps(),
		Batches:         sess.Batches(),
		AppliedOps:      sess.AppliedOps(),
		Builds:          ins.adapter.BuildCount(),
		Cleanups:        ins.adapter.CleanupCount(),
		Reloads:         ins.adapter.ReloadCount(),
		CanvasDraws:     ins.adapter.CanvasDrawCount(),
		LiveCanvases:    int(ins.adapter.LiveCanvases()),
		LiveShaders:     int(ins.adapter.LiveShaders()),
		Generation:      st.Generation,
		ReloadAttempts:  st.Attempts,
		ReloadSuccesses: st.Successes,
		ReloadFailures:  st.Failures,
		ReloadRollbacks: st.Rollbacks,
	}
}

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

// Reload replaces the running Session and root view on the UI thread with a
// fresh Session built from src. The default state strategy is a full rebuild:
// JS state, handles and native nodes of the old Session are discarded and the
// new module starts from its initial state. Static metadata/compile errors
// leave the old Session intact and are returned without changing the UI.
// Once the swap starts, the old Session's handles are invalidated immediately
// (its loop is terminated) and its UI cleanup is posted before the new
// Session's initial batch, so the old Handle IDs can never address new nodes.
//
// Reload is serialized with Load/Close on the Instance and must not be called
// from a JS callback (returns *protocol.BridgeError).
// EnableDevState enables the optional coarse-grained development state
// snapshot/injection contract for Reload. With hooks zeroed, only the module's
// explicit JS dev state hook (defineDevState) is exported/restored. When
// ExportHost/ImportHost are provided, host-declared JSON state is exported
// before the swap and imported before the new Session mounts. This is not
// fine-grained HMR and does not preserve undisclosed module state.
func (ins *Instance) EnableDevState(hooks DevStateHooks) {
	ins.devStateMu.Lock()
	ins.devStateEnabled = true
	ins.devStateHooks = hooks
	ins.devStateMu.Unlock()
}

// DisableDevState turns off automatic dev state snapshot/injection for Reload.
func (ins *Instance) DisableDevState() {
	ins.devStateMu.Lock()
	ins.devStateEnabled = false
	ins.devStateHooks = DevStateHooks{}
	ins.devStateMu.Unlock()
}

func (ins *Instance) devStateConfig() (enabled bool, hooks DevStateHooks) {
	ins.devStateMu.Lock()
	defer ins.devStateMu.Unlock()
	return ins.devStateEnabled, ins.devStateHooks
}

func cloneHostState(state map[string]any) map[string]any {
	if state == nil {
		return nil
	}
	cp := make(map[string]any, len(state))
	for k, v := range state {
		cp[k] = v
	}
	return cp
}

func (ins *Instance) wrapStateError(err error) error {
	st := ins.ReloadStatus()
	return &protocol.ReloadError{Stage: protocol.ReloadStageState, Attempt: st.Attempts, Generation: st.Generation, Err: err}
}

// exportDevStateLocked captures explicit host and JS state from sess. The
// caller must hold the lifecycle lock. Missing module hooks are not errors.
func (ins *Instance) exportDevStateLocked(ctx context.Context, sess *reconciler.Session, hooks DevStateHooks) (DevStateSnapshot, error) {
	snap := DevStateSnapshot{Generation: ins.ReloadStatus().Generation}
	if sess != nil {
		js, ok, err := sess.ExportDevState(ctx)
		if err != nil {
			return snap, err
		}
		if ok && js != nil {
			snap.JS = js
		}
	}
	if hooks.ExportHost != nil {
		host, err := hooks.ExportHost()
		if err != nil {
			return snap, err
		}
		snap.Host = cloneHostState(host)
	}
	return snap, nil
}

// ExportDevState captures the explicit coarse-grained developer state
// snapshot from the active Session (host hooks plus the module's optional JS
// dev state hook). It is serialized with Reload/Close on the Instance.
func (ins *Instance) ExportDevState(ctx context.Context) (DevStateSnapshot, error) {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ins.lifecycle.Lock(ctx); err != nil {
		return DevStateSnapshot{}, &protocol.TimeoutError{Stage: "state", Err: err}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		return DevStateSnapshot{}, protocol.ErrClosed
	}
	sess := ins.active.Load()
	if sess == nil {
		return DevStateSnapshot{}, ins.wrapStateError(&protocol.RuntimeError{Message: "instance has no active session", Phase: "state"})
	}
	_, hooks := ins.devStateConfig()
	snap, err := ins.exportDevStateLocked(ctx, sess, hooks)
	if err != nil {
		return DevStateSnapshot{}, ins.wrapStateError(err)
	}
	return snap, nil
}

// RestoreDevState injects an explicit state snapshot into the active Session:
// host ImportHost (if configured) runs first, then the module's explicit JS
// restore hook (defineDevState.restore) is invoked on the JS event loop.
func (ins *Instance) RestoreDevState(ctx context.Context, snap DevStateSnapshot) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if err := ins.lifecycle.Lock(ctx); err != nil {
		return &protocol.TimeoutError{Stage: "state", Err: err}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		return protocol.ErrClosed
	}
	sess := ins.active.Load()
	if sess == nil {
		return ins.wrapStateError(&protocol.RuntimeError{Message: "instance has no active session", Phase: "state"})
	}
	_, hooks := ins.devStateConfig()
	if hooks.ImportHost != nil {
		if err := hooks.ImportHost(cloneHostState(snap.Host)); err != nil {
			return ins.wrapStateError(err)
		}
	}
	if snap.JS != nil {
		if _, err := sess.RestoreDevState(ctx, snap.JS); err != nil {
			return ins.wrapStateError(err)
		}
	}
	return nil
}

func reloadSourceStage(err error) string {
	var ae *archive.Error
	if errors.As(err, &ae) {
		return protocol.ReloadStageArchive
	}
	var pe *protocol.ProtocolError
	if errors.As(err, &pe) {
		return protocol.ReloadStageMeta
	}
	return protocol.ReloadStageSource
}

func cancelReloadError(ctx context.Context, inner error) error {
	if ctx == nil {
		return &protocol.TimeoutError{Stage: "reload", Err: context.Canceled}
	}
	if inner != nil {
		var te *protocol.TimeoutError
		if errors.As(inner, &te) {
			return inner
		}
	}
	return &protocol.TimeoutError{Stage: "reload", Err: ctx.Err()}
}

// Reload replaces the running Session and root view with a fresh Session
// built from src. The default state strategy is a full rebuild: JS state,
// handles and native nodes of the old Session are discarded and the new
// module starts from its initial state.
//
// Contract (v0.4):
//   - Serialization: Reload is serialized with Close and other Reload calls on
//     the Instance. Waiting for the lifecycle lock honors ctx; a canceled ctx
//     returns a *protocol.ReloadError wrapping *protocol.TimeoutError with
//     stage "cancel" without touching the old Session.
//   - Pre-check failures: source/archive/meta/module-build/compile failures
//     happen before the swap begins and leave the old Session, its handles and
//     the current UI untouched. The returned error is a *protocol.ReloadError
//     with the failing stage and the underlying structured error unwrapped.
//   - Staged swap and rollback: a new Session is created and mounted against a
//     staging dispatcher that buffers its UI callbacks while the old Session
//     stays live. A failure during new Session creation, state restore or Mount
//     discards the staged Session and returns a ReloadError with stage
//     "session"/"mount"/"state" (rollback counted); the old Session and UI
//     remain active and interactive. Only after the staged Session mounted
//     successfully is the old Session closed; its UI cleanup is queued before
//     the staged Session's initial batch so old Handle IDs can never address
//     new nodes and old cleanup always runs before new UI work.
//   - Runtime failures after the swap: once the swap commits, JS runtime errors
//     in callbacks enter the recoverable error state (native error card; the
//     last successful source stays available for the "重新加载" button and a
//     later Reload). The returned error is wrapped with stage "swap" only
//     when closing the old Session itself fails; a new Reload can recover.
//   - Optional development state: when EnableDevState is configured, explicit
//     host and JS state snapshots (DevStateHooks + defineDevState) are
//     exported before the swap and injected before the new Session mounts.
//     Failure in that stage returns ReloadError stage "state" and rolls back
//     the staged Session (best-effort host ImportHost restore) so the old
//     Session and UI stay active.
//   - Must not be called from a JS callback (returns a *protocol.BridgeError
//     wrapped in a ReloadError with stage "precheck").
func (ins *Instance) Reload(ctx context.Context, src ModuleSource) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if ins.closed.Load() {
		return protocol.ErrClosed
	}
	attempt := ins.nextReloadAttempt()
	if err := ins.lifecycle.Lock(ctx); err != nil {
		timeout := &protocol.TimeoutError{Stage: "reload", Err: err}
		gen := ins.ReloadStatus().Generation
		ins.finishReloadAttempt(attempt, protocol.ReloadStageCancel, timeout, false)
		return &protocol.ReloadError{Stage: protocol.ReloadStageCancel, Attempt: attempt, Generation: gen, Err: timeout}
	}
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		ins.finishReloadAttempt(attempt, protocol.ReloadStageClosed, protocol.ErrClosed, false)
		return protocol.ErrClosed
	}
	fail := func(stage string, err error, rolledBack bool) error {
		gen := ins.ReloadStatus().Generation
		ins.finishReloadAttempt(attempt, stage, err, rolledBack)
		if err == nil {
			err = errors.New("reload failed")
		}
		if re, ok := err.(*protocol.ReloadError); ok {
			re.Stage = stage
			re.Attempt = attempt
			re.Generation = gen
			return re
		}
		return &protocol.ReloadError{Stage: stage, Attempt: attempt, Generation: gen, Err: err}
	}
	if cur := ins.active.Load(); cur != nil {
		if sc := cur.Script(); sc != nil && sc.InLoop() {
			return fail(protocol.ReloadStagePrecheck, &protocol.BridgeError{Op: "reload", Reason: "Reload must not be called from a JS callback"}, false)
		}
	}
	if err := ctx.Err(); err != nil {
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, false)
	}
	// Validate/compile before disturbing the current Session.
	name, data, err := ins.readAndValidateSource(src)
	if err != nil {
		return fail(reloadSourceStage(err), err, false)
	}
	if err := ctx.Err(); err != nil {
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, false)
	}
	hs := &hostSession{id: ins.id}
	mods, virtuals, err := ins.engine.reg.BuildHostModules(hs)
	if err != nil {
		hs.runCleanups()
		return fail(protocol.ReloadStageModule, &protocol.RuntimeError{Message: err.Error(), Phase: "module"}, false)
	}
	mod, err := ins.engine.compiler.Compile(ctx, name, data, virtuals)
	if err != nil {
		hs.runCleanups()
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), false)
		}
		return fail(protocol.ReloadStageCompile, err, false)
	}
	if err := ctx.Err(); err != nil {
		hs.runCleanups()
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, false)
	}

	// Optional coarse-grained development state snapshot/injection. Host
	// ExportHost and the module's explicit JS snapshot hook run before the
	// swap; host ImportHost and the staged Session's pending JS restore run
	// before Mount so the rebuilt UI starts with the declared state.
	devEnabled, devHooks := ins.devStateConfig()
	var devSnap DevStateSnapshot
	hostImported := false
	restoreHost := func() {
		if hostImported && devHooks.ImportHost != nil {
			_ = devHooks.ImportHost(cloneHostState(devSnap.Host))
		}
	}
	abortStaged := func(sess *reconciler.Session, disp *stagedDispatcher, hs *hostSession) {
		if sess != nil {
			_ = sess.Close()
		}
		disp.Abort()
		hs.runCleanups()
		restoreHost()
	}
	if devEnabled {
		snap, serr := ins.exportDevStateLocked(ctx, ins.active.Load(), devHooks)
		if serr != nil {
			hs.runCleanups()
			if ctx.Err() != nil {
				return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, serr), false)
			}
			return fail(protocol.ReloadStageState, serr, false)
		}
		devSnap = snap
		if devHooks.ImportHost != nil {
			if err := devHooks.ImportHost(cloneHostState(devSnap.Host)); err != nil {
				hs.runCleanups()
				if ctx.Err() != nil {
					return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), true)
				}
				return fail(protocol.ReloadStageState, err, true)
			}
			hostImported = true
		}
	}
	if err := ctx.Err(); err != nil {
		restoreHost()
		hs.runCleanups()
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, true)
	}

	// Stage the new Session against a buffering dispatcher while the old
	// Session remains live. Nothing touches the adapter until commit.
	stagedDisp := newStagedDispatcher(ins.adapter)
	errRec := &stagedErrorRecorder{}
	sess, err := ins.newSession(ctx, mod, mods, hs, ins.lastOpts, stagedDisp, errRec.record)
	if err != nil {
		abortStaged(nil, stagedDisp, hs)
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), true)
		}
		return fail(protocol.ReloadStageSession, err, true)
	}
	if devEnabled && devSnap.JS != nil {
		if _, rerr := sess.RestoreDevState(ctx, devSnap.JS); rerr != nil {
			abortStaged(sess, stagedDisp, hs)
			if ctx.Err() != nil {
				return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, rerr), true)
			}
			return fail(protocol.ReloadStageState, rerr, true)
		}
	}
	if err := ctx.Err(); err != nil {
		abortStaged(sess, stagedDisp, hs)
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, true)
	}
	rootID, err := sess.Mount(ctx)
	if err != nil {
		abortStaged(sess, stagedDisp, hs)
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, err), true)
		}
		return fail(protocol.ReloadStageMount, err, true)
	}
	if pending := errRec.take(); pending != nil {
		abortStaged(sess, stagedDisp, hs)
		if ctx.Err() != nil {
			return fail(protocol.ReloadStageCancel, cancelReloadError(ctx, pending), true)
		}
		return fail(protocol.ReloadStageMount, pending, true)
	}
	if err := ctx.Err(); err != nil {
		abortStaged(sess, stagedDisp, hs)
		return fail(protocol.ReloadStageCancel, &protocol.TimeoutError{Stage: "reload", Err: err}, true)
	}

	// Commit: close the old Session first (invalidates old handles, posts old
	// UI cleanup), run old host cleanups, then hand the staged Session to the
	// adapter and flush its initial batches after the old cleanup.
	old := ins.session
	ins.active.Store(nil)
	if old != nil {
		if err := old.Close(); err != nil {
			ins.active.Store(old)
			abortStaged(sess, stagedDisp, hs)
			return fail(protocol.ReloadStageSwap, err, true)
		}
	}
	ins.runCleanupsLocked()
	ins.session = sess
	ins.cleanups = append(ins.cleanups, hs.runCleanups)
	ins.adapter.SetRoot(rootID)
	ins.adapter.BeginSession(sess)
	sess.SetOnError(ins.recordError)
	ins.active.Store(sess)
	stagedDisp.Commit()
	ins.adapter.PushWindowSize()
	ins.errMu.Lock()
	ins.err = nil
	ins.errMu.Unlock()
	ins.storeLastSource(mod.Hash(), src, data)
	ins.finishReloadAttempt(attempt, "", nil, false)
	return nil
}

// Err returns the most recent structured error recorded for this instance.
func (ins *Instance) Err() error {
	ins.errMu.Lock()
	err := ins.err
	ins.errMu.Unlock()
	if err != nil {
		return err
	}
	if sess := ins.active.Load(); sess != nil {
		return sess.Err()
	}
	return nil
}

// Close invalidates handles immediately, terminates the JS event loop and
// posts UI cleanup asynchronously to the UI thread (call Tester.Frame to
// drain in headless tests, or use Done()). Calling Close from a JS callback
// is rejected with a structured BridgeError without deadlocking or closing
// the instance.
func (ins *Instance) Close() error {
	ins.lifecycle.LockBackground()
	defer ins.lifecycle.Unlock()
	if ins.closed.Load() {
		return nil
	}
	if ins.session == nil {
		ins.closed.Store(true)
		ins.runCleanupsLocked()
		return nil
	}
	if err := ins.session.Close(); err != nil {
		return err
	}
	ins.closed.Store(true)
	ins.active.Store(nil)
	ins.runCleanupsLocked()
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
