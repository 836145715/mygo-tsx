package reconciler

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"time"

	"mygotsx/protocol"
	"mygotsx/runtime"
	"mygotsx/sourcemap"
)

// Dispatcher posts functions that must run on the UI thread. In a real
// window it wraps ui.Context.Post; in headless tests ui.NewTester's Context
// Post queue drained by Tester.Frame. Post is asynchronous and must not be
// assumed to run before it returns.
type Dispatcher interface {
	Post(fn func())
}

// Applier applies validated protocol operations on the UI thread. All calls
// to ApplyBatch / ApplyOp and Cleanup happen on the UI thread via Dispatch.
type Applier interface {
	ApplyBatch(ops []protocol.Op) error
	Cleanup()
}

// FrameHost asks the UI to present a frame for a pending one-shot
// afterNextFrame callback. Implementations must be safe from the JS
// goroutine and schedule UI work asynchronously (never block).
type FrameHost interface {
	RequestAfterFrame()
}

// Options configures a Session.
type Options struct {
	Compiler   *runtime.Compiler
	Module     *runtime.Module
	Dispatcher Dispatcher
	Applier    Applier

	MemoryLimit        int64
	ExecTimeout        time.Duration
	DisableDynamicCode bool
	MaxDynamicSource   int
	Modules            []runtime.HostModule
	// InitialProps is passed to the module's __mygo_mount(props) hook.
	InitialProps map[string]any
	// WindowSize reports the current window content size (DIPs) for the
	// synchronous windowSize() bridge query; ok is false before a MyGo
	// Context is bound.
	WindowSize func() (width, height float64, ok bool)

	// DevMode controls strict protocol validation (reserved for Phase 2
	// widget/property checks; handle-level validation is always strict).
	DevMode bool
	// OnError receives structured errors from async event callbacks, UI
	// apply failures and bridge reportError calls. It may be called from the
	// JS goroutine or the UI thread; implementations must be thread-safe.
	OnError func(error)
	// StoreHost backs the Instance-level store bridge (Phase 5 M2). Optional;
	// nil keeps all bridge store operations as safe no-ops.
	StoreHost StoreHost
	// NodeActions receives imperative bridge commands for rendered nodes
	// (focusNode/setChangedNode). Calls arrive on the JS goroutine; the
	// implementation must be thread-safe and schedule UI work asynchronously.
	NodeActions NodeActionHost
	// HostActions backs the generic host capability bridge (clipboard,
	// openURL, file picker/drop, window state/zoom). Optional: nil keeps all
	// generic host actions disabled with clear capability/error responses.
	HostActions HostActions
	// FrameHost asks the UI for a presented frame when a one-shot
	// afterNextFrame bridge callback is subscribed. Optional: nil still queues
	// callbacks for hosts that drive DispatchAfterFrame from their frame hook.
	FrameHost FrameHost
	// AnimatedNumbers backs the native-clocked animated numeric value bridge
	// (createAnimatedNumber / setAnimatedNumberTarget / destroyAnimatedNumber).
	// Optional: nil keeps those calls safe no-ops.
	AnimatedNumbers AnimatedNumberHost
}

// AnimatedNumberHost receives native animated numeric value commands from the
// JS bridge. Calls arrive on the JS event-loop goroutine; implementations must
// validate synchronously and schedule UI work asynchronously without blocking.
type AnimatedNumberHost interface {
	CreateAnimatedNumber(callbackID uint32, initial float64, animation map[string]any) error
	SetAnimatedNumberTarget(callbackID uint32, target float64) error
	DestroyAnimatedNumber(callbackID uint32)
}

// NodeActionHost receives imperative node commands from the JS bridge. The
// adapter implements it without importing reconciler; calls arrive on the JS
// event-loop goroutine.
type NodeActionHost interface {
	FocusNode(nodeID uint32, preventScroll, focusVisible, noRing bool)
	SetChangedNode(nodeID uint32)
	// SetActiveDescendantNode sets aria-activedescendant of nodeID to targetID
	// (0 clears it); targetID must be a rendered node or the relation is queued
	// until it mounts.
	SetActiveDescendantNode(nodeID, targetID uint32)
	// BoundsNode returns the last frame's cached bounds for nodeID in window
	// DIPs. The first query marks the node for measurement.
	BoundsNode(nodeID uint32) (x, y, width, height float64, ok bool)
	// ScrollIntoViewNode scrolls the containers around nodeID to reveal it.
	// align is "" (nearest), "start", "center" or "end"; animation is the
	// declarative animate spec (nil/empty scrolls at once).
	ScrollIntoViewNode(nodeID uint32, align string, nearestContainer bool, animation map[string]any) error
	// ScrollToNode scrolls the scroll container nodeID to (x, y). A NaN axis
	// keeps the current offset; math.MaxFloat32 reaches the scroll end.
	// animated uses the native smooth spring; animation is an optional
	// declarative animation spec.
	ScrollToNode(nodeID uint32, x, y float32, animated bool, animation map[string]any) error
	// ScrollByNode scrolls the scroll container nodeID by (dx, dy) DIPs.
	ScrollByNode(nodeID uint32, dx, dy float32, animated bool, animation map[string]any) error
	// ScrollMetricsNode returns the last-frame scroll metrics cache for nodeID
	// in JS JSON shape (offset/maxOffset/viewport/content/edges/scrolling).
	// Safe to call from the JS goroutine.
	ScrollMetricsNode(nodeID uint32) (metrics map[string]any, ok bool)
	// MeasureText shapes text with a compiled style spec and wrap width
	// (0 = no wrap), returning width/height/lineCount/truncated/lines.
	MeasureText(text string, style map[string]any, maxWidth float32) (metrics map[string]any, err error)
	// InputSelectionNode returns the cached rune selection of an Input /
	// TextArea from the last frame. The first query marks it for measurement.
	InputSelectionNode(nodeID uint32) (start, end int, ok bool)
	// SetInputSelectionNode selects runes [start, end) (caret when equal).
	SetInputSelectionNode(nodeID uint32, start, end int)
	// SelectAllInputNode selects the whole input text with caret at the end.
	SelectAllInputNode(nodeID uint32)
	// ReplaceInputTextNode replaces runes [start, end) as one undoable edit.
	ReplaceInputTextNode(nodeID uint32, start, end int, text string)
	// InsertInputTextNode replaces the current selection with text.
	InsertInputTextNode(nodeID uint32, text string)
}

