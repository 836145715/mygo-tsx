package mygo

import (
	"context"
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
	// Streams resolves Engine-owned data-plane streams for custom widgets.
	Streams *registry.Registry
	// TrustedShaders allows ShaderBox shader=<Kage source> in addition to the
	// built-in whitelisted presets. It is off by default: arbitrary Kage
	// source is only for explicitly trusted hosts/authors (see docs).
	TrustedShaders bool
	// EnableHostActions enables the generic host action bridge (clipboard,
	// openURL, file picker/drop, window state/zoom) on this adapter. Off by
	// default to keep the default sandbox free of host capabilities.
	EnableHostActions bool
	// PickFiles overrides the native file picker used by host.pickFiles.
	// Tests and custom hosts inject it so no OS dialog opens.
	PickFiles func(ctx context.Context, opts protocol.HostFilePickOptions) ([]string, error)
}

// ReloadInfo is the reload history shown by the native error overlay when the
// adapter is in DevMode or Release mode. The engine copies its ReloadStatus
// into this shape so adapter does not import the root package.
type ReloadInfo struct {
	Generation            uint64
	Attempts              uint64
	Successes             uint64
	Failures              uint64
	Rollbacks             uint64
	LastSuccessAttempt    uint64
	LastSuccessGeneration uint64
	LastFailureAttempt    uint64
	LastFailureStage      string
}

// Adapter implements reconciler.Applier and reconciler.Dispatcher on the UI
// side. It is owned by the UI thread except for rootID/queue/gen binding which
// are synchronized.
type Adapter struct {
	opts Options

	rootID atomic.Uint32
	gen    atomic.Uint64
	// sessionToken identifies the current Session for diagnostics/tests.
	sessionMu    sync.Mutex
	sessionToken any

	// UI-thread state.
	nodes                  map[uint32]*NodeRecord
	rawStyles              map[uint32]map[string]any
	styles                 map[uint32]s.Attr
	stylePresets           map[uint32]s.Attr
	styleCache             map[string]s.Attr
	styleCachePreset       map[string]s.Attr
	styleFlags             map[uint32]styleFlags
	styleCacheFlag         map[string]styleFlags
	styleLoops             map[uint32]*keyframeSpec
	styleCacheLoops        map[string]*keyframeSpec
	styleColorEffects      map[uint32]*colorEffectSpec
	styleCacheColorEffects map[string]*colorEffectSpec
	// pendingRelations defers LabelledBy/DescribedBy/ActiveDescendant
	// associations whose target node has not been built yet; keyed by target
	// node ID.
	pendingRelations map[uint32][]pendingRelation
	// auxStyleSeq allocates IDs for dynamic non-style props (anchorStyle,
	// backdropStyle) that core sends as raw style specs rather than interned
	// style handles.
	auxStyleSeq uint32

	rootReady      *ui.Signal[bool]
	errorText      *ui.Signal[string]
	errorDetail    *ui.Signal[string]
	epoch          *ui.Signal[uint64]
	windowThemeSeq uint64

	// overlayMu protects the last error and reload metadata read when the
	// error overlay is refreshed from any goroutine.
	overlayMu  sync.Mutex
	lastError  error
	reloadInfo ReloadInfo

	// Dispatcher binding (safe from any goroutine until context is bound).
	dispMu sync.Mutex
	ctx    *ui.Context
	queue  []func()

	sizeMu      sync.Mutex
	winW        float32
	winH        float32
	winReady    bool
	windowBound bool

	onWindowSize func(w, h float32)

	onEvent          func(nodeID uint32, event string, payload map[string]any)
	onEventFrameSync func(nodeID uint32, event string, payload map[string]any)
	onEventResult    func(nodeID uint32, event string, payload map[string]any) any
	onAfterFrame     func()
	onReload         func()

	cleanupCount atomic.Uint64
	buildCount   atomic.Uint64
	reloadCount  atomic.Uint64
	canvasLive   atomic.Int64
	canvasDraws  atomic.Uint64
	shaderLive   atomic.Int64
	drawCompiles atomic.Uint64
	drawPaints   atomic.Uint64

	// Bounds cache for NodeHandle.bounds() measurement queries, snapshotted on
	// the UI thread in an AfterFrame hook for watched node IDs only.
	boundsMu    sync.Mutex
	bounds      map[uint32]adapterBounds
	boundsWatch map[uint32]bool
	boundsHook  bool
	// afterFrameHook guards the permanent ui.AfterFrame hook for one-shot
	// afterNextFrame callbacks.
	afterFrameHook bool

	// Scroll metrics cache for NodeHandle.getScrollMetrics(): written by the
	// ScrollView Watch on the UI thread, read from the JS goroutine.
	scrollMu      sync.Mutex
	scrollMetrics map[uint32]adapterScrollMetrics

	// Input selection cache for NodeHandle.getSelection(): snapshotted on
	// the UI thread in AfterFrame for watched input nodes only.
	inputMu       sync.Mutex
	inputSel      map[uint32]adapterInputSelection
	inputSelWatch map[uint32]bool

	// Generic host action state (see host_actions.go).
	hostBound      bool // UI thread only
	hostMu         sync.Mutex
	hostState      protocol.HostWindowState
	hostStateReady bool
	onWindowState  func(protocol.HostWindowState)
	fileDropMu     sync.Mutex
	fileDropNext   uint64
	fileDropSubs   map[uint64]func([]string)

	// Native-clocked animated numeric value bindings (see animated_value.go).
	// The map and FrameLoop are UI-thread owned; frameInline* bridges synchronous
	// JS callback ops into the current frame's reactive batch.
	animatedValues            map[uint32]*animatedNumberBinding
	animatedValuesLoop        *ui.FrameLoop
	onAnimatedNumberFrameSync func(callbackID uint32, payload map[string]any) bool
	framePostMu               sync.Mutex
	framePostInline           bool
	framePostQueue            []func()
}

