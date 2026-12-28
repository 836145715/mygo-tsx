package mygo

import (
	"fmt"
	"sort"
	"sync"
	"sync/atomic"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
	"mygotsx/registry"
)

// Element is an alias of MyGo's ui.Element so the root package can expose
// Instance.Render without importing MyGo directly (only adapter/mygo depends
// on MyGo).
type Element = ui.Element

// Content is an alias of MyGo's ui.Content.
type Content = ui.Content

// View wraps a builder as window content (ui.View).
func View(fn func()) *Content { return ui.View(fn) }

// Options configures a MyGo adapter instance.
type Options struct {
	DevMode bool
	Widgets map[string]registry.WidgetFactory
}

// NodeRecord is the UI-thread descriptor for one NodeID. All fields are
// MyGo property Signals / lists bound by the recursive buildNode renderer.
type NodeRecord struct {
	ID          uint32
	Type        string
	text        *ui.Signal[string]
	placeholder *ui.Signal[string]
	label       *ui.Signal[string]
	disabled    *ui.Signal[bool]
	hidden      *ui.Signal[bool]
	styleID     *ui.Signal[uint32]
	value       *ui.Signal[string]
	children    *ui.Signal[[]uint32]
	events      map[string]uint32
	props       map[string]any
	disposers   []func()
}

func equalIDs(a, b []uint32) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func newRecord(id uint32, typ string) *NodeRecord {
	return &NodeRecord{
		ID:          id,
		Type:        typ,
		text:        ui.NewSignal(""),
		placeholder: ui.NewSignal(""),
		label:       ui.NewSignal(""),
		disabled:    ui.NewSignal(false),
		hidden:      ui.NewSignal(false),
		styleID:     ui.NewSignal[uint32](0),
		value:       ui.NewSignal(""),
		children:    ui.NewSignalFunc([]uint32(nil), equalIDs),
		events:      make(map[string]uint32),
		props:       make(map[string]any),
	}
}

// Adapter implements reconciler.Applier and reconciler.Dispatcher on the UI
// side. It is owned by the UI thread except for rootID/queue binding which
// are synchronized.
type Adapter struct {
	opts Options

	rootID atomic.Uint32
	// UI-thread state.
	nodes      map[uint32]*NodeRecord
	styles     map[uint32]s.Attr
	styleCache map[string]s.Attr

	rootReady *ui.Signal[bool]
	errorText *ui.Signal[string]

	// Dispatcher binding (safe from any goroutine until context is bound).
	dispMu sync.Mutex
	ctx    *ui.Context
	queue  []func()

	onEvent  func(nodeID uint32, event string, payload map[string]any)
	onReload func()

	cleanupCount atomic.Uint64
	buildCount   atomic.Uint64
}

// NewAdapter creates an empty adapter. Render(ui) must be called in a MyGo
// view context before UI batches can be applied; batches posted earlier are
// queued and flushed by BindContext.
func NewAdapter(opts Options) *Adapter {
	return &Adapter{
		opts:       opts,
		nodes:      make(map[uint32]*NodeRecord),
		styles:     make(map[uint32]s.Attr),
		styleCache: make(map[string]s.Attr),
		rootReady:  ui.NewSignal(false),
		errorText:  ui.NewSignal(""),
	}
}

// SetRoot records the root NodeID returned by __mygo_mount. It must be called
// before Render builds the view in practice.
func (a *Adapter) SetRoot(id uint32) { a.rootID.Store(id) }

// SetOnEvent wires native UI events to Session.DispatchEvent.
func (a *Adapter) SetOnEvent(fn func(nodeID uint32, event string, payload map[string]any)) {
	a.onEvent = fn
}

// SetOnReload wires the error card's reload button (optional in Phase 1).
func (a *Adapter) SetOnReload(fn func()) { a.onReload = fn }

// CleanupCount returns how many node OnCleanup callbacks ran.
func (a *Adapter) CleanupCount() uint64 { return a.cleanupCount.Load() }

