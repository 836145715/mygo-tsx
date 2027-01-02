package mygo

import (
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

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
		if rec.numeric != nil {
			rec.numeric.setTarget("")
		}
	case "label":
		rec.label().Set("")
	case "placeholder":
		rec.placeholder().Set("")
	case "anchor":
		rec.anchor().Set("")
		if rec.propSignals["anchor"] != nil {
			rec.propSignals["anchor"].Set(nil)
		}
		if rec.built && rec.Type == "Overlay" {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "placement", "align", "offset", "edgeMargin", "matchWidth", "swallowOutside",
		"arrow", "triggerMode", "hoverDelay", "leaveDelay", "safeHoverArea",
		"closeOnScroll", "closeOnResize", "modal", "focusTrap", "autoFocus",
		"dismissOnEscape", "dismissOnOutside", "backdrop":
		if rec.propSignals[key] != nil {
			rec.propSignals[key].Set(nil)
		}
		if rec.built && isOverlayOrDialogType(rec.Type) {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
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
	case "description", "error", "valueText", "invalid", "labelledBy", "describedBy":
		a.propSignal(rec, key).Set(nil)
	case "activeDescendant":
		a.propSignal(rec, key).Set(nil)
		a.clearPendingActiveDescendant(rec.ID)
		rec.activeDescendantID = 0
		if rec.element.Valid() {
			rec.element.ActiveDescendant(ui.Element{})
		}
	case "range":
		a.propSignal(rec, key).Set(nil)
		rec.lastRangeMin, rec.lastRangeMax, rec.lastRangeSet = 0, 0, false
		if rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "step":
		a.propSignal(rec, key).Set(nil)
		if rec.built && rec.Type != "Slider" && rec.Type != "RangeSlider" {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "scrollbars":
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.Scrollbars(true)
		}
	case "password", "multiline", "search", "readOnly", "keepScrollbars", "followEnd",
		"length", "groups", "alphanumeric", "validation", "accept", "masked":
		a.propSignal(rec, key).Set(nil)
	case "scrollSnap":
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.ScrollSnap(0)
		}
	case "scrollbarInsets":
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.ScrollbarInsets(s.Pad())
		}
	case "limits":
		if rec.built && rec.split != nil {
			rec.split.Limits(ui.SplitLimits{})
		}
	case "collapsed":
		if rec.splitCollapsed != nil {
			rec.splitCollapsed.Set(false)
		}
		if rec.built && rec.split != nil && !rec.splitCollapsedBound {
			rec.split.Collapsed(func() bool { return false })
			rec.splitCollapsedBound = true
		}
	case "gap":
		if rec.built && rec.split != nil {
			rec.split.Gap(0)
		}
	case "reset":
		if rec.built && rec.split != nil {
			rec.split.Reset(0)
		}
	case "dividerLabel":
		if rec.built && rec.split != nil {
			rec.split.Label("")
		}
	case "grip":
		rec.splitGrip = splitGripConfig{}
		if rec.built && rec.element.Valid() {
			rec.element.Repaint()
		}
	case "tooltip":
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.Tooltip("")
		}
	case "contentTransition", "keepFocus", "tabStop", "busy", "passThrough", "ignoreInput", "highlightText":
		if rec.highlightTerms != nil {
			rec.highlightTerms.Set("")
			rec.highlightCurrent.Set(-1)
		}
		if key == "contentTransition" {
			rec.numeric = nil
		}
		if rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "draggable":
		rec.dragSignal = nil
		if rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "dragOffset":
		if rec.dragSignal != nil {
			rec.dragSignal.Set(ui.Point{})
		}
	case "liveOpacity":
		rec.liveOpacity = nil
		if rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "livePose":
		rec.livePose = nil
		if rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	case "fadeEdges":
		rec.scrollFade().Set(scrollFadeConfig{})
	case "maxLength", "min", "max":
		a.propSignal(rec, key).Set(nil)
	case "sliderAppearance":
		a.propSignal(rec, key).Set(nil)
	case "value":
		switch rec.Type {
		case "RangeSlider":
			a.propSignal(rec, key).Set(nil)
		case "Input", "OneTimeCodeInput", "ComboboxBase":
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
	case "runs":
		rec.richRuns().Set(nil)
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
			a.propSignal(rec, "rows").Set(nil)
			a.recomputeInputLines(rec)
		} else if rec.Type == "Grid" {
			rec.gridRows().Set(s.TrackList{})
		}
	case "maxRows":
		if rec.Type == "Input" {
			a.propSignal(rec, "maxRows").Set(nil)
			a.recomputeInputLines(rec)
		}
	case "svg", "content":
		rec.svg().Set(nil)
	case "src":
		if rec.Type == "Svg" {
			rec.svg().Set(nil)
		} else {
			rec.img().Set(nil)
		}
	case "layers", "bounds", "inset", "clip", "over":
		if rec.Type == "Draw" {
			a.recompileDraw(rec)
		}
	case "motion":
		if rec.propSignals["motion"] != nil {
			rec.propSignals["motion"].Set(nil)
		}
		if rec.Type == "Draw" {
			a.resetDrawMotion(rec)
		}
		if rec.built && (isOverlayOrDialogType(rec.Type) || rec.Type == "Presence") {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
	}
	return nil
}