type adapterBounds struct {
	X, Y, W, H float64
	Valid      bool
}

type pendingRelation struct {
	sourceID uint32
	kind     string // "labelledBy", "describedBy" or "activeDescendant"
}

// NewAdapter creates an empty adapter. Render(ui) must be called in a MyGo
// view context before UI batches can be applied; batches posted earlier are
// queued and flushed by BindContext.
func NewAdapter(opts Options) *Adapter {
	return &Adapter{
		opts:                   opts,
		nodes:                  make(map[uint32]*NodeRecord),
		rawStyles:              make(map[uint32]map[string]any),
		styles:                 make(map[uint32]s.Attr),
		stylePresets:           make(map[uint32]s.Attr),
		styleCache:             make(map[string]s.Attr),
		styleCachePreset:       make(map[string]s.Attr),
		styleFlags:             make(map[uint32]styleFlags),
		styleCacheFlag:         make(map[string]styleFlags),
		styleLoops:             make(map[uint32]*keyframeSpec),
		styleCacheLoops:        make(map[string]*keyframeSpec),
		styleColorEffects:      make(map[uint32]*colorEffectSpec),
		styleCacheColorEffects: make(map[string]*colorEffectSpec),
		pendingRelations:       make(map[uint32][]pendingRelation),
		bounds:                 make(map[uint32]adapterBounds),
		animatedValues:         make(map[uint32]*animatedNumberBinding),
		boundsWatch:            make(map[uint32]bool),
		scrollMetrics:          make(map[uint32]adapterScrollMetrics),
		inputSel:               make(map[uint32]adapterInputSelection),
		inputSelWatch:          make(map[uint32]bool),
		auxStyleSeq:            1 << 24,
		rootReady:              ui.NewSignal(false),
		errorText:              ui.NewSignal(""),
		errorDetail:            ui.NewSignal(""),
		epoch:                  ui.NewSignal[uint64](1),
	}
}

// SetRoot records the root NodeID returned by __mygo_mount. It must be called
// before Render builds the view in practice.
func (a *Adapter) SetRoot(id uint32) { a.rootID.Store(id) }

// BeginSession starts a new generation for a freshly created Session. Records
// created afterwards belong to gen; events from older (closed) sessions are
// ignored. Existing rendered subtree is rebuilt through the epoch signal.
func (a *Adapter) BeginSession(token any) uint64 {
	a.sessionMu.Lock()
	a.sessionToken = token
	a.sessionMu.Unlock()
	gen := a.gen.Add(1)
	// On reload, bump the epoch on the UI thread so the shell rebuilds the
	// root branch from the new NodeRecord table.
	return gen
}

