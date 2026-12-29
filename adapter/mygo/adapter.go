package mygo

import (
	"encoding/base64"
	"fmt"
	"net/url"
	"reflect"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
	myshader "github.com/egoist/mygo/ui/shader"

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
}

// NodeRecord is the UI-thread descriptor for one NodeID. All fields are
// MyGo property Signals / lists bound by the recursive buildNode renderer.
type NodeRecord struct {
	ID   uint32
	Type string
	Gen  uint64

	parent uint32

	// Property signals are allocated lazily on first use: typical nodes only
	// touch a handful of them, while the record definition declares the full
	// set of signal-backed props. Access through the xxx() helpers below.
	textSig            *ui.Signal[string]
	placeholderSig     *ui.Signal[string]
	labelSig           *ui.Signal[string]
	anchorSig          *ui.Signal[string]
	disabledSig        *ui.Signal[bool]
	hiddenSig          *ui.Signal[bool]
	checkedSig         *ui.Signal[bool]
	mixedSig           *ui.Signal[bool]
	accessSelSig       *ui.Signal[bool]
	accessExpSig       *ui.Signal[bool]
	accessHideSig      *ui.Signal[bool]
	openSig            *ui.Signal[bool]
	styleIDSig         *ui.Signal[uint32]
	anchorStyleIDSig   *ui.Signal[uint32]
	backdropStyleIDSig *ui.Signal[uint32]
	valueSig           *ui.Signal[string]
	numSig             *ui.Signal[float64]
	sizeSig            *ui.Signal[float32]
	indexSig           *ui.Signal[int]
	selectedSig        *ui.Signal[string]
	optionsSig         *ui.Signal[[]string]
	labelsSig          *ui.Signal[[]string]
	svgSig             *ui.Signal[*ui.SVG]
	imgSig             *ui.Signal[ui.ImageSource]
	themeSig           *ui.Signal[*ui.Theme]
	gridColsSig        *ui.Signal[s.TrackList]
	gridRowsSig        *ui.Signal[s.TrackList]
	tableColsSig       *ui.Signal[[]ui.TableColumn]

	listItemsSig    *ui.Signal[[]listItem]
	tableItemsSig   *ui.Signal[[]tableItem]
	treeItemsSig    *ui.Signal[[]treeItem]
	treeExpanded    *ui.Set[string]
	sidebarItemsSig *ui.Signal[[]sidebarSectionData]
	menuItemsSig    *ui.Signal[[]menuItemData]

	canvasCmdsSig    *ui.Signal[[]canvasOp]
	canvasVersionSig *ui.Signal[uint64]
	canvasWidthSig   *ui.Signal[int]
	canvasHeightSig  *ui.Signal[int]
	canvasElem       ui.Element
	canvas           *ui.Canvas
	canvasWVal       int
	canvasHVal       int
	canvasDrawnVer   uint64

	shaderPreset   string
	shaderCompiled *myshader.Shader
	shaderUniforms map[string]any
	shaderFPS      float32
	shaderRadius   float32
	shaderElem     ui.Element
	shaderStart    time.Time
	shaderTracked  bool

	childrenSig *ui.Signal[[]uint32]
	events      map[string]uint32
	props       map[string]any
	// propSignals lazily backs WidgetContext.PropSignal for custom widgets.
	propSignals        map[string]*ui.Signal[any]
	propWatchers       map[string][]func(any)
	disposers          []func()
	disposed           bool
	dynamic            map[string]bool
	built              bool
	hasDisabledBinding bool
	hasHiddenBinding   bool

	// last* mirror the last value known to be either the initial value or a
	// JS-driven setProp, so native changes can be reported as change events
	// without echoing JS writes. nativeSeq counts native user edits for the
	// node; change payloads carry it and controlled prop writes answer with
	// the same revision so stale writeback can be dropped.
	lastChecked  bool
	lastOpen     bool
	lastIndex    int
	lastSelected string
	lastSize     float32
	lastNum      float64
	nativeSeq    uint64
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

func dynamicSet(names []string) map[string]bool {
	if names == nil {
		return nil
	}
	m := make(map[string]bool, len(names))
	for _, name := range names {
		m[name] = true
	}
	return m
}

func newRecord(id uint32, typ string, gen uint64) *NodeRecord {
	return &NodeRecord{
		ID:    id,
		Type:  typ,
		Gen:   gen,
		props: make(map[string]any),
	}
}

// dyn reports whether key can change after build. A nil dynamic map marks a
// legacy host module that did not send the Dynamic manifest, so every prop
// keeps its reactive binding for backwards compatibility.
func (r *NodeRecord) dyn(key string) bool {
	if r.dynamic == nil {
		return true
	}
	return r.dynamic[key]
}

func (r *NodeRecord) expandedSet() *ui.Set[string] {
	if r.treeExpanded == nil {
		r.treeExpanded = ui.NewSet[string]()
	}
	return r.treeExpanded
}

func (r *NodeRecord) text() *ui.Signal[string] {
	if r.textSig == nil {
		r.textSig = ui.NewSignal("")
	}
	return r.textSig
}

func (r *NodeRecord) placeholder() *ui.Signal[string] {
	if r.placeholderSig == nil {
		r.placeholderSig = ui.NewSignal("")
	}
	return r.placeholderSig
}

func (r *NodeRecord) label() *ui.Signal[string] {
	if r.labelSig == nil {
		r.labelSig = ui.NewSignal("")
	}
	return r.labelSig
}

func (r *NodeRecord) anchor() *ui.Signal[string] {
	if r.anchorSig == nil {
		r.anchorSig = ui.NewSignal("")
	}
	return r.anchorSig
}

func (r *NodeRecord) disabled() *ui.Signal[bool] {
	if r.disabledSig == nil {
		r.disabledSig = ui.NewSignal(false)
	}
	return r.disabledSig
}

func (r *NodeRecord) hidden() *ui.Signal[bool] {
	if r.hiddenSig == nil {
		r.hiddenSig = ui.NewSignal(false)
	}
	return r.hiddenSig
}

func (r *NodeRecord) checked() *ui.Signal[bool] {
	if r.checkedSig == nil {
		r.checkedSig = ui.NewSignal(false)
	}
	return r.checkedSig
}

func (r *NodeRecord) mixed() *ui.Signal[bool] {
	if r.mixedSig == nil {
		r.mixedSig = ui.NewSignal(false)
	}
	return r.mixedSig
}

func (r *NodeRecord) accessSel() *ui.Signal[bool] {
	if r.accessSelSig == nil {
		r.accessSelSig = ui.NewSignal(false)
	}
	return r.accessSelSig
}

func (r *NodeRecord) accessExp() *ui.Signal[bool] {
	if r.accessExpSig == nil {
		r.accessExpSig = ui.NewSignal(false)
	}
	return r.accessExpSig
}

func (r *NodeRecord) accessHide() *ui.Signal[bool] {
	if r.accessHideSig == nil {
		r.accessHideSig = ui.NewSignal(false)
	}
	return r.accessHideSig
}

func (r *NodeRecord) open() *ui.Signal[bool] {
	if r.openSig == nil {
		r.openSig = ui.NewSignal(false)
	}
	return r.openSig
}

func (r *NodeRecord) styleID() *ui.Signal[uint32] {
	if r.styleIDSig == nil {
		r.styleIDSig = ui.NewSignal[uint32](0)
	}
	return r.styleIDSig
}

func (r *NodeRecord) anchorStyleID() *ui.Signal[uint32] {
	if r.anchorStyleIDSig == nil {
		r.anchorStyleIDSig = ui.NewSignal[uint32](0)
	}
	return r.anchorStyleIDSig
}

func (r *NodeRecord) backdropStyleID() *ui.Signal[uint32] {
	if r.backdropStyleIDSig == nil {
		r.backdropStyleIDSig = ui.NewSignal[uint32](0)
	}
	return r.backdropStyleIDSig
}

func (r *NodeRecord) value() *ui.Signal[string] {
	if r.valueSig == nil {
		r.valueSig = ui.NewSignal("")
	}
	return r.valueSig
}

func (r *NodeRecord) num() *ui.Signal[float64] {
	if r.numSig == nil {
		r.numSig = ui.NewSignal[float64](0)
	}
	return r.numSig
}

func (r *NodeRecord) size() *ui.Signal[float32] {
	if r.sizeSig == nil {
		r.sizeSig = ui.NewSignal[float32](240)
	}
	return r.sizeSig
}

func (r *NodeRecord) index() *ui.Signal[int] {
	if r.indexSig == nil {
		r.indexSig = ui.NewSignal(0)
	}
	return r.indexSig
}

func (r *NodeRecord) selected() *ui.Signal[string] {
	if r.selectedSig == nil {
		r.selectedSig = ui.NewSignal("")
	}
	return r.selectedSig
}

func (r *NodeRecord) options() *ui.Signal[[]string] {
	if r.optionsSig == nil {
		r.optionsSig = ui.NewSignalFunc([]string(nil), equalStrings)
	}
	return r.optionsSig
}

func (r *NodeRecord) labels() *ui.Signal[[]string] {
	if r.labelsSig == nil {
		r.labelsSig = ui.NewSignalFunc([]string(nil), equalStrings)
	}
	return r.labelsSig
}

func (r *NodeRecord) svg() *ui.Signal[*ui.SVG] {
	if r.svgSig == nil {
		r.svgSig = ui.NewSignal[*ui.SVG](nil)
	}
	return r.svgSig
}

func (r *NodeRecord) img() *ui.Signal[ui.ImageSource] {
	if r.imgSig == nil {
		r.imgSig = ui.NewSignalFunc[ui.ImageSource](nil, nil)
	}
	return r.imgSig
}

func (r *NodeRecord) theme() *ui.Signal[*ui.Theme] {
	if r.themeSig == nil {
		r.themeSig = ui.NewSignal[*ui.Theme](nil)
	}
	return r.themeSig
}

func (r *NodeRecord) gridCols() *ui.Signal[s.TrackList] {
	if r.gridColsSig == nil {
		r.gridColsSig = ui.NewSignalFunc(s.TrackList{}, nil)
	}
	return r.gridColsSig
}

func (r *NodeRecord) gridRows() *ui.Signal[s.TrackList] {
	if r.gridRowsSig == nil {
		r.gridRowsSig = ui.NewSignalFunc(s.TrackList{}, nil)
	}
	return r.gridRowsSig
}

func (r *NodeRecord) tableCols() *ui.Signal[[]ui.TableColumn] {
	if r.tableColsSig == nil {
		r.tableColsSig = ui.NewSignalFunc([]ui.TableColumn(nil), nil)
	}
	return r.tableColsSig
}

func (r *NodeRecord) listItems() *ui.Signal[[]listItem] {
	if r.listItemsSig == nil {
		r.listItemsSig = ui.NewSignalFunc([]listItem(nil), equalListItems)
	}
	return r.listItemsSig
}

func (r *NodeRecord) tableItems() *ui.Signal[[]tableItem] {
	if r.tableItemsSig == nil {
		r.tableItemsSig = ui.NewSignalFunc([]tableItem(nil), equalTableItems)
	}
	return r.tableItemsSig
}

func (r *NodeRecord) treeItems() *ui.Signal[[]treeItem] {
	if r.treeItemsSig == nil {
		r.treeItemsSig = ui.NewSignalFunc([]treeItem(nil), equalTreeItems)
	}
	return r.treeItemsSig
}

func (r *NodeRecord) sidebarItems() *ui.Signal[[]sidebarSectionData] {
	if r.sidebarItemsSig == nil {
		r.sidebarItemsSig = ui.NewSignalFunc([]sidebarSectionData(nil), equalSidebarSections)
	}
	return r.sidebarItemsSig
}

func (r *NodeRecord) menuItems() *ui.Signal[[]menuItemData] {
	if r.menuItemsSig == nil {
		r.menuItemsSig = ui.NewSignalFunc([]menuItemData(nil), equalMenuItems)
	}
	return r.menuItemsSig
}

func (r *NodeRecord) canvasCmds() *ui.Signal[[]canvasOp] {
	if r.canvasCmdsSig == nil {
		r.canvasCmdsSig = ui.NewSignalFunc([]canvasOp(nil), equalCanvasOps)
	}
	return r.canvasCmdsSig
}

func (r *NodeRecord) canvasVersion() *ui.Signal[uint64] {
	if r.canvasVersionSig == nil {
		r.canvasVersionSig = ui.NewSignal[uint64](0)
	}
	return r.canvasVersionSig
}

func (r *NodeRecord) canvasWidth() *ui.Signal[int] {
	if r.canvasWidthSig == nil {
		r.canvasWidthSig = ui.NewSignal(128)
	}
	return r.canvasWidthSig
}

func (r *NodeRecord) canvasHeight() *ui.Signal[int] {
	if r.canvasHeightSig == nil {
		r.canvasHeightSig = ui.NewSignal(128)
	}
	return r.canvasHeightSig
}

func (r *NodeRecord) children() *ui.Signal[[]uint32] {
	if r.childrenSig == nil {
		r.childrenSig = ui.NewSignalFunc([]uint32(nil), equalIDs)
	}
	return r.childrenSig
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
	nodes      map[uint32]*NodeRecord
	rawStyles  map[uint32]map[string]any
	styles     map[uint32]s.Attr
	styleCache map[string]s.Attr
	// auxStyleSeq allocates IDs for dynamic non-style props (anchorStyle,
	// backdropStyle) that core sends as raw style specs rather than interned
	// style handles.
	auxStyleSeq uint32

	rootReady   *ui.Signal[bool]
	errorText   *ui.Signal[string]
	errorDetail *ui.Signal[string]
	epoch       *ui.Signal[uint64]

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

	onEvent  func(nodeID uint32, event string, payload map[string]any)
	onReload func()

	cleanupCount atomic.Uint64
	buildCount   atomic.Uint64
	reloadCount  atomic.Uint64
	canvasLive   atomic.Int64
	canvasDraws  atomic.Uint64
	shaderLive   atomic.Int64
}

// NewAdapter creates an empty adapter. Render(ui) must be called in a MyGo
// view context before UI batches can be applied; batches posted earlier are
// queued and flushed by BindContext.
func NewAdapter(opts Options) *Adapter {
	return &Adapter{
		opts:        opts,
		nodes:       make(map[uint32]*NodeRecord),
		rawStyles:   make(map[uint32]map[string]any),
		styles:      make(map[uint32]s.Attr),
		styleCache:  make(map[string]s.Attr),
		auxStyleSeq: 1 << 24,
		rootReady:   ui.NewSignal(false),
		errorText:   ui.NewSignal(""),
		errorDetail: ui.NewSignal(""),
		epoch:       ui.NewSignal[uint64](1),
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

// RootReady reports whether a root record has been created.
func (a *Adapter) RootReady() bool { return a.rootReady.Peek() }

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
	a.ctx = ctx
	q := a.queue
	a.queue = nil
	a.dispMu.Unlock()
	a.bindWindowSize(ctx)
	for _, fn := range q {
		ctx.Post(fn)
	}
}

// SetOnWindowSize registers a UI-thread callback invoked with the window's
// content size (DIPs) once the MyGo Context is bound and whenever it resizes.
func (a *Adapter) SetOnWindowSize(fn func(w, h float32)) { a.onWindowSize = fn }

// WindowSize returns the latest window content size known to the adapter.
// It is safe to call from the JS goroutine.
func (a *Adapter) WindowSize() (w, h float32, ok bool) {
	a.sizeMu.Lock()
	defer a.sizeMu.Unlock()
	return a.winW, a.winH, a.winReady
}

// PushWindowSize reports the current size again (for example after a reload
// mounted a fresh Session that has not seen a resize yet).
func (a *Adapter) PushWindowSize() {
	a.sizeMu.Lock()
	w, h, ok := a.winW, a.winH, a.winReady
	a.sizeMu.Unlock()
	if ok && a.onWindowSize != nil {
		a.onWindowSize(w, h)
	}
}

func (a *Adapter) setWindowSize(w, h float32) {
	a.sizeMu.Lock()
	if a.winReady && a.winW == w && a.winH == h {
		a.sizeMu.Unlock()
		return
	}
	a.winW, a.winH, a.winReady = w, h, true
	a.sizeMu.Unlock()
	if a.onWindowSize != nil {
		a.onWindowSize(w, h)
	}
}

func (a *Adapter) bindWindowSize(ctx *ui.Context) {
	if ctx == nil || a.windowBound {
		return
	}
	a.windowBound = true
	size := ctx.Size()
	cur := size.Peek()
	a.setWindowSize(cur.Width, cur.Height)
	ui.Watch(size.Get, func(sz, _ ui.Size) {
		a.setWindowSize(sz.Width, sz.Height)
	})
}

// ShowError displays the native error degradation card. It is safe to call
// from any goroutine (the write is posted to the UI thread).
func (a *Adapter) ShowError(err error) {
	if err == nil {
		return
	}
	msg := err.Error()
	a.Post(func() {
		a.overlayMu.Lock()
		a.lastError = err
		info := a.reloadInfo
		a.overlayMu.Unlock()
		a.errorText.Set(msg)
		a.errorDetail.Set(formatErrorDetail(err, a.opts.DevMode, info))
	})
}

// SetReloadInfo updates the reload history shown in the development error
// overlay (and when a card is already visible). It is safe to call from any
// goroutine.
func (a *Adapter) SetReloadInfo(info ReloadInfo) {
	a.overlayMu.Lock()
	a.reloadInfo = info
	a.overlayMu.Unlock()
	a.Post(func() { a.refreshErrorDetail() })
}

// refreshErrorDetail recomputes the error card detail from the last error and
// current reload history. Must run on the UI thread.
func (a *Adapter) refreshErrorDetail() {
	a.overlayMu.Lock()
	err := a.lastError
	info := a.reloadInfo
	a.overlayMu.Unlock()
	if err == nil {
		a.errorDetail.Set("")
		return
	}
	a.errorDetail.Set(formatErrorDetail(err, a.opts.DevMode, info))
}

// Render builds the adapter's root UI in the current MyGo view context and
// returns the wrapper element. The first call captures ui.Current() as the
// dispatcher UI context.
func (a *Adapter) Render() Element {
	ctx := ui.Current()
	a.bindContext(ctx)
	return ui.Box().Children(func() {
		ui.Show(func() bool { return a.errorText.Get() != "" }, func() {
			a.buildErrorCard()
		})
		ui.Show(func() bool { return a.rootReady.Get() && a.errorText.Get() == "" }, func() {
			ui.DynamicOn(func() uint64 { return a.epoch.Get() }, func(epoch uint64) {
				rootID := a.rootID.Load()
				rec := a.nodes[rootID]
				if rec == nil || rec.Gen != a.gen.Load() {
					return
				}
				a.buildNode(rec)
			})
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
		return attr, nil
	}
	attr, err := compileStyleSpec(raw)
	if err != nil {
		return s.Attr{}, err
	}
	a.styleCache[key] = attr
	a.styles[id] = attr
	return attr, nil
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
	case "Box", "Column", "Row", "ScrollView", "Text", "Button", "Input", "ErrorCard",
		"Grid", "Split", "Tabs", "TabsBase", "Sidebar", "List", "Table", "Tree",
		"Select", "ComboboxBase", "Toggle", "Checkbox", "Switch", "Icon", "Image",
		"CheckboxBase", "SwitchBase", "ToggleBase", "RadioGroup", "RadioBase", "Slider",
		"Svg", "Canvas", "ShaderBox", "Spinner",
		"Badge", "Divider", "Progress",
		"Popover", "PopoverBase", "Dialog", "DialogBase", "Menu", "Toast", "Shortcut",
		"ButtonBase", "ThemeProvider":
		return true
	}
	return false
}

type propRule struct {
	keys map[string]bool
}

func keySet(keys ...string) map[string]bool {
	m := make(map[string]bool, len(keys))
	for _, k := range keys {
		m[k] = true
	}
	return m
}

var commonProps = []string{
	"style", "label", "disabled", "hidden",
	"role", "checked", "mixed", "orientation", "focusGroup", "focusable", "group",
	"accessSelected", "accessExpanded", "accessHidden",
}

func appendKeys(base []string, extra ...string) map[string]bool {
	all := append(append([]string(nil), base...), extra...)
	return keySet(all...)
}

var allowedProps = map[string]map[string]bool{
	"Box":           appendKeys(commonProps),
	"Column":        appendKeys(commonProps),
	"Row":           appendKeys(commonProps),
	"ScrollView":    appendKeys(commonProps, "keepScrollbars", "scrollbar"),
	"ButtonBase":    appendKeys(commonProps),
	"ThemeProvider": appendKeys(commonProps, "theme", "accent", "spacing", "palette"),
	"Text":          appendKeys(commonProps, "text"),
	"Button":        appendKeys(commonProps, "text"),
	"Badge":         appendKeys(commonProps, "text"),
	"Spinner":       appendKeys(commonProps),
	"Divider":       appendKeys(commonProps),
	"ErrorCard":     appendKeys(commonProps, "text"),
	"Grid":          appendKeys(commonProps, "columns", "rows"),
	"Split":         appendKeys(commonProps, "size", "orientation", "vertical", "percent"),
	"Tabs":          appendKeys(commonProps, "labels", "selected"),
	"TabsBase":      appendKeys(commonProps, "selected"),
	"Sidebar":       appendKeys(commonProps, "items", "sections", "selected"),
	"List":          appendKeys(commonProps, "items", "selected", "rowHeight"),
	"Table":         appendKeys(commonProps, "items", "columns", "selected"),
	"Tree":          appendKeys(commonProps, "items", "expanded", "selected"),
	"Select":        appendKeys(commonProps, "options", "value"),
	"ComboboxBase":  appendKeys(commonProps, "options", "value", "placeholder"),
	"Toggle":        appendKeys(commonProps, "checked", "value"),
	"Checkbox":      appendKeys(commonProps, "checked", "value"),
	"Switch":        appendKeys(commonProps, "checked", "value"),
	"CheckboxBase":  appendKeys(commonProps, "checked", "value"),
	"SwitchBase":    appendKeys(commonProps, "checked", "value"),
	"ToggleBase":    appendKeys(commonProps, "checked", "value"),
	"RadioGroup":    appendKeys(commonProps, "value"),
	"RadioBase":     appendKeys(commonProps, "value"),
	"Slider":        appendKeys(commonProps, "value", "min", "max", "step"),
	"Icon":          appendKeys(commonProps, "svg"),
	"Image":         appendKeys(commonProps, "src", "fit"),
	"Svg":           appendKeys(commonProps, "svg", "content", "src", "fit"),
	"Canvas":        appendKeys(commonProps, "commands", "width", "height"),
	"ShaderBox":     appendKeys(commonProps, "preset", "shader", "uniforms", "fps", "radius"),
	"Progress":      appendKeys(commonProps, "value"),
	"Popover":       appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle"),
	"PopoverBase":   appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle"),
	"Dialog":        appendKeys(commonProps, "open"),
	"DialogBase":    appendKeys(commonProps, "open", "backdropStyle"),
	"Menu":          appendKeys(commonProps, "open", "items", "anchor"),
	"Toast":         appendKeys(commonProps, "message", "title", "description", "type", "timeout", "id"),
	"Shortcut":      appendKeys(commonProps, "key", "keyName", "hotkey", "mods"),
	"Input":         appendKeys(commonProps, "value", "placeholder", "password", "multiline", "search", "maxLength", "readOnly", "rows"),
}

func (a *Adapter) propAllowed(rec *NodeRecord, key string) bool {
	if a.opts.Widgets[rec.Type] != nil || rec.Type == "ErrorCard" {
		return true
	}
	allowed, ok := allowedProps[rec.Type]
	if !ok {
		return false
	}
	return allowed[key]
}

func (a *Adapter) nodePath(rec *NodeRecord) string {
	if rec == nil {
		return ""
	}
	parts := make([]string, 0, 4)
	seen := make(map[uint32]bool)
	cur := rec
	for cur != nil && !seen[cur.ID] {
		seen[cur.ID] = true
		t := cur.Type
		if t == "" {
			t = "?"
		}
		parts = append(parts, t)
		if cur.parent == 0 {
			break
		}
		cur = a.nodes[cur.parent]
	}
	for i, j := 0, len(parts)-1; i < j; i, j = i+1, j-1 {
		parts[i], parts[j] = parts[j], parts[i]
	}
	return strings.Join(parts, " > ")
}

func (a *Adapter) renderErr(rec *NodeRecord, prop, msg string) *protocol.RenderError {
	return &protocol.RenderError{
		NodeType: rec.Type,
		NodeID:   rec.ID,
		Prop:     prop,
		Path:     a.nodePath(rec),
		Message:  msg,
	}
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

func (a *Adapter) propSignal(rec *NodeRecord, key string) *ui.Signal[any] {
	if sig, ok := rec.propSignals[key]; ok {
		return sig
	}
	if rec.propSignals == nil {
		rec.propSignals = make(map[string]*ui.Signal[any])
	}
	sig := ui.NewSignalFunc[any](rec.props[key], func(x, y any) bool { return reflect.DeepEqual(x, y) })
	rec.propSignals[key] = sig
	return sig
}

func (a *Adapter) setPropValue(rec *NodeRecord, key string, value any) {
	rec.props[key] = value
	sig := a.propSignal(rec, key)
	sig.Set(value)
	for _, fn := range rec.propWatchers[key] {
		func() {
			defer func() { _ = recover() }()
			fn(value)
		}()
	}
}

// controlledProps are the props whose native user edit can be answered by a
// controlled JS writeback carrying a native-seq revision.
var controlledProps = map[string]bool{
	"value": true, "checked": true, "selected": true, "index": true,
	"open": true, "size": true,
}

// resetProp restores one prop to its component default (dynamic getter
// returned undefined). Signals are updated so already-built controls follow;
// rec.props drops the entry so builders that read it see the missing prop.
func (a *Adapter) resetProp(rec *NodeRecord, key string) error {
	delete(rec.props, key)
	switch key {
	case "style":
		rec.styleID().Set(0)
	case "anchorStyle":
		rec.anchorStyleID().Set(0)
	case "backdropStyle":
		rec.backdropStyleID().Set(0)
	case "text":
		rec.text().Set("")
	case "label":
		rec.label().Set("")
	case "placeholder":
		rec.placeholder().Set("")
	case "anchor":
		rec.anchor().Set("")
	case "disabled":
		rec.disabled().Set(false)
	case "hidden":
		rec.hidden().Set(false)
	case "checked":
		rec.checked().Set(false)
	case "open":
		rec.open().Set(false)
	case "mixed":
		rec.mixed().Set(false)
	case "accessSelected":
		rec.accessSel().Set(false)
	case "accessExpanded":
		rec.accessExp().Set(false)
	case "accessHidden":
		rec.accessHide().Set(false)
	case "password", "multiline", "search", "readOnly", "keepScrollbars":
		a.propSignal(rec, key).Set(nil)
	case "maxLength", "min", "max", "step":
		a.propSignal(rec, key).Set(nil)
	case "value":
		switch rec.Type {
		case "Input", "ComboboxBase":
			rec.lastSelected = ""
			rec.value().Set("")
		case "Select":
			rec.lastSelected = ""
			rec.selected().Set("")
		case "RadioGroup":
			rec.lastSelected = ""
			rec.value().Set("")
		case "Toggle", "Checkbox", "Switch", "CheckboxBase", "SwitchBase", "ToggleBase":
			rec.lastChecked = false
			rec.checked().Set(false)
		case "Slider", "Progress":
			rec.lastNum = 0
			rec.num().Set(0)
		}
	case "selected":
		if rec.Type == "Tabs" || rec.Type == "TabsBase" {
			rec.lastIndex = 0
			rec.index().Set(0)
		} else {
			rec.lastSelected = ""
			rec.selected().Set("")
		}
	case "size":
		rec.lastSize = 240
		rec.size().Set(240)
	case "options":
		rec.options().Set(nil)
	case "labels":
		rec.labels().Set(nil)
	case "items":
		switch rec.Type {
		case "List":
			rec.listItems().Set(nil)
		case "Table":
			rec.tableItems().Set(nil)
		case "Tree":
			rec.treeItems().Set(nil)
		case "Sidebar":
			rec.sidebarItems().Set(nil)
		case "Menu":
			rec.menuItems().Set(nil)
		}
	case "sections":
		rec.sidebarItems().Set(nil)
	case "expanded":
		rec.expandedSet().Replace()
	case "columns":
		if rec.Type == "Grid" {
			rec.gridCols().Set(s.TrackList{})
		} else if rec.Type == "Table" {
			rec.tableCols().Set(nil)
		}
	case "rows":
		if rec.Type == "Input" {
			a.propSignal(rec, key).Set(nil)
		} else if rec.Type == "Grid" {
			rec.gridRows().Set(s.TrackList{})
		}
	case "svg", "content":
		rec.svg().Set(nil)
	case "src":
		if rec.Type == "Svg" {
			rec.svg().Set(nil)
		} else {
			rec.img().Set(nil)
		}
	}
	return nil
}

// applyProp writes one property into the node record's signals/maps. Unknown
// props and illegal values fail fast in DevMode and degrade in Release mode.
func (a *Adapter) applyProp(rec *NodeRecord, key string, value any) error {
	return a.applyPropRev(rec, key, value, 0)
}

// applyPropRev applies a property update with an optional native revision.
// A controlled writeback whose revision is older than the newest native edit
// on this node is dropped: inside/would otherwise roll the native control
// back to stale text. Revision 0 means an initial or external JS write.
func (a *Adapter) applyPropRev(rec *NodeRecord, key string, value any, rev uint64) error {
	if rev != 0 && controlledProps[key] && rev < rec.nativeSeq {
		return nil
	}
	if !a.propAllowed(rec, key) {
		if a.opts.DevMode {
			return a.renderErr(rec, key, "unknown prop")
		}
		return nil
	}
	if value == nil {
		// A dynamic getter that returns undefined restores the component
		// default; the core sends null as the reset marker.
		return a.resetProp(rec, key)
	}
	if a.opts.Widgets[rec.Type] != nil {
		a.setPropValue(rec, key, value)
		if key == "text" || key == "label" || key == "value" {
			if s, ok := value.(string); ok {
				switch key {
				case "text":
					rec.text().Set(s)
				case "label":
					rec.label().Set(s)
				case "value":
					rec.value().Set(s)
				}
			}
		}
		if key == "disabled" || key == "hidden" {
			if b, ok := value.(bool); ok {
				if key == "disabled" {
					rec.disabled().Set(b)
					a.maybeRebuildForBinding(rec, "disabled")
				} else {
					rec.hidden().Set(b)
					a.maybeRebuildForBinding(rec, "hidden")
				}
			}
		}
		return nil
	}
	// Store initial/static props for builders (Split orientation, Table
	// columns, etc.) as well; dynamic values are also written to signals.
	rec.props[key] = value

	fail := func(msg string) error {
		if a.opts.DevMode {
			return a.renderErr(rec, key, msg)
		}
		return nil
	}

	switch key {
	case "style":
		id, err := toHandle(value)
		if err != nil {
			if e := fail(err.Error()); e != nil {
				return e
			}
			return nil
		}
		if id != 0 {
			if _, err := a.compileStyleID(id); err != nil {
				if e := fail(err.Error()); e != nil {
					return e
				}
				id = 0
			}
		}
		rec.styleID().Set(id)
		return nil
	case "anchorStyle":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" {
			return fail("anchorStyle is only supported on Popover/PopoverBase")
		}
		if err := a.applyAuxStyle(value, rec.anchorStyleID()); err != nil {
			return fail(err.Error())
		}
		return nil
	case "backdropStyle":
		if rec.Type != "DialogBase" {
			return fail("backdropStyle is only supported on DialogBase")
		}
		if err := a.applyAuxStyle(value, rec.backdropStyleID()); err != nil {
			return fail(err.Error())
		}
		return nil
	case "text":
		if rec.Type == "Input" {
			return a.applyPropRev(rec, "value", value, rev)
		}
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.text().Set(str)
		return nil
	case "label":
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.label().Set(str)
		return nil
	case "placeholder":
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.placeholder().Set(str)
		return nil
	case "disabled":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.disabled().Set(b)
		a.maybeRebuildForBinding(rec, "disabled")
		return nil
	case "hidden":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.hidden().Set(b)
		a.maybeRebuildForBinding(rec, "hidden")
		return nil
	case "role":
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected role string, got %T", value))
		}
		if _, ok := parseAccessRole(str); !ok {
			return fail(fmt.Sprintf("unknown role %q", str))
		}
		return nil
	case "mixed":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.mixed().Set(b)
		return nil
	case "accessSelected":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessSel().Set(b)
		return nil
	case "accessExpanded":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessExp().Set(b)
		return nil
	case "accessHidden":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessHide().Set(b)
		return nil
	case "focusable", "group":
		if _, ok := value.(bool); !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		return nil
	case "focusGroup":
		str, ok := value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			return fail("focusGroup expects horizontal or vertical")
		}
		return nil
	case "value":
		switch rec.Type {
		case "Input", "ComboboxBase":
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.value().Set(str)
			return nil
		case "Progress":
			f, ok := propFloatAny(value)
			if !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
			rec.lastNum = f
			rec.num().Set(f)
			return nil
		case "Select":
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.selected().Set(str)
			return nil
		case "Toggle", "Checkbox", "Switch":
			b, ok := value.(bool)
			if !ok {
				return fail(fmt.Sprintf("expected boolean, got %T", value))
			}
			rec.lastChecked = b
			rec.checked().Set(b)
			return nil
		case "RadioGroup":
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.value().Set(str)
			return nil
		case "RadioBase":
			if _, ok := value.(string); !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			return nil
		case "Slider":
			f, ok := propFloatAny(value)
			if !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
			rec.lastNum = f
			rec.num().Set(f)
			return nil
		default:
			return fail("value prop is not supported on this component")
		}
	case "min", "max", "step":
		if rec.Type != "Slider" {
			return fail(key + " prop is only supported on Slider")
		}
		f, ok := propFloatAny(value)
		if !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		sig := a.propSignal(rec, key)
		sig.Set(f)
		return nil
	case "password", "multiline", "search", "readOnly":
		if rec.Type != "Input" {
			return fail(key + " prop is only supported on Input")
		}
		if _, ok := value.(bool); !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		a.propSignal(rec, key).Set(value)
		return nil
	case "maxLength":
		if rec.Type != "Input" {
			return fail(key + " prop is only supported on Input")
		}
		f, ok := propFloatAny(value)
		if !ok || f < 0 || f != float64(int(f)) {
			return fail(fmt.Sprintf("expected non-negative integer, got %v", value))
		}
		a.propSignal(rec, key).Set(value)
		return nil
	case "checked":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.lastChecked = b
		rec.checked().Set(b)
		return nil
	case "open":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.lastOpen = b
		rec.open().Set(b)
		return nil
	case "selected":
		switch rec.Type {
		case "Tabs", "TabsBase":
			f, ok := propFloatAny(value)
			if !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
			i := int(f)
			rec.lastIndex = i
			rec.index().Set(i)
			return nil
		default:
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.selected().Set(str)
			return nil
		}
	case "size":
		f, ok := propFloatAny(value)
		if !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		rec.lastSize = float32(f)
		rec.size().Set(float32(f))
		return nil
	case "options":
		if err := parseStringSlice(value); err != nil {
			return fail(err.Error())
		}
		rec.options().Set(toStringSlice(value))
		return nil
	case "labels":
		if err := parseStringSlice(value); err != nil {
			return fail(err.Error())
		}
		rec.labels().Set(toStringSlice(value))
		return nil
	case "items":
		switch rec.Type {
		case "List":
			items, err := parseListItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.listItems().Set(items)
			return nil
		case "Table":
			items, err := parseTableItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.tableItems().Set(items)
			return nil
		case "Tree":
			items, err := parseTreeItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.treeItems().Set(items)
			return nil
		case "Sidebar":
			secs, err := parseSidebar(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.sidebarItems().Set(secs)
			return nil
		case "Menu":
			items, err := parseMenuItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.menuItems().Set(items)
			return nil
		default:
			return fail("items prop is not supported on this component")
		}
	case "sections":
		if rec.Type != "Sidebar" {
			return fail("sections prop is only supported on Sidebar")
		}
		secs, err := parseSidebar(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.sidebarItems().Set(secs)
		return nil
	case "expanded":
		if rec.Type != "Tree" {
			return fail("expanded prop is only supported on Tree")
		}
		arr := toStringSlice(value)
		rec.expandedSet().Replace(arr...)
		return nil
	case "columns":
		if rec.Type == "Grid" {
			tracks, err := parseTrackList(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.gridCols().Set(tracks)
			return nil
		}
		if rec.Type == "Table" {
			cols, err := parseTableColumns(value)
			if err != nil {
				return fail(err.Error())
			}
			uiCols := make([]ui.TableColumn, 0, len(cols))
			for _, col := range cols {
				uiCols = append(uiCols, ui.TableColumn{
					Title:     col.Title,
					Width:     col.Width,
					MinWidth:  col.MinWidth,
					MaxWidth:  col.MaxWidth,
					Align:     styleAlign(col.Align),
					Sortable:  col.Sortable,
					Fixed:     col.Fixed,
					Frozen:    col.Frozen,
					RowHeader: col.RowHeader,
				})
			}
			rec.tableCols().Set(uiCols)
			return nil
		}
		return fail("columns prop is only supported on Grid/Table")
	case "rows":
		if rec.Type == "Input" {
			f, ok := propFloatAny(value)
			if !ok || f < 1 || f != float64(int(f)) {
				return fail(fmt.Sprintf("expected positive integer, got %v", value))
			}
			a.propSignal(rec, key).Set(value)
			return nil
		}
		if rec.Type != "Grid" {
			return fail("rows prop is only supported on Grid/Input")
		}
		tracks, err := parseTrackList(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.gridRows().Set(tracks)
		return nil
	case "svg", "content":
		if rec.Type != "Icon" && rec.Type != "Svg" {
			return fail(key + " prop is only supported on Icon/Svg")
		}
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected SVG string, got %T", value))
		}
		if strings.TrimSpace(str) == "" {
			rec.svg().Set(nil)
			return nil
		}
		parsed, err := ui.ParseSVG([]byte(str))
		if err != nil {
			return fail("invalid svg: " + err.Error())
		}
		rec.svg().Set(parsed)
		return nil
	case "src":
		if rec.Type == "Svg" {
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected SVG string, got %T", value))
			}
			if strings.TrimSpace(str) == "" {
				rec.svg().Set(nil)
				return nil
			}
			parsed, err := ui.ParseSVG([]byte(str))
			if err != nil {
				return fail("invalid svg: " + err.Error())
			}
			rec.svg().Set(parsed)
			return nil
		}
		if rec.Type != "Image" {
			return fail("src prop is only supported on Image/Svg")
		}
		src, err := decodeImageProp(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.img().Set(src)
		return nil
	case "fit":
		if rec.Type != "Image" && rec.Type != "Svg" {
			return fail("fit prop is only supported on Image/Svg")
		}
		if _, ok := value.(string); !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		return nil
	case "commands":
		if rec.Type != "Canvas" {
			return fail("commands prop is only supported on Canvas")
		}
		ops, err := parseCanvasCommands(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.canvasCmds().Set(ops)
		rec.canvasVersion().Set(rec.canvasVersion().Peek() + 1)
		if rec.canvasElem.Valid() && !rec.disposed {
			rec.canvasElem.Repaint()
		}
		return nil
	case "width", "height":
		if rec.Type != "Canvas" {
			return fail(key + " prop is only supported on Canvas (use style w/h for layout size)")
		}
		f, ok := propFloatAny(value)
		if !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		n := int(f)
		if f != float64(n) || n <= 0 || n > maxCanvasDimension {
			return fail(fmt.Sprintf("canvas %s must be an integer in 1..%d", key, maxCanvasDimension))
		}
		other := rec.canvasHeight().Peek()
		if key == "width" {
			other = rec.canvasHeight().Peek()
		} else {
			other = rec.canvasWidth().Peek()
		}
		if int64(n)*int64(other) > maxCanvasPixels {
			return fail(fmt.Sprintf("canvas pixel area exceeds %d pixels", maxCanvasPixels))
		}
		if key == "width" {
			rec.canvasWidth().Set(n)
		} else {
			rec.canvasHeight().Set(n)
		}
		rec.canvasVersion().Set(rec.canvasVersion().Peek() + 1)
		if rec.canvasElem.Valid() && !rec.disposed {
			rec.canvasElem.Repaint()
		}
		return nil
	case "preset", "shader", "uniforms", "fps", "radius":
		if rec.Type != "ShaderBox" {
			return fail(key + " prop is only supported on ShaderBox")
		}
		return a.applyShaderProp(rec, key, value, fail)
	case "theme", "accent", "spacing", "palette":
		if rec.Type != "ThemeProvider" {
			return fail(key + " prop is only supported on ThemeProvider")
		}
		return a.recomputeTheme(rec, fail)
	case "anchor":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" {
			return fail(key + " prop is only supported on Popover/Menu")
		}
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.anchor().Set(str)
		return nil
	case "placement", "align", "offset":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" {
			return fail(key + " prop is only supported on Popover/Menu")
		}
		if key == "align" || key == "placement" {
			if _, ok := value.(string); !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
		}
		if key == "offset" {
			if _, ok := propFloatAny(value); !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
		}
		return nil
	case "orientation":
		str, ok := value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			return fail("orientation expects horizontal or vertical")
		}
		return nil
	case "vertical", "percent":
		if rec.Type != "Split" {
			return fail(key + " prop is only supported on Split")
		}
		if key == "percent" {
			if _, ok := value.(bool); !ok {
				return fail(fmt.Sprintf("expected boolean, got %T", value))
			}
		}
		return nil
	case "keepScrollbars":
		if rec.Type != "ScrollView" {
			return fail("keepScrollbars is only supported on ScrollView")
		}
		if _, ok := value.(bool); !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		return nil
	case "scrollbar":
		if rec.Type != "ScrollView" {
			return fail("scrollbar is only supported on ScrollView")
		}
		if _, ok := parseScrollbarStyle(value); !ok {
			return fail("scrollbar expects an object")
		}
		return nil
	case "rowHeight":
		if rec.Type != "List" {
			return fail("rowHeight is only supported on List")
		}
		if _, ok := propFloatAny(value); !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		return nil
	case "key", "keyName", "hotkey", "mods":
		if rec.Type != "Shortcut" {
			return fail(key + " prop is only supported on Shortcut")
		}
		if key == "mods" {
			if _, ok := value.([]any); !ok {
				if _, ok := value.(string); !ok {
					return fail(fmt.Sprintf("expected string array, got %T", value))
				}
			}
		} else if _, ok := value.(string); !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		return nil
	case "message", "title", "description", "type", "id":
		if rec.Type != "Toast" {
			return fail(key + " prop is only supported on Toast")
		}
		if _, ok := value.(string); !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		return nil
	case "timeout":
		if rec.Type != "Toast" {
			return fail("timeout prop is only supported on Toast")
		}
		if _, ok := propFloatAny(value); !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		return nil
	}
	if a.opts.DevMode {
		return a.renderErr(rec, key, "unknown prop")
	}
	return nil
}

func (a *Adapter) applyAuxStyle(value any, sig *ui.Signal[uint32]) error {
	if m, ok := value.(map[string]any); ok {
		attr, err := compileStyleSpec(m)
		if err != nil {
			return err
		}
		a.auxStyleSeq++
		id := a.auxStyleSeq
		a.styles[id] = attr
		sig.Set(id)
		return nil
	}
	if value == nil {
		sig.Set(0)
		return nil
	}
	id, err := toHandle(value)
	if err != nil {
		return err
	}
	if id != 0 {
		if _, err := a.compileStyleID(id); err != nil {
			return err
		}
	}
	sig.Set(id)
	return nil
}

func (a *Adapter) recomputeTheme(rec *NodeRecord, fail func(string) error) error {
	mode := propStringAny(rec.props["theme"])
	var base *ui.Theme
	switch mode {
	case "", "inherit":
		base = nil
	case "light":
		base = ui.LightTheme()
	case "dark":
		base = ui.DarkTheme()
	default:
		return fail(fmt.Sprintf("unknown theme %q (want light, dark or inherit)", mode))
	}
	var accent s.Color
	hasAccent := false
	if raw, ok := rec.props["accent"]; ok {
		if str := propStringAny(raw); str != "" {
			c, err := resolveThemeColor(str, base)
			if err != nil {
				return fail("accent: " + err.Error())
			}
			accent = c
			hasAccent = true
		}
	}
	var spacing float64
	hasSpacing := false
	if raw, ok := rec.props["spacing"]; ok {
		if f, ok := propFloatAny(raw); ok {
			spacing = f
			hasSpacing = true
		} else {
			return fail("spacing expects a number")
		}
	}
	rawPalette, hasPalette := rec.props["palette"]
	if hasPalette && rawPalette == nil {
		hasPalette = false
	}
	if base == nil && (hasAccent || hasSpacing || hasPalette) {
		// Inheriting theme cannot be derived without a UI context in the
		// adapter batch; use the light base for explicit overrides.
		base = ui.LightTheme()
	}
	var result *ui.Theme
	if base != nil {
		t := base
		if hasAccent {
			t = t.WithAccent(accent)
		}
		if hasSpacing {
			t = spacingThemeKey.With(t, float32(spacing))
			cp := *t
			cp.Spacing = float32(spacing)
			t = &cp
		}
		if hasPalette {
			cp := *t
			if err := applyThemePalette(&cp, rawPalette, t); err != nil {
				return fail("palette: " + err.Error())
			}
			t = &cp
		}
		result = t
	}
	rec.theme().Set(result)
	return nil
}

// applyThemePalette overrides semantic ui.Theme fields from the ThemeProvider
// palette prop. Color values accept hex or token names; focusRingWidth,
// focusRingOffset, radius and fontSize accept numbers.
func applyThemePalette(t *ui.Theme, raw any, base *ui.Theme) error {
	m, ok := raw.(map[string]any)
	if !ok {
		return fmt.Errorf("expected an object, got %T", raw)
	}
	colorFields := map[string]*s.Color{
		"background":        &t.Background,
		"surface":           &t.Surface,
		"surfaceHover":      &t.SurfaceHover,
		"surfacePressed":    &t.SurfacePressed,
		"border":            &t.Border,
		"borderStrong":      &t.BorderStrong,
		"text":              &t.Text,
		"textMuted":         &t.TextMuted,
		"accent":            &t.Accent,
		"accentHover":       &t.AccentHover,
		"accentPressed":     &t.AccentPressed,
		"accentText":        &t.AccentText,
		"inactiveAccent":    &t.InactiveAccent,
		"focus":             &t.Focus,
		"selection":         &t.Selection,
		"danger":            &t.Danger,
		"warning":           &t.Warning,
		"success":           &t.Success,
		"scrollbar":         &t.Scrollbar,
		"inverse":           &t.Inverse,
		"inverseText":       &t.InverseText,
		"menuHighlight":     &t.MenuHighlight,
		"menuHighlightText": &t.MenuHighlightText,
	}
	numberFields := map[string]*float32{
		"focusRingWidth":  &t.FocusRingWidth,
		"focusRingOffset": &t.FocusRingOffset,
		"radius":          &t.Radius,
		"fontSize":        &t.FontSize,
	}
	for key, value := range m {
		if target, ok := colorFields[key]; ok {
			str, ok := value.(string)
			if !ok {
				return fmt.Errorf("%s expects a color string, got %T", key, value)
			}
			c, err := resolveThemeColor(str, base)
			if err != nil {
				return fmt.Errorf("%s: %w", key, err)
			}
			*target = c
			continue
		}
		if target, ok := numberFields[key]; ok {
			f, ok := propFloatAny(value)
			if !ok {
				return fmt.Errorf("%s expects a number, got %T", key, value)
			}
			*target = float32(f)
			continue
		}
		return fmt.Errorf("unknown palette key %q", key)
	}
	return nil
}

// spacingThemeKey attaches a ThemeProvider spacing override as an extension
// token via ui.NewThemeKey / ThemeKey.With, in addition to updating Theme.Spacing.
var spacingThemeKey = ui.NewThemeKey[float32]()

// LookupThemeSpacing reads the ThemeProvider spacing extension token from a
// derived theme (useful to components/tests that consume ui.ThemeKey values).
func LookupThemeSpacing(t *ui.Theme) (float32, bool) {
	return spacingThemeKey.Lookup(t)
}

func resolveThemeColor(str string, base *ui.Theme) (s.Color, error) {
	if strings.HasPrefix(str, "#") || isHexString(str) {
		return s.ParseHex(str)
	}
	if base != nil {
		switch str {
		case "background", "bg":
			return base.Background, nil
		case "surface":
			return base.Surface, nil
		case "surfaceHover":
			return base.SurfaceHover, nil
		case "surfacePressed":
			return base.SurfacePressed, nil
		case "border":
			return base.Border, nil
		case "fg", "text":
			return base.Text, nil
		case "muted", "textMuted":
			return base.TextMuted, nil
		case "accent":
			return base.Accent, nil
		case "accentHover":
			return base.AccentHover, nil
		case "accentPressed":
			return base.AccentPressed, nil
		case "accentText":
			return base.AccentText, nil
		case "danger":
			return base.Danger, nil
		case "warning":
			return base.Warning, nil
		case "success":
			return base.Success, nil
		}
	}
	return s.Color{}, fmt.Errorf("unknown color token %q", str)
}

func decodeImageProp(value any) (ui.ImageSource, error) {
	str, ok := value.(string)
	if !ok {
		return nil, fmt.Errorf("src expects a string (data URL or SVG markup), got %T", value)
	}
	str = strings.TrimSpace(str)
	if str == "" {
		return nil, nil
	}
	if strings.HasPrefix(str, "<svg") || strings.HasPrefix(str, "<?xml") {
		return ui.ParseSVG([]byte(str))
	}
	if strings.HasPrefix(str, "data:") {
		comma := strings.IndexByte(str, ',')
		if comma < 0 {
			return nil, fmt.Errorf("invalid data URL")
		}
		meta := str[len("data:"):comma]
		payload := str[comma+1:]
		isBase64 := strings.Contains(meta, ";base64")
		media := strings.SplitN(meta, ";", 2)[0]
		var data []byte
		var err error
		if isBase64 {
			data, err = base64.StdEncoding.DecodeString(payload)
		} else {
			var unescaped string
			unescaped, err = url.PathUnescape(payload)
			data = []byte(unescaped)
		}
		if err != nil {
			return nil, fmt.Errorf("invalid data URL payload: %w", err)
		}
		if strings.Contains(media, "svg") {
			return ui.ParseSVG(data)
		}
		if media == "" || strings.HasPrefix(media, "image/") {
			src, derr := ui.DecodeImage(data)
			if derr != nil {
				return nil, fmt.Errorf("decode image: %w", derr)
			}
			return src, nil
		}
		return nil, fmt.Errorf("unsupported data URL media type %q", media)
	}
	return nil, fmt.Errorf("unsupported image src (use a data: URL or SVG markup; file paths are not read by the adapter)")
}

func (a *Adapter) removeRecord(id uint32) {
	rec := a.nodes[id]
	if rec == nil {
		return
	}
	for _, ch := range append([]uint32(nil), rec.children().Peek()...) {
		a.removeRecord(ch)
	}
	delete(a.nodes, id)
	a.disposeRecord(rec)
}

func (a *Adapter) disposeRecord(rec *NodeRecord) {
	if rec == nil || rec.disposed {
		return
	}
	rec.disposed = true
	if rec.canvas != nil {
		rec.canvas = nil
		rec.canvasWVal, rec.canvasHVal = 0, 0
		rec.canvasDrawnVer = 0
		a.canvasLive.Add(-1)
	}
	rec.canvasElem = ui.Element{}
	rec.shaderElem = ui.Element{}
	if rec.shaderTracked {
		rec.shaderTracked = false
		a.shaderLive.Add(-1)
	}
	rec.shaderCompiled = nil
	for i := len(rec.disposers) - 1; i >= 0; i-- {
		safeCall(rec.disposers[i])
	}
	rec.disposers = nil
	rec.events = nil
	rec.propWatchers = nil
	rec.propSignals = nil
}

// Cleanup implements reconciler.Applier: it runs on the UI thread and tears
// down the rendered root (triggering ui.OnCleanup on nodes) and clears all
// UI-side tables.
func (a *Adapter) Cleanup() {
	ids := make([]uint32, 0, len(a.nodes))
	for id := range a.nodes {
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] > ids[j] })
	for _, id := range ids {
		if rec := a.nodes[id]; rec != nil {
			a.disposeRecord(rec)
		}
	}
	a.rootReady.Set(false)
	a.overlayMu.Lock()
	a.lastError = nil
	a.overlayMu.Unlock()
	a.errorText.Set("")
	a.errorDetail.Set("")
	a.nodes = make(map[uint32]*NodeRecord)
	a.rawStyles = make(map[uint32]map[string]any)
	a.styles = make(map[uint32]s.Attr)
	a.styleCache = make(map[string]s.Attr)
}

func (a *Adapter) dispatchEvent(rec *NodeRecord, event string, payload map[string]any) {
	if rec == nil || rec.disposed || rec.Gen != a.gen.Load() {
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