// BuildCount returns how many times buildNode executed.
func (a *Adapter) BuildCount() uint64 { return a.buildCount.Load() }

// Post implements reconciler.Dispatcher. Before Render binds a MyGo Context
// the function is queued; afterwards it is posted via Context.Post (always
// asynchronous, never run inline).
func (a *Adapter) Post(fn func()) {
	if fn == nil {
		return
	}
	a.dispMu.Lock()
	defer a.dispMu.Unlock()
	if a.ctx == nil {
		a.queue = append(a.queue, fn)
		return
	}
	a.ctx.Post(fn)
}

// bindContext captures the current MyGo Context and flushes queued posts in
// FIFO order (each via Context.Post, so Tester.Frame drains them).
func (a *Adapter) bindContext(ctx *ui.Context) {
	a.dispMu.Lock()
	defer a.dispMu.Unlock()
	a.ctx = ctx
	if len(a.queue) > 0 {
		q := a.queue
		a.queue = nil
		for _, fn := range q {
			ctx.Post(fn)
		}
	}
}

// ShowError displays the native error degradation card. It is safe to call
// from any goroutine (the write is posted to the UI thread).
func (a *Adapter) ShowError(err error) {
	if err == nil {
		return
	}
	msg := err.Error()
	a.Post(func() { a.errorText.Set(msg) })
}

// Render builds the adapter's root UI in the current MyGo view context and
// returns the wrapper element. The first call captures ui.Current() as the
// dispatcher UI context.
func (a *Adapter) Render() Element {
	ctx := ui.Current()
	a.bindContext(ctx)
	rootID := a.rootID.Load()
	return ui.Box().Children(func() {
		ui.Show(func() bool { return a.errorText.Get() != "" }, func() {
			a.buildErrorCard()
		})
		ui.Show(func() bool { return a.rootReady.Get() && a.errorText.Get() == "" }, func() {
			rec := a.nodes[rootID]
			if rec != nil {
				a.buildNode(rec)
			}
		})
	})
}

// ApplyBatch implements reconciler.Applier.
func (a *Adapter) ApplyBatch(ops []protocol.Op) error {
	for _, op := range ops {
		if err := a.ApplyOp(op); err != nil {
			return err
		}
	}
	return nil
}

func (a *Adapter) registerStylesOp(op protocol.Op) error {
	for id, spec := range op.Styles {
		if _, exists := a.styles[id]; exists {
			return &protocol.RenderError{Prop: "style", NodeID: id, Message: "style ID already registered"}
		}
		key := styleCacheKey(spec)
		attr, ok := a.styleCache[key]
		if !ok {
			compiled, err := compileStyleSpec(spec)
			if err != nil {
				if re, ok := err.(*protocol.RenderError); ok {
					re.NodeID = id
					return re
				}
				return err
			}
			attr = compiled
			a.styleCache[key] = attr
		}
		a.styles[id] = attr
	}
	return nil
}

