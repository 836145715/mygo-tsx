package reconciler

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"time"

	"mygotsx/protocol"
	"mygotsx/runtime"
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

	// JS-goroutine owned state (protected by handleMu because Close clears
	// it after terminating the loop and tests inspect counts).
	handleMu  sync.Mutex
	nodeIDs   map[uint32]bool
	styleIDs  map[uint32]bool
	callbacks map[uint32]callbackRef
	parentOf  map[uint32]uint32
	children  map[uint32]map[uint32]bool
	pending   []protocol.Op

	// UI-thread state for event dispatch (mirrors ops applied to Applier).
	uiMu       sync.Mutex
	uiEvents   map[uint32]map[string]uint32
	uiChildren map[uint32]map[uint32]bool

	// Callback id registered by the JS windowSize() bridge subscriber.
	windowCb atomic.Uint32

	errMu sync.Mutex
	err   error

	onErrorMu sync.Mutex
	onError   func(error)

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
	}
	script := runtime.NewScript(opts.Compiler, runtime.SessionOptions{
		MemoryLimit:        opts.MemoryLimit,
		ExecTimeout:        opts.ExecTimeout,
		DisableDynamicCode: opts.DisableDynamicCode,
		MaxDynamicSource:   opts.MaxDynamicSource,
		BridgeHost:         s.bridgeHost(),
		Modules:            opts.Modules,
		OnError:            s.reportError,
	})
	if err := script.Start(ctx, opts.Module); err != nil {
		_ = script.Close()
		return nil, err
	}
	s.script = script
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

func (s *Session) bridgeHost() map[string]runtime.HostFunc {
	return map[string]runtime.HostFunc{
		"registerStyles":      s.hostRegisterStyles,
		"createNode":          s.hostCreateNode,
		"createText":          s.hostCreateText,
		"setProp":             s.hostSetProp,
		"insertChild":         s.hostInsertChild,
		"removeChild":         s.hostRemoveChild,
		"addEvent":            s.hostAddEvent,
		"removeEvent":         s.hostRemoveEvent,
		"batchCommit":         s.hostBatchCommit,
		"reportError":         s.hostReportError,
		"windowSize":          s.hostWindowSize,
		"subscribeWindowSize": s.hostSubscribeWindowSize,
	}
}

func (s *Session) hostWindowSize(args []any) (any, error) {
	w, h, ok := float64(0), float64(0), false
	if s.opts.WindowSize != nil {
		w, h, ok = s.opts.WindowSize()
	}
	data, err := json.Marshal(map[string]any{
		"width": w, "height": h, "ready": ok,
	})
	if err != nil {
		return "", err
	}
	return string(data), nil
}

func (s *Session) hostSubscribeWindowSize(args []any) (any, error) {
	if len(args) == 0 {
		return nil, &protocol.BridgeError{Op: "subscribeWindowSize", Reason: "missing callback id"}
	}
	cb, err := argUint32(args, 0)
	if err != nil || cb == 0 {
		return nil, &protocol.BridgeError{Op: "subscribeWindowSize", Reason: "invalid callback id"}
	}
	s.windowCb.Store(cb)
	return nil, nil
}

