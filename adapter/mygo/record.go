package mygo

import (
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
	myshader "github.com/egoist/mygo/ui/shader"
)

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
	richRunsSig        *ui.Signal[[]richRun]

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

	// oneTimeCode is the native ui.OneTimeCodeInput retained for dynamic
	// length/groups/validation updates (UI thread only).
	oneTimeCode *ui.OneTimeCodeElement

	drawState *drawState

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
	// eventCleanups holds per-event native cleanup callbacks for events whose
	// native binding owns engine state (OS file/data drag hover and drop
	// targets); nil for events with no extra native registration.
	eventCleanups map[string]func()
	props         map[string]any
	// element is the built MyGo element for imperative bridge actions
	// (focusNode / setChangedNode / scrollTo / scrollBy). Cleared when the
	// node is disposed.
	element ui.Element
	// overlayPanel is the native layer panel element built for an Overlay
	// (the element carrying role/label/style/motion), focused when the
	// Overlay handle is focused. UI-thread owned; cleared on disposal.
	overlayPanel ui.Element
	// scrollState is the MyGo ScrollState bound to a ScrollView (observability,
	// edge fades and relative scrollBy). UI-thread owned.
	scrollState *ui.ScrollState
	// scrollFadeSig carries the parsed fadeEdges prop (reactive updates).
	scrollFadeSig *ui.Signal[scrollFadeConfig]
	// Coalesced scroll event dispatch state (UI thread): at most one event
	// batch per presented frame, driven by the native ScrollState watch.
	scrollEmitScheduled bool
	scrollEmitted       adapterScrollMetrics
	scrollEmittedValid  bool
	// dragSignal is the native offset signal of a draggable node; JS
	// dragOffset updates forward to it and native drags move the element.
	dragSignal *ui.Signal[ui.Point]

	// split backs the native Split node: limits, collapse and the optional
	// painted divider grip overlay. UI-thread owned.
	split               *ui.SplitElement
	splitCollapsed      *ui.Signal[bool]
	splitCollapsedBound bool
	splitSecond         bool
	splitGrip           splitGripConfig

	// Paint-time live motion runtimes (liveOpacity / livePose). Owned by the
	// node's view scope; reactive prop updates Replay/retarget in place.
	liveOpacity *liveOpacityRuntime
	livePose    *livePoseRuntime

	// Input selection closures for an Input/TextArea editor (UI thread only).
	inputSel      func() (int, int)
	inputSetSel   func(int, int)
	inputReplace  func(int, int, string)
	inputSetLines func(min, max int)

	// HighlightText reactive terms/current and resolved colors.
	highlightTerms        *ui.Signal[string]
	highlightCurrent      *ui.Signal[int]
	highlightColor        s.Color
	highlightCurrentColor s.Color
	// numeric is the native animated numeric text binding created at build
	// time for contentTransition.numeric on Text/Button/Badge (UI thread only).
	numeric *numericTextState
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

	// lastRange* mirror the accepted accessible `range` prop so a min/max
	// change rebuilds the element while a now-only change flows reactively.
	lastRangeMin float64
	lastRangeMax float64
	lastRangeSet bool

	// activeDescendantID is the node ID currently desired as this element's
	// aria-activedescendant (0 for none). Kept on the record so target
	// unmount and relation-queue flushes can clear or apply it.
	activeDescendantID uint32

	// windowThemeOwner identifies the active build of a window-level
	// ThemeProvider so a superseded element's cleanup does not clear the
	// theme installed by its replacement after a root rebuild.
	windowThemeOwner uint64

	// Overlay runtime state (UI thread only): trigger click toggling,
	// pending anchor rebuild signal, nested child overlays and hover timers.
	overlayToggleID   uint32
	overlayAnchorSig  *ui.Signal[uint32]
	overlayChildren   []uint32
	overlayWaiters    []uint32
	overlayOpenTimer  func()
	overlayCloseTimer func()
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

func (r *NodeRecord) overlayAnchorVersion() *ui.Signal[uint32] {
	if r.overlayAnchorSig == nil {
		r.overlayAnchorSig = ui.NewSignal[uint32](0)
	}
	return r.overlayAnchorSig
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

func (r *NodeRecord) scrollFade() *ui.Signal[scrollFadeConfig] {
	if r.scrollFadeSig == nil {
		r.scrollFadeSig = ui.NewSignal(scrollFadeConfig{})
	}
	return r.scrollFadeSig
}