// SetOnEvent wires native UI events to Session.DispatchEvent.
func (a *Adapter) SetOnEvent(fn func(nodeID uint32, event string, payload map[string]any)) {
	a.onEvent = fn
}

// SetOnEventFrameSync wires frame-synchronous dispatch for events marked
// frameSync in schema/native/events.json (discrete pointer/click activation).
// The callback runs on the UI thread and must return after the JS handler's
// microtasks have flushed; UI ops still arrive through Dispatcher.Post. When
// nil, frameSync events fall back to SetOnEvent (backward compatible async).
func (a *Adapter) SetOnEventFrameSync(fn func(nodeID uint32, event string, payload map[string]any)) {
	a.onEventFrameSync = fn
}

// SetOnEventResult wires synchronous event dispatch used by handlers that
// return a value to the native side (keydown consumption). When set it is
// preferred for those events; SetOnEvent stays the async path for all others.
func (a *Adapter) SetOnEventResult(fn func(nodeID uint32, event string, payload map[string]any) any) {
	a.onEventResult = fn
}

// SetOnAnimatedNumberFrameSync wires frame-synchronous delivery of native
// animated numeric values to a JS callback id. It returns whether the callback
// was delivered; ops raised by the JS callback are applied inline on the UI
// thread before the current frame lays out.
func (a *Adapter) SetOnAnimatedNumberFrameSync(fn func(callbackID uint32, payload map[string]any) bool) {
	a.onAnimatedNumberFrameSync = fn
}

// SetOnReload wires the error card's reload button.
func (a *Adapter) SetOnReload(fn func()) { a.onReload = fn }

// CleanupCount returns how many node OnCleanup callbacks ran.
func (a *Adapter) CleanupCount() uint64 { return a.cleanupCount.Load() }

// BuildCount returns how many times buildNode executed.
func (a *Adapter) BuildCount() uint64 { return a.buildCount.Load() }

// ReloadCount returns how many times a generation root was created after the
// first one (useful for tests).
func (a *Adapter) ReloadCount() uint64 { return a.reloadCount.Load() }

// CanvasDrawCount returns how many times offscreen canvases were drawn (for
// cache/redraw tests and diagnostics).
func (a *Adapter) CanvasDrawCount() uint64 { return a.canvasDraws.Load() }

// LiveCanvases returns offscreen canvas resources currently retained by node
// records (decremented on node removal / Close).
func (a *Adapter) LiveCanvases() int64 { return a.canvasLive.Load() }

// LiveShaders returns ShaderBox records currently retaining a compiled shader
// reference (decremented when the node is disposed or the Session closes).
func (a *Adapter) LiveShaders() int64 { return a.shaderLive.Load() }

// DrawCompileCount returns how many times Draw display lists were compiled
// (initial build or prop updates) for cache/redraw tests.
func (a *Adapter) DrawCompileCount() uint64 { return a.drawCompiles.Load() }

// DrawPaintCount returns how many times Draw paint callbacks ran.
func (a *Adapter) DrawPaintCount() uint64 { return a.drawPaints.Load() }

// RootReady reports whether a root record has been created.
func (a *Adapter) RootReady() bool { return a.rootReady.Peek() }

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
		if _, exists := a.rawStyles[id]; exists {
			return &protocol.RenderError{Prop: "style", NodeID: id, Message: "style ID already registered"}
		}
		cp := make(map[string]any, len(spec))
		for k, v := range spec {
			cp[k] = v
		}
		a.rawStyles[id] = cp
	}
	return nil
}