// DispatchWindowSize posts a window content size update to the JS
// windowSize() signal. It is safe to call from the UI thread and never blocks.
func (s *Session) DispatchWindowSize(width, height float32) bool {
	cb := s.windowCb.Load()
	if cb == 0 || s.closed.Load() {
		return false
	}
	data, err := json.Marshal(map[string]any{"width": float64(width), "height": float64(height)})
	if err != nil {
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	return script.PostCall("__mygo_dispatch", []any{int64(cb), string(data)}, s.reportError)
}

func (s *Session) hostReportError(args []any) (any, error) {
	msg, _ := argString(args, 0)
	stack, _ := argString(args, 1)
	s.reportError(&protocol.RuntimeError{Message: msg, Stack: stack, Phase: "js"})
	return nil, nil
}

// Drop or validate operations.

func (s *Session) validateAndTrack(op protocol.Op) error {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil
	}
	if !protocol.IsKnownOp(op.Op) {
		return &protocol.BridgeError{Op: op.Op, Reason: "unknown op"}
	}
	switch op.Op {
	case protocol.OpRegisterStyles:
		if len(op.Styles) == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "empty styles"}
		}
		for id, spec := range op.Styles {
			if id == 0 {
				return &protocol.BridgeError{Op: op.Op, Handle: id, Reason: "style ID 0 is reserved"}
			}
			if s.styleIDs[id] {
				return &protocol.BridgeError{Op: op.Op, Handle: id, Reason: "style ID already registered"}
			}
			if len(s.styleIDs) >= protocol.MaxStylesPerSession {
				return &protocol.BridgeError{Op: op.Op, Reason: "style handle limit exceeded"}
			}
			if err := validateValueDepth(map[string]any(spec), 0); err != nil {
				return &protocol.BridgeError{Op: op.Op, Handle: id, Reason: err.Error(), Err: err}
			}
			s.styleIDs[id] = true
		}
	case protocol.OpCreateNode:
		if op.ID == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "node ID 0 is reserved"}
		}
		if s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "duplicate node ID"}
		}
		if op.Type == "" {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "empty node type"}
		}
		if len(s.nodeIDs) >= protocol.MaxNodesPerSession {
			return &protocol.BridgeError{Op: op.Op, Reason: "node handle limit exceeded"}
		}
		if err := validateValueDepth(map[string]any(op.Props), 0); err != nil {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: err.Error(), Err: err}
		}
		s.nodeIDs[op.ID] = true
	case protocol.OpCreateText:
		if op.ID == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "node ID 0 is reserved"}
		}
		if s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "duplicate node ID"}
		}
		if len(s.nodeIDs) >= protocol.MaxNodesPerSession {
			return &protocol.BridgeError{Op: op.Op, Reason: "node handle limit exceeded"}
		}
		s.nodeIDs[op.ID] = true
	case protocol.OpSetProp:
		if !s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "invalid node handle"}
		}
		if op.Key == "" {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "empty property key"}
		}
		if err := validateValueDepth(op.Value, 0); err != nil {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: err.Error(), Err: err}
		}
	case protocol.OpInsertChild:
		if !s.nodeIDs[op.Parent] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Parent, Reason: "invalid parent handle"}
		}
		if !s.nodeIDs[op.Child] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "invalid child handle"}
		}
		if op.Parent == op.Child {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "cannot insert node into itself"}
		}
		if op.Anchor != 0 {
			if !s.nodeIDs[op.Anchor] {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Anchor, Reason: "invalid anchor handle"}
			}
			if s.parentOf[op.Anchor] != op.Parent {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Anchor, Reason: "anchor is not a child of parent"}
			}
			if op.Anchor == op.Child {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Anchor, Reason: "cannot insert child before itself"}
			}
		}
		if cur, ok := s.parentOf[op.Child]; ok && cur != op.Parent {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "child already has a parent"}
		}
		// Reject cycles: walking up from parent must not reach child.
		for p := op.Parent; p != 0; {
			if p == op.Child {
				return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "insertChild would create a cycle"}
			}
			p = s.parentOf[p]
		}
		if oldParent, ok := s.parentOf[op.Child]; ok {
			if m := s.children[oldParent]; m != nil {
				delete(m, op.Child)
			}
		}
		s.parentOf[op.Child] = op.Parent
		if s.children[op.Parent] == nil {
			s.children[op.Parent] = make(map[uint32]bool)
		}
		s.children[op.Parent][op.Child] = true
	case protocol.OpRemoveChild:
		if !s.nodeIDs[op.Parent] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Parent, Reason: "invalid parent handle"}
		}
		if !s.nodeIDs[op.Child] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "invalid child handle"}
		}
		if s.parentOf[op.Child] != op.Parent || !s.children[op.Parent][op.Child] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.Child, Reason: "child is not a child of parent"}
		}
		removed := s.collectSubtree(op.Child)
		for id := range removed {
			delete(s.nodeIDs, id)
			delete(s.parentOf, id)
			delete(s.children, id)
		}
		if m := s.children[op.Parent]; m != nil {
			delete(m, op.Child)
		}
		for cbID, ref := range s.callbacks {
			if removed[ref.node] {
				delete(s.callbacks, cbID)
			}
		}
	case protocol.OpAddEvent:
		if !s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "invalid node handle"}
		}
		if op.Event == "" {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "empty event name"}
		}
		if op.CbID == 0 {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "callback ID 0 is reserved"}
		}
		if _, exists := s.callbacks[op.CbID]; exists {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "duplicate callback ID"}
		}
		s.callbacks[op.CbID] = callbackRef{node: op.ID, event: op.Event}
	case protocol.OpRemoveEvent:
		if !s.nodeIDs[op.ID] {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "invalid node handle"}
		}
		ref, ok := s.callbacks[op.CbID]
		if !ok {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "unknown callback ID"}
		}
		if ref.node != op.ID || ref.event != op.Event {
			return &protocol.BridgeError{Op: op.Op, Handle: op.ID, Reason: "callback does not match node/event"}
		}
		delete(s.callbacks, op.CbID)
	}
	return nil
}