// ApplyOp applies one validated operation on the UI thread.
func (a *Adapter) ApplyOp(op protocol.Op) error {
	switch op.Op {
	case protocol.OpRegisterStyles:
		if len(op.Styles) == 0 {
			return &protocol.BridgeError{Op: op.Op, Reason: "empty styles"}
		}
		return a.registerStylesOp(op)
	case protocol.OpCreateNode:
		if _, exists := a.nodes[op.ID]; exists {
			return &protocol.RenderError{NodeID: op.ID, Message: "duplicate node record"}
		}
		typ := op.Type
		if !a.isBuiltin(typ) && a.opts.Widgets[typ] == nil {
			if a.opts.DevMode {
				return &protocol.RenderError{NodeType: typ, NodeID: op.ID, Message: "unknown component type"}
			}
			rec := newRecord(op.ID, "ErrorCard")
			rec.text.Set(fmt.Sprintf("未知组件: %s", typ))
			rec.label.Set("mygo-tsx-error-card")
			a.nodes[op.ID] = rec
			if op.ID == a.rootID.Load() {
				a.rootReady.Set(true)
			}
			return nil
		}
		rec := newRecord(op.ID, typ)
		a.nodes[op.ID] = rec
		keys := make([]string, 0, len(op.Props))
		for k := range op.Props {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			if err := a.applyProp(rec, k, op.Props[k]); err != nil {
				return err
			}
		}
		if op.ID == a.rootID.Load() {
			a.rootReady.Set(true)
		}
		return nil
	case protocol.OpCreateText:
		if _, exists := a.nodes[op.ID]; exists {
			return &protocol.RenderError{NodeID: op.ID, Message: "duplicate node record"}
		}
		rec := newRecord(op.ID, "Text")
		rec.text.Set(op.Text)
		a.nodes[op.ID] = rec
		if op.ID == a.rootID.Load() {
			a.rootReady.Set(true)
		}
		return nil
	case protocol.OpSetProp:
		rec := a.nodes[op.ID]
		if rec == nil {
			return &protocol.RenderError{NodeID: op.ID, Prop: op.Key, Message: "unknown node handle"}
		}
		return a.applyProp(rec, op.Key, op.Value)
	case protocol.OpInsertChild:
		parent := a.nodes[op.Parent]
		child := a.nodes[op.Child]
		if parent == nil {
			return &protocol.RenderError{NodeID: op.Parent, Message: "unknown parent handle"}
		}
		if child == nil {
			return &protocol.RenderError{NodeID: op.Child, Message: "unknown child handle"}
		}
		cur := append([]uint32(nil), parent.children.Peek()...)
		// Remove existing occurrence first (move semantics).
		filtered := cur[:0]
		for _, id := range cur {
			if id != op.Child {
				filtered = append(filtered, id)
			}
		}
		next := make([]uint32, 0, len(filtered)+1)
		if op.Anchor == 0 {
			next = append(next, filtered...)
			next = append(next, op.Child)
		} else {
			found := false
			for _, id := range filtered {
				if id == op.Anchor {
					next = append(next, op.Child)
					next = append(next, id)
					found = true
					continue
				}
				next = append(next, id)
			}
			if !found {
				if a.opts.DevMode {
					return &protocol.RenderError{NodeID: op.Anchor, Message: "anchor is not a child of parent"}
				}
				next = append(next, op.Child)
			}
		}
		parent.children.Set(next)
		return nil
	case protocol.OpRemoveChild:
		parent := a.nodes[op.Parent]
		child := a.nodes[op.Child]
		if parent == nil {
			return &protocol.RenderError{NodeID: op.Parent, Message: "unknown parent handle"}
		}
		if child == nil {
			return &protocol.RenderError{NodeID: op.Child, Message: "unknown child handle"}
		}
		cur := append([]uint32(nil), parent.children.Peek()...)
		next := cur[:0]
		found := false
		for _, id := range cur {
			if id == op.Child {
				found = true
				continue
			}
			next = append(next, id)
		}
		if !found {
			if a.opts.DevMode {
				return &protocol.RenderError{NodeID: op.Child, Message: "child is not a child of parent"}
			}
			return nil
		}
		parent.children.Set(append([]uint32(nil), next...))
		// Recursively remove records from the adapter table; MyGo rows leave
		// in the next frame and run OnCleanup.
		var removeRec func(id uint32)
		removeRec = func(id uint32) {
			rec := a.nodes[id]
			if rec == nil {
				return
			}
			for _, ch := range append([]uint32(nil), rec.children.Peek()...) {
				removeRec(ch)
			}
			delete(a.nodes, id)
		}
		removeRec(op.Child)
		return nil
	case protocol.OpAddEvent:
		rec := a.nodes[op.ID]
		if rec == nil {
			return &protocol.RenderError{NodeID: op.ID, Message: "unknown node handle"}
		}
		rec.events[op.Event] = op.CbID
		return nil
	case protocol.OpRemoveEvent:
		rec := a.nodes[op.ID]
		if rec == nil {
			return &protocol.RenderError{NodeID: op.ID, Message: "unknown node handle"}
		}
		if cur, ok := rec.events[op.Event]; ok && cur == op.CbID {
			delete(rec.events, op.Event)
		}
		return nil
	default:
		return &protocol.BridgeError{Op: op.Op, Reason: "unknown op"}
	}
}