type callbackRef struct {
	node  uint32
	event string
}

// Session owns the handle tables, pending operation buffer (JS side), UI
// event tables (UI side) and the runtime Script for one Instance.
type Session struct {
	id string

	compiler *runtime.Compiler
	mod      *runtime.Module
	script   *runtime.Script
	dispatch Dispatcher
	applier  Applier
	opts     Options

	closed  atomic.Bool
	nextID  uint32
	rootID  atomic.Uint32
	dropped atomic.Uint64
	batches atomic.Uint64
	applied atomic.Uint64

	hotUpdateGeneration atomic.Uint64
	hotUpdateAttempts   atomic.Uint64
	hotUpdateSuccesses  atomic.Uint64
	hotUpdateFailures   atomic.Uint64
	hotUpdateRollbacks  atomic.Uint64

	// JS-goroutine owned state (protected by handleMu because Close clears
	// it after terminating the loop and tests inspect counts).
	handleMu  sync.Mutex
	nodeIDs   map[uint32]bool
	styleIDs  map[uint32]bool
	callbacks map[uint32]callbackRef
	parentOf  map[uint32]uint32
	children  map[uint32]map[uint32]bool
	pending   []protocol.Op

	// Hot-update transaction staging (protected by handleMu): while a hot
	// update script executes, committed batches are deferred until success and
	// handle tables/pending ops can be restored on failure.
	hotStaging bool
	hotStaged  [][]protocol.Op

	// UI-thread state for event dispatch (mirrors ops applied to Applier).
	uiMu       sync.Mutex
	uiEvents   map[uint32]map[string]uint32
	uiChildren map[uint32]map[uint32]bool

	// Callback id registered by the JS windowSize() bridge subscriber.
	windowCb atomic.Uint32
	// Callback id registered by the JS host.window bridge subscriber.
	windowStateCb atomic.Uint32
	// Active host.onFileDrop bridge subscribers (callback id -> cancel).
	fileDropMu      sync.Mutex
	fileDropCancels map[uint32]func()

	// One-shot afterNextFrame callbacks queued from JS and drained on the UI
	// thread after a presented frame (registration order, auto-unsubscribed).
	afterFrameMu      sync.Mutex
	afterFramePending []uint32
	afterFrameSet     map[uint32]bool

	errMu sync.Mutex
	err   error

	onErrorMu sync.Mutex
	onError   func(error)

	// Runtime source map registry (DevMode HMR only) and the script name used
	// for module map registrations during bootstrap/hot-update execution.
	sourceMaps    *sourcemap.Registry
	hmrScriptMu   sync.Mutex
	hmrScriptName string
	hmrSourceTx   *sourcemap.Transaction

	closeOnce sync.Once
	doneCh    chan struct{}
}