func (s *Session) collectSubtree(root uint32) map[uint32]bool {
	out := map[uint32]bool{}
	var walk func(id uint32)
	walk = func(id uint32) {
		if out[id] {
			return
		}
		out[id] = true
		for child := range s.children[id] {
			walk(child)
		}
	}
	walk(root)
	return out
}

func validateValueDepth(v any, depth int) error {
	if depth > protocol.MaxValueDepth {
		return fmt.Errorf("value nesting exceeds %d levels", protocol.MaxValueDepth)
	}
	switch x := v.(type) {
	case nil, bool, string, float64, float32, int, int64, uint32, json.Number:
		return nil
	case []any:
		for _, item := range x {
			if err := validateValueDepth(item, depth+1); err != nil {
				return err
			}
		}
		return nil
	case map[string]any:
		for _, item := range x {
			if err := validateValueDepth(item, depth+1); err != nil {
				return err
			}
		}
		return nil
	default:
		return fmt.Errorf("unsupported value type %T", v)
	}
}

// Bridge host functions (called on the JS event-loop goroutine).

func (s *Session) hostRegisterStyles(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	raw, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	styles, err := protocol.DecodeStyles([]byte(raw))
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpRegisterStyles, Styles: styles}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostCreateNode(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	typ, err := argString(args, 0)
	if err != nil {
		return nil, err
	}
	propsJSON, _ := argString(args, 1)
	props, err := protocol.DecodeProps([]byte(propsJSON))
	if err != nil {
		return nil, err
	}
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	id := s.nextID + 1
	if id == 0 || len(s.nodeIDs) >= protocol.MaxNodesPerSession {
		return nil, &protocol.BridgeError{Op: protocol.OpCreateNode, Reason: "node handle limit exceeded"}
	}
	op := protocol.Op{Op: protocol.OpCreateNode, ID: id, Type: typ, Props: props}
	if err := s.validateAndTrack(op); err != nil {
		return nil, err
	}
	s.nextID = id
	s.pending = append(s.pending, op)
	return int64(id), nil
}

func (s *Session) hostCreateText(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	text, _ := argString(args, 0)
	s.handleMu.Lock()
	defer s.handleMu.Unlock()
	if s.closed.Load() {
		s.dropped.Add(1)
		return int64(0), nil
	}
	id := s.nextID + 1
	if id == 0 || len(s.nodeIDs) >= protocol.MaxNodesPerSession {
		return nil, &protocol.BridgeError{Op: protocol.OpCreateText, Reason: "node handle limit exceeded"}
	}
	op := protocol.Op{Op: protocol.OpCreateText, ID: id, Text: text}
	if err := s.validateAndTrack(op); err != nil {
		return nil, err
	}
	s.nextID = id
	s.pending = append(s.pending, op)
	return int64(id), nil
}