// compileStyleID compiles a registered raw style spec with content-hash
// caching. Compilation is deferred until the style is applied to a node so
// strict DevMode token errors carry the node's component path.
//
// Style fast refresh invalidation model: the JS core interns a fresh numeric
// style ID whenever a style spec changes (HMR never overwrites a rawStyles ID
// in place), and the decoded s.Attr stored in styles/styleCache is immutable.
// Semantic color tokens (s.Palette) and light/dark pairs stay dynamic at
// render time, and ThemeProvider updates rec.theme() signal via ui.Themed, so
// no node rebuild or stale compiled Attr cache is involved on style/theme
// updates. Nodes bind styleID as a signal; setProp("style", newID) switches
// them to the freshly compiled spec.
func (a *Adapter) compileStyleID(id uint32) (s.Attr, error) {
	if id == 0 {
		return s.Attr{}, nil
	}
	if attr, ok := a.styles[id]; ok {
		return attr, nil
	}
	raw, ok := a.rawStyles[id]
	if !ok {
		return s.Attr{}, fmt.Errorf("style ID %d is not registered", id)
	}
	key := styleCacheKey(raw)
	if attr, ok := a.styleCache[key]; ok {
		a.styles[id] = attr
		a.styleFlags[id] = a.styleCacheFlag[key]
		a.styleLoops[id] = a.styleCacheLoops[key]
		a.styleColorEffects[id] = a.styleCacheColorEffects[key]
		if preset, ok := a.styleCachePreset[key]; ok {
			a.stylePresets[id] = preset
		} else {
			delete(a.stylePresets, id)
		}
		return attr, nil
	}
	attr, info, err := compileStyleSpecInfo(raw)
	if err != nil {
		return s.Attr{}, err
	}
	a.styleCache[key] = attr
	a.styleCacheFlag[key] = info.flags
	a.styleCacheLoops[key] = info.keyframes
	a.styleCacheColorEffects[key] = info.colorEffect
	a.styles[id] = attr
	a.styleFlags[id] = info.flags
	a.styleLoops[id] = info.keyframes
	a.styleColorEffects[id] = info.colorEffect
	if info.hasPreset {
		a.styleCachePreset[key] = info.preset
		a.stylePresets[id] = info.preset
	} else {
		delete(a.styleCachePreset, key)
		delete(a.stylePresets, id)
	}
	return attr, nil
}

// styleFlagsForID returns the element-level flags for a style ID; the zero
// value is returned for id 0 or uncompiled IDs.
func (a *Adapter) styleFlagsForID(id uint32) styleFlags {
	if id == 0 {
		return styleFlags{}
	}
	return a.styleFlags[id]
}

// ValidateStyleSpec preflights one HMR style-site spec with the same compiler
// path used for node style IDs so invalid updates roll back in the JS kernel
// before any node style prop is changed. The style content cache is not
// populated here; a successful update compiles lazily under the assigned ID.
func (a *Adapter) ValidateStyleSpec(spec map[string]any) error {
	if spec == nil {
		return nil
	}
	_, _, err := compileStyleSpecMeta(spec)
	return err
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
		gen := a.gen.Load()
		if !a.isBuiltin(typ) && a.opts.Widgets[typ] == nil {
			if a.opts.DevMode {
				return &protocol.RenderError{NodeType: typ, NodeID: op.ID, Path: typ, Message: "unknown component type"}
			}
			rec := newRecord(op.ID, "ErrorCard", gen)
			rec.text().Set(fmt.Sprintf("未知组件: %s", typ))
			rec.label().Set("mygo-tsx-error-card")
			a.nodes[op.ID] = rec
			if op.ID == a.rootID.Load() {
				a.markRootReady()
			}
			return nil
		}
		rec := newRecord(op.ID, typ, gen)
		rec.dynamic = dynamicSet(op.Dynamic)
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
			a.markRootReady()
		}
		return nil
	case protocol.OpCreateText:
		if _, exists := a.nodes[op.ID]; exists {
			return &protocol.RenderError{NodeID: op.ID, Message: "duplicate node record"}
		}
		rec := newRecord(op.ID, "Text", a.gen.Load())
		rec.dynamic = dynamicSet(op.Dynamic)
		rec.text().Set(op.Text)
		a.nodes[op.ID] = rec
		if op.ID == a.rootID.Load() {
			a.markRootReady()
		}
		return nil
	case protocol.OpSetProp:
		rec := a.nodes[op.ID]
		if rec == nil {
			return &protocol.RenderError{NodeID: op.ID, Prop: op.Key, Message: "unknown node handle"}
		}
		return a.applyPropRev(rec, op.Key, op.Value, op.Rev)
	case protocol.OpInsertChild:
		parent := a.nodes[op.Parent]
		child := a.nodes[op.Child]
		if parent == nil {
			return &protocol.RenderError{NodeID: op.Parent, Message: "unknown parent handle"}
		}
		if child == nil {
			return &protocol.RenderError{NodeID: op.Child, Message: "unknown child handle"}
		}
		cur := append([]uint32(nil), parent.children().Peek()...)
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
					err := a.renderErr(parent, "", "anchor is not a child of parent")
					err.NodeID = op.Anchor
					return err
				}
				next = append(next, op.Child)
			}
		}
		if oldParent := child.parent; oldParent != 0 && oldParent != op.Parent {
			if prev := a.nodes[oldParent]; prev != nil {
				c := append([]uint32(nil), prev.children().Peek()...)
				out := c[:0]
				for _, id := range c {
					if id != op.Child {
						out = append(out, id)
					}
				}
				prev.children().Set(append([]uint32(nil), out...))
			}
		}
		child.parent = op.Parent
		parent.children().Set(next)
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
		cur := append([]uint32(nil), parent.children().Peek()...)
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
				return a.renderErr(parent, "", "child is not a child of parent")
			}
			return nil
		}
		parent.children().Set(append([]uint32(nil), next...))
		a.removeRecord(op.Child)
		return nil
	case protocol.OpAddEvent:
		rec := a.nodes[op.ID]
		if rec == nil {
			return &protocol.RenderError{NodeID: op.ID, Message: "unknown node handle"}
		}
		if rec.events == nil {
			rec.events = make(map[string]uint32)
		}
		rec.events[op.Event] = op.CbID
		if rec.built && nativeEventNeedsRebind(op.Event) {
			if rec.eventCleanups == nil || rec.eventCleanups[op.Event] == nil {
				a.epoch.Set(a.epoch.Peek() + 1)
			}
		}
		return nil
	case protocol.OpRemoveEvent:
		rec := a.nodes[op.ID]
		if rec == nil {
			return &protocol.RenderError{NodeID: op.ID, Message: "unknown node handle"}
		}
		if cur, ok := rec.events[op.Event]; ok && cur == op.CbID {
			delete(rec.events, op.Event)
			if rec.eventCleanups != nil {
				if fn := rec.eventCleanups[op.Event]; fn != nil {
					delete(rec.eventCleanups, op.Event)
					fn()
				}
			}
		}
		return nil
	default:
		return &protocol.BridgeError{Op: op.Op, Reason: "unknown op"}
	}
}