// NewSession creates the runtime, injects the bridge host functions and loads
// mod. It does not mount the UI tree; call Mount next.
func NewSession(ctx context.Context, opts Options) (*Session, error) {
	if opts.Compiler == nil {
		opts.Compiler = runtime.NewCompiler()
	}
	if opts.Module == nil {
		return nil, &protocol.RuntimeError{Message: "nil module"}
	}
	if opts.ExecTimeout <= 0 {
		opts.ExecTimeout = 2 * time.Second
	}
	s := &Session{
		id:         "session",
		compiler:   opts.Compiler,
		mod:        opts.Module,
		dispatch:   opts.Dispatcher,
		applier:    opts.Applier,
		opts:       opts,
		nodeIDs:    make(map[uint32]bool),
		styleIDs:   make(map[uint32]bool),
		callbacks:  make(map[uint32]callbackRef),
		parentOf:   make(map[uint32]uint32),
		children:   make(map[uint32]map[uint32]bool),
		uiEvents:   make(map[uint32]map[string]uint32),
		uiChildren: make(map[uint32]map[uint32]bool),
		doneCh:     make(chan struct{}),
		onError:    opts.OnError,
		sourceMaps: sourcemap.NewRegistry(),
	}
	s.hmrScriptName = opts.Module.Name()
	script := runtime.NewScript(opts.Compiler, runtime.SessionOptions{
		MemoryLimit:        opts.MemoryLimit,
		ExecTimeout:        opts.ExecTimeout,
		DisableDynamicCode: opts.DisableDynamicCode,
		MaxDynamicSource:   opts.MaxDynamicSource,
		BridgeHost:         s.bridgeHost(),
		BridgeAsyncHost:    s.bridgeAsyncHost(),
		Modules:            opts.Modules,
		OnError:            s.reportError,
	})
	if err := script.Start(ctx, opts.Module); err != nil {
		_ = script.Close()
		return nil, err
	}
	s.script = script
	if opts.DevMode {
		// Enable lightweight DevTools counters from the start of a DevMode
		// Session so signal/effect owner metrics include initial mount. Release
		// sessions never enable counting; old artifacts without the optional
		// hook are ignored.
		_, _ = script.Call(ctx, "__mygo_devtools_set_enabled", true)
	}
	return s, nil
}

// Mount calls the module's __mygo_mount hook which evaluates the root
// component and queues the initial UI batch. It returns the root NodeID.
func (s *Session) Mount(ctx context.Context) (uint32, error) {
	if s.closed.Load() {
		return 0, protocol.ErrClosed
	}
	var res any
	var err error
	if len(s.opts.InitialProps) > 0 {
		res, err = s.script.Call(ctx, "__mygo_mount", map[string]any(s.opts.InitialProps))
	} else {
		res, err = s.script.Call(ctx, "__mygo_mount")
	}
	if err != nil {
		s.reportError(err)
		return 0, err
	}
	id, err := toUint32(res)
	if err != nil {
		re := &protocol.RuntimeError{Message: "invalid __mygo_mount result", Cause: err}
		s.reportError(re)
		return 0, re
	}
	s.rootID.Store(id)
	return id, nil
}

// RootID returns the root NodeID reported by __mygo_mount.
func (s *Session) RootID() uint32 { return s.rootID.Load() }

// Err returns the first structured error recorded by this Session.
func (s *Session) Err() error {
	s.errMu.Lock()
	defer s.errMu.Unlock()
	return s.err
}

// SetOnError replaces the callback receiving async errors from this Session.
// It is safe to call from any goroutine and is used after a staged Reload swap
// to route future errors to the live Instance error handler/card.
func (s *Session) SetOnError(fn func(error)) {
	s.onErrorMu.Lock()
	s.onError = fn
	s.onErrorMu.Unlock()
}

func (s *Session) currentOnError() func(error) {
	s.onErrorMu.Lock()
	fn := s.onError
	s.onErrorMu.Unlock()
	return fn
}

// reportError records the first error and notifies Options.OnError.
func (s *Session) reportError(err error) {
	if err == nil {
		return
	}
	// Errors produced while/after the Session is being closed (for example a
	// queued event task interrupted by Terminate) are expected teardown noise,
	// not instance errors.
	if s.closed.Load() {
		return
	}
	if !isStructured(err) {
		err = &protocol.RuntimeError{Message: err.Error(), Cause: err}
	}
	err = s.decorateRuntimeError(err)
	s.errMu.Lock()
	if s.err == nil {
		s.err = err
	}
	s.errMu.Unlock()
	if onErr := s.currentOnError(); onErr != nil {
		func() {
			defer func() { _ = recover() }()
			onErr(err)
		}()
	}
}

func isStructured(err error) bool {
	var se protocol.StructuredError
	return errors.As(err, &se)
}

// NodeCount, StyleCount and CallbackCount expose handle-table sizes for
// tests and diagnostics. They return zero after Close.
func (s *Session) NodeCount() int {
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		return 0
	}
	return len(s.nodeIDs)
}

func (s *Session) StyleCount() int {
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		return 0
	}
	return len(s.styleIDs)
}

func (s *Session) CallbackCount() int {
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		return 0
	}
	return len(s.callbacks)
}

// PendingOps returns the number of buffered-but-uncommitted ops.
func (s *Session) PendingOps() int {
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		return 0
	}
	return len(s.pending)
}

// DroppedOps returns how many ops/events were discarded after close or after
// an apply failure.
func (s *Session) DroppedOps() uint64 { return s.dropped.Load() }

// Batches returns how many batchCommit calls were applied or queued.
func (s *Session) Batches() uint64 { return s.batches.Load() }

// AppliedOps returns how many operations were applied on the UI thread.
func (s *Session) AppliedOps() uint64 { return s.applied.Load() }

// Script exposes the runtime Script for runtime-level diagnostics (escaping
// hatch; no moejs types are exposed).
func (s *Session) Script() *runtime.Script { return s.script }