func (s *Session) hostSetProp(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	key, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	raw, err := argString(args, 2)
	if err != nil {
		return nil, err
	}
	var value any
	if raw != "" {
		if err := json.Unmarshal([]byte(raw), &value); err != nil {
			return nil, &protocol.BridgeError{Op: protocol.OpSetProp, Handle: id, Reason: "invalid value JSON", Err: err}
		}
	}
	rev, err := argUint32(args, 3)
	if err != nil && len(args) > 3 && args[3] != nil {
		return nil, err
	}
	if len(args) <= 3 || args[3] == nil {
		rev = 0
	}
	op := protocol.Op{Op: protocol.OpSetProp, ID: id, Key: key, Value: value, Rev: uint64(rev)}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostInsertChild(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	parent, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	child, err := argUint32(args, 1)
	if err != nil {
		return nil, err
	}
	anchor, err := argUint32(args, 2)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpInsertChild, Parent: parent, Child: child, Anchor: anchor}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostRemoveChild(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	parent, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	child, err := argUint32(args, 1)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpRemoveChild, Parent: parent, Child: child}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostAddEvent(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	event, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	cbID, err := argUint32(args, 2)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpAddEvent, ID: id, Event: event, CbID: cbID}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostRemoveEvent(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	id, err := argUint32(args, 0)
	if err != nil {
		return nil, err
	}
	event, err := argString(args, 1)
	if err != nil {
		return nil, err
	}
	cbID, err := argUint32(args, 2)
	if err != nil {
		return nil, err
	}
	op := protocol.Op{Op: protocol.OpRemoveEvent, ID: id, Event: event, CbID: cbID}
	s.handleMu.Lock()
	err = s.validateAndTrack(op)
	if err == nil {
		s.pending = append(s.pending, op)
	}
	s.handleMu.Unlock()
	return nil, err
}

func (s *Session) hostBatchCommit(args []any) (any, error) {
	if s.closed.Load() {
		s.dropped.Add(1)
		return nil, nil
	}
	raw, _ := argString(args, 0)
	if raw != "" {
		ops, err := protocol.DecodeOps([]byte(raw))
		if err != nil {
			return nil, err
		}
		s.handleMu.Lock()
		for _, op := range ops {
			if err := s.validateAndTrack(op); err != nil {
				s.handleMu.Unlock()
				return nil, err
			}
			s.pending = append(s.pending, op)
		}
		s.handleMu.Unlock()
	}

	s.handleMu.Lock()
	if s.closed.Load() {
		s.pending = nil
		s.handleMu.Unlock()
		s.dropped.Add(1)
		return nil, nil
	}
	batch := s.pending
	s.pending = nil
	s.handleMu.Unlock()
	if len(batch) == 0 {
		return nil, nil
	}
	if len(batch) > protocol.MaxOpsPerBatch {
		// Split oversized batches into protocol-sized chunks applied in order.
		for start := 0; start < len(batch); start += protocol.MaxOpsPerBatch {
			end := start + protocol.MaxOpsPerBatch
			if end > len(batch) {
				end = len(batch)
			}
			chunk := batch[start:end]
			s.postBatch(chunk)
		}
		return nil, nil
	}
	s.postBatch(batch)
	return nil, nil
}

func (s *Session) postBatch(batch []protocol.Op) {
	if s.dispatch == nil {
		s.dropped.Add(uint64(len(batch)))
		return
	}
	s.batches.Add(1)
	s.dispatch.Post(func() {
		s.applyBatchOnUI(batch)
	})
}

func (s *Session) applyBatchOnUI(batch []protocol.Op) {
	if s.closed.Load() {
		s.dropped.Add(uint64(len(batch)))
		return
	}
	one := make([]protocol.Op, 1)
	for i, op := range batch {
		if s.closed.Load() {
			s.dropped.Add(uint64(len(batch) - i))
			return
		}
		var err error
		if s.applier != nil {
			one[0] = op
			err = s.applier.ApplyBatch(one)
		}
		if err != nil {
			if !isStructured(err) {
				err = &protocol.RenderError{Message: err.Error(), Err: err}
			}
			s.reportError(err)
			s.dropped.Add(uint64(len(batch) - i))
			return
		}
		s.applied.Add(1)
		s.updateUIMirror(op)
	}
}

func (s *Session) updateUIMirror(op protocol.Op) {
	switch op.Op {
	case protocol.OpInsertChild, protocol.OpRemoveChild, protocol.OpAddEvent, protocol.OpRemoveEvent:
	default:
		// Other ops do not change the UI-thread event/child mirror.
		return
	}
	s.uiMu.Lock()
	defer s.uiMu.Unlock()
	switch op.Op {
	case protocol.OpInsertChild:
		if s.uiChildren[op.Parent] == nil {
			s.uiChildren[op.Parent] = make(map[uint32]bool)
		}
		s.uiChildren[op.Parent][op.Child] = true
	case protocol.OpRemoveChild:
		removed := map[uint32]bool{}
		var walk func(id uint32)
		walk = func(id uint32) {
			if removed[id] {
				return
			}
			removed[id] = true
			for ch := range s.uiChildren[id] {
				walk(ch)
			}
		}
		walk(op.Child)
		delete(s.uiChildren[op.Parent], op.Child)
		for id := range removed {
			delete(s.uiChildren, id)
			delete(s.uiEvents, id)
		}
	case protocol.OpAddEvent:
		if s.uiEvents[op.ID] == nil {
			s.uiEvents[op.ID] = make(map[string]uint32)
		}
		s.uiEvents[op.ID][op.Event] = op.CbID
	case protocol.OpRemoveEvent:
		if m := s.uiEvents[op.ID]; m != nil && m[op.Event] == op.CbID {
			delete(m, op.Event)
		}
	}
}

// ExportDevState invokes the module's optional explicit development state
// export hook (__mygo_export_dev_state). ok is false when the module does not
// declare the hook (older artifacts or modules without defineDevState). The
// call runs on the Session event loop and honors ctx/ExecTimeout.
func (s *Session) ExportDevState(ctx context.Context) (value any, ok bool, err error) {
	if s.closed.Load() {
		return nil, false, protocol.ErrClosed
	}
	script := s.script
	if script == nil || !script.HasExport("__mygo_export_dev_state") {
		return nil, false, nil
	}
	value, err = script.Call(ctx, "__mygo_export_dev_state")
	if err != nil {
		return nil, true, err
	}
	return value, true, nil
}

// RestoreDevState invokes the module's optional explicit development state
// restore hook (__mygo_restore_dev_state). ok is false when the module does
// not declare the hook. Calling it before Mount makes the snapshot pending in
// the module so defineDevState() restores it during component setup; calling
// it on an active Session applies the restore immediately.
func (s *Session) RestoreDevState(ctx context.Context, state any) (ok bool, err error) {
	if s.closed.Load() {
		return false, protocol.ErrClosed
	}
	script := s.script
	if script == nil || !script.HasExport("__mygo_restore_dev_state") {
		return false, nil
	}
	if _, err := script.Call(ctx, "__mygo_restore_dev_state", state); err != nil {
		return true, err
	}
	return true, nil
}

// DispatchEvent is called from the native UI thread when a node event fires.
// It looks up the registered callbackId and asynchronously posts the event to
// the JS event loop; it never blocks the UI thread. It returns false if the
// session is closed or no handler is registered.
func (s *Session) DispatchEvent(nodeID uint32, event string, payload any) bool {
	if s.closed.Load() {
		s.dropped.Add(1)
		return false
	}
	s.uiMu.Lock()
	var cbID uint32
	if m := s.uiEvents[nodeID]; m != nil {
		cbID = m[event]
	}
	s.uiMu.Unlock()
	if cbID == 0 {
		return false
	}
	if payload == nil {
		payload = map[string]any{"type": event, "target": nodeID}
	}
	data, err := json.Marshal(payload)
	if err != nil {
		s.reportError(&protocol.BridgeError{Op: "dispatchEvent", Handle: nodeID, Reason: "cannot marshal payload", Err: err})
		return false
	}
	script := s.script
	if script == nil {
		return false
	}
	ok := script.PostCall("__mygo_dispatch", []any{int64(cbID), string(data)}, s.reportError)
	if !ok {
		s.dropped.Add(1)
		return false
	}
	return true
}

// Close invalidates all handles immediately, terminates the JS event loop and
// asynchronously posts UI cleanup (Applier.Cleanup) to the UI thread. It is
// idempotent. Calling Close from a JS callback (on the event-loop goroutine)
// is rejected with a *protocol.BridgeError instead of deadlocking.
func (s *Session) Close() error {
	if s.script != nil && s.script.InLoop() {
		return &protocol.BridgeError{Op: "close", Reason: "Close must not be called from a JS callback"}
	}
	if !s.closed.CompareAndSwap(false, true) {
		// Still report a re-entrant call if any.
		if s.script != nil && s.script.InLoop() {
			return &protocol.BridgeError{Op: "close", Reason: "Close must not be called from a JS callback"}
		}
		return nil
	}
	// Invalidate logical handles immediately, before stopping JS/UI.
	s.handleMu.Lock()
	s.nodeIDs = make(map[uint32]bool)
	s.styleIDs = make(map[uint32]bool)
	s.callbacks = make(map[uint32]callbackRef)
	s.parentOf = make(map[uint32]uint32)
	s.children = make(map[uint32]map[uint32]bool)
	s.pending = nil
	s.handleMu.Unlock()

	var closeErr error
	if s.script != nil {
		closeErr = s.script.Close()
	}
	doneCh := s.doneCh
	if s.dispatch != nil {
		s.dispatch.Post(func() {
			if s.applier != nil {
				func() {
					defer func() { _ = recover() }()
					s.applier.Cleanup()
				}()
			}
			s.uiMu.Lock()
			s.uiEvents = make(map[uint32]map[string]uint32)
			s.uiChildren = make(map[uint32]map[uint32]bool)
			s.uiMu.Unlock()
			s.closeOnce.Do(func() { close(doneCh) })
		})
	} else {
		s.uiMu.Lock()
		s.uiEvents = make(map[uint32]map[string]uint32)
		s.uiChildren = make(map[uint32]map[uint32]bool)
		s.uiMu.Unlock()
		s.closeOnce.Do(func() { close(doneCh) })
	}
	return closeErr
}

// Done returns a channel closed once the UI-thread cleanup posted by Close
// has run. It is only closed after Close is called and the UI dispatcher
// drains its queue (Tester.Frame in headless tests).
func (s *Session) Done() <-chan struct{} { return s.doneCh }

// Wait waits for UI cleanup completion or ctx cancellation.
func (s *Session) Wait(ctx context.Context) error {
	select {
	case <-s.doneCh:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Helpers for bridge argument conversion.

func argString(args []any, i int) (string, error) {
	if i >= len(args) || args[i] == nil {
		return "", &protocol.BridgeError{Reason: "missing string argument"}
	}
	s, ok := args[i].(string)
	if !ok {
		return "", &protocol.BridgeError{Reason: fmt.Sprintf("argument %d: expected string, got %T", i, args[i])}
	}
	return s, nil
}

func toUint32(v any) (uint32, error) {
	switch x := v.(type) {
	case uint32:
		return x, nil
	case int64:
		if x < 0 || x > 0xffffffff {
			return 0, fmt.Errorf("handle %d out of range", x)
		}
		return uint32(x), nil
	case float64:
		if x < 0 || x > 0xffffffff || x != float64(uint32(x)) {
			return 0, fmt.Errorf("handle %v out of range", x)
		}
		return uint32(x), nil
	case int:
		if x < 0 {
			return 0, fmt.Errorf("handle %d out of range", x)
		}
		return uint32(x), nil
	default:
		return 0, fmt.Errorf("expected integer handle, got %T", v)
	}
}

func argUint32(args []any, i int) (uint32, error) {
	if i >= len(args) {
		return 0, &protocol.BridgeError{Reason: "missing integer argument"}
	}
	v, err := toUint32(args[i])
	if err != nil {
		return 0, &protocol.BridgeError{Reason: fmt.Sprintf("argument %d: %v", i, err), Err: err}
	}
	return v, nil
}