// maybeRebuildForBinding schedules a root rebuild when a disabled/hidden prop
// arrives for a node that was built before the prop existed (its element has
// no reactive Disabled/Hidden binding yet). Rebuilding binds the new prop;
// nodes that already carry the prop keep updating through their signals.
func (a *Adapter) maybeRebuildForBinding(rec *NodeRecord, key string) {
	if rec == nil || !rec.built {
		return
	}
	switch key {
	case "disabled":
		if rec.hasDisabledBinding {
			return
		}
		rec.hasDisabledBinding = true
	case "hidden":
		if rec.hasHiddenBinding {
			return
		}
		rec.hasHiddenBinding = true
	default:
		return
	}
	a.epoch.Set(a.epoch.Peek() + 1)
}

func (a *Adapter) markRootReady() {
	ready := a.rootReady.Peek()
	if ready {
		// A new root record while the shell is already showing the old root
		// (reload): bump the epoch so DynamicOn rebuilds the subtree.
		a.reloadCount.Add(1)
	}
	a.epoch.Set(a.epoch.Peek() + 1)
	a.rootReady.Set(true)
}

func (a *Adapter) isBuiltin(typ string) bool {
	switch typ {
	case "Box", "Column", "Row", "TitleBar", "ScrollView", "Text", "RichText", "Button", "Input", "OneTimeCodeInput", "ErrorCard",
		"Grid", "Split", "Tabs", "TabsBase", "Sidebar", "List", "Table", "Tree",
		"Select", "ComboboxBase", "Toggle", "Checkbox", "Switch", "Icon", "Image",
		"CheckboxBase", "SwitchBase", "ToggleBase", "RadioGroup", "RadioBase", "Slider", "RangeSlider",
		"Svg", "Canvas", "ShaderBox", "Draw", "Spinner",
		"Badge", "Divider", "Progress",
		"Popover", "PopoverBase", "Overlay", "OverlayTrigger", "Portal", "Presence", "Dialog", "DialogBase", "Menu", "Toast", "Shortcut",
		"ButtonBase", "ThemeProvider":
		return true
	}
	return false
}