func (a *Adapter) isBuiltin(typ string) bool {
	switch typ {
	case "Box", "Column", "Row", "ScrollView", "Text", "Button", "Input", "ErrorCard":
		return true
	}
	return false
}

func toHandle(v any) (uint32, error) {
	switch x := v.(type) {
	case float64:
		if x < 0 || x > 0xffffffff || x != float64(uint32(x)) {
			return 0, fmt.Errorf("invalid style ID %v", x)
		}
		return uint32(x), nil
	case float32:
		if x != float32(uint32(x)) {
			return 0, fmt.Errorf("invalid style ID %v", x)
		}
		return uint32(x), nil
	case int:
		if x < 0 {
			return 0, fmt.Errorf("invalid style ID %d", x)
		}
		return uint32(x), nil
	case int64:
		if x < 0 || x > 0xffffffff {
			return 0, fmt.Errorf("invalid style ID %d", x)
		}
		return uint32(x), nil
	case uint32:
		return x, nil
	default:
		return 0, fmt.Errorf("invalid style ID type %T", v)
	}
}

func (a *Adapter) applyProp(rec *NodeRecord, key string, value any) error {
	if a.opts.Widgets[rec.Type] != nil {
		rec.props[key] = value
	}
	if rec.Type == "Input" && key == "text" {
		key = "value"
	}
	switch key {
	case "text":
		str, err := asString(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		rec.text.Set(str)
		return nil
	case "label":
		str, err := asString(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		rec.label.Set(str)
		return nil
	case "placeholder":
		str, err := asString(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		rec.placeholder.Set(str)
		return nil
	case "disabled":
		b, err := asBool(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		rec.disabled.Set(b)
		return nil
	case "hidden":
		b, err := asBool(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		rec.hidden.Set(b)
		return nil
	case "value":
		if rec.Type != "Input" {
			if a.opts.Widgets[rec.Type] != nil {
				rec.props[key] = value
				return nil
			}
			if a.opts.DevMode {
				return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: "value prop is only supported on Input"}
			}
			return nil
		}
		str, err := asString(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		rec.value.Set(str)
		return nil
	case "style":
		id, err := toHandle(value)
		if err != nil {
			return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: err.Error()}
		}
		if id != 0 {
			if _, ok := a.styles[id]; !ok {
				return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: fmt.Sprintf("style ID %d is not registered", id)}
			}
		}
		rec.styleID.Set(id)
		return nil
	}
	if a.opts.Widgets[rec.Type] != nil || rec.Type == "ErrorCard" {
		rec.props[key] = value
		return nil
	}
	if a.opts.DevMode {
		return &protocol.RenderError{NodeType: rec.Type, NodeID: rec.ID, Prop: key, Message: "unknown prop"}
	}
	return nil
}

// Cleanup implements reconciler.Applier: it runs on the UI thread and tears
// down the rendered root (triggering ui.OnCleanup on nodes) and clears all
// UI-side tables.
func (a *Adapter) Cleanup() {
	a.rootReady.Set(false)
	a.errorText.Set("")
	a.nodes = make(map[uint32]*NodeRecord)
	a.styles = make(map[uint32]s.Attr)
	a.styleCache = make(map[string]s.Attr)
}

func (a *Adapter) dispatchEvent(rec *NodeRecord, event string, payload map[string]any) {
	if rec == nil {
		return
	}
	if _, ok := rec.events[event]; !ok {
		return
	}
	if a.onEvent != nil {
		a.onEvent(rec.ID, event, payload)
	}
}

func safeCall(fn func()) {
	defer func() { _ = recover() }()
	fn()
}
