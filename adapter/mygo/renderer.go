package mygo

import (
	"image"
	"sync"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// watchNative reports changes coming from the native control (not from
// applyProp's JS-driven writes) through the node's registered "change" event.
// Each real native change bumps rec.nativeSeq and hands that revision to on.
func watchNative[T comparable](rec *NodeRecord, gen func() uint64, sig *ui.Signal[T], last *T, on func(T, uint64)) {
	if sig == nil {
		return
	}
	*last = sig.Peek()
	ui.Watch(sig.Get, func(v, _ T) {
		if rec.Gen != gen() || rec.disposed {
			return
		}
		if v == *last {
			return
		}
		*last = v
		rec.nativeSeq++
		if on != nil {
			on(v, rec.nativeSeq)
		}
	})
}

var (
	emptyIconOnce  sync.Once
	emptyIconSVG   *ui.SVG
	emptyImageOnce sync.Once
	emptyImage     *ui.Bitmap
)

func emptyIcon() *ui.SVG {
	emptyIconOnce.Do(func() {
		emptyIconSVG = ui.MustParseSVG([]byte(`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>`))
	})
	return emptyIconSVG
}

func emptyBitmap() *ui.Bitmap {
	emptyImageOnce.Do(func() {
		emptyImage = ui.NewBitmap(image.NewRGBA(image.Rect(0, 0, 1, 1)))
	})
	return emptyImage
}

// styleAttr builds the dynamic style binding for a record. Style IDs are
// compiled lazily on first use; lookups happen on the UI thread.
func (a *Adapter) styleAttr(rec *NodeRecord) s.Attr {
	if rec.dyn("style") {
		return a.styleSignalAttr(rec.styleID())
	}
	if attr, ok := a.styles[rec.styleID().Peek()]; ok {
		return attr
	}
	return s.Attr{}
}

// presetStyleAttr binds the optional preset style layer. It is applied before
// the main style so transitions started by the preset remain Enter's while the
// main style governs Exit, matching MyGo's layered style composition.
func (a *Adapter) presetStyleAttr(rec *NodeRecord) s.Attr {
	if rec.dyn("style") {
		sig := rec.styleID()
		return s.Dynamic(func() s.Attr {
			if attr, ok := a.stylePresets[sig.Get()]; ok {
				return attr
			}
			return s.Attr{}
		})
	}
	if attr, ok := a.stylePresets[rec.styleID().Peek()]; ok {
		return attr
	}
	return s.Attr{}
}

func (a *Adapter) styleSignalAttr(sig *ui.Signal[uint32]) s.Attr {
	return s.Dynamic(func() s.Attr {
		id := sig.Get()
		if id == 0 {
			return s.Attr{}
		}
		if attr, ok := a.styles[id]; ok {
			return attr
		}
		return s.Attr{}
	})
}

func (a *Adapter) gridAttr(rec *NodeRecord) s.Attr {
	return s.Dynamic(func() s.Attr {
		cols := rec.gridCols().Get()
		rows := rec.gridRows().Get()
		attrs := make([]s.Attr, 0, 2)
		if cols.Len() > 0 {
			attrs = append(attrs, s.Columns(cols))
		} else {
			attrs = append(attrs, s.Columns(s.Repeat(1, s.Fr(1))))
		}
		if rows.Len() > 0 {
			attrs = append(attrs, s.Rows(rows))
		}
		return s.Of(attrs...)
	})
}

func (a *Adapter) common(rec *NodeRecord, el ui.Element) ui.Element {
	return a.applyCommon(rec, el, true)
}

// widgetCommon applies the shared style/disabled/hidden bindings to a custom
// widget element WITHOUT treating the widget's "label" prop as an
// accessibility label. Custom widgets use props such as label via
// WidgetContext.PropSignal as their own data; the adapter must not overwrite
// the accessible name of the element the widget rendered (the widget can call
// Element.Label itself if it wants an explicit accessible name).
func (a *Adapter) widgetCommon(rec *NodeRecord, el ui.Element) ui.Element {
	return a.applyCommon(rec, el, false)
}

func (a *Adapter) applyCommon(rec *NodeRecord, el ui.Element, withLabel bool) ui.Element {
	if !el.Valid() {
		return el
	}
	if _, ok := a.stylePresets[rec.styleID().Peek()]; ok {
		el = el.Style(a.presetStyleAttr(rec))
	}
	el = el.Style(a.styleAttr(rec))
	styleID := rec.styleID().Peek()
	flags := a.styleFlagsForID(styleID)
	if flags.selectable || flags.unselectable {
		if flags.selectable {
			el = el.Selectable()
		}
		if flags.unselectable {
			el = el.Unselectable()
		}
	}
	if flags.focusRingSet {
		el = el.FocusRing(flags.focusRingShow)
		if flags.focusRingOffsetSet {
			el = el.FocusRingOffset(flags.focusRingOffset)
		}
		if flags.focusRingColor != "" {
			if c, err := resolveColor(flags.focusRingColor); err == nil {
				el = el.FocusRingColor(c)
			}
		}
	}
	if loop := a.styleLoops[styleID]; loop != nil {
		el = a.applyKeyframes(el, loop)
	}
	if ce := a.styleColorEffects[styleID]; ce != nil {
		el = a.applyColorEffect(el, ce)
	}
	if rec.dyn("disabled") {
		rec.hasDisabledBinding = true
		el = el.Disabled(func() bool { return rec.disabled().Get() })
	} else {
		rec.hasDisabledBinding = false
		if _, ok := rec.props["disabled"]; ok {
			el = el.Disabled(rec.disabled().Peek())
		}
	}
	if rec.dyn("hidden") {
		rec.hasHiddenBinding = true
		el = el.Hidden(func() bool { return rec.hidden().Get() })
	} else {
		rec.hasHiddenBinding = false
		if _, ok := rec.props["hidden"]; ok {
			el = el.Hidden(rec.hidden().Peek())
		}
	}
	if withLabel {
		if _, ok := rec.props["label"]; ok {
			if rec.dyn("label") {
				el = el.Label(func() string { return rec.label().Get() })
			} else {
				el = el.Label(rec.label().Peek())
			}
		}
	}
	if raw, ok := rec.props["role"]; ok {
		if role, ok := parseAccessRole(propStringAny(raw)); ok {
			el = el.Role(role)
		}
	}
	if raw, ok := rec.props["orientation"]; ok && rec.Type != "Split" {
		if o, ok := parseOrientation(propStringAny(raw)); ok {
			el = el.Orientation(o)
		}
	}
	if raw, ok := rec.props["focusGroup"]; ok {
		if o, ok := parseOrientation(propStringAny(raw)); ok {
			el = el.FocusGroup(o)
		}
	}
	if propBoolAny(rec.props["focusable"]) {
		el = el.Focusable()
	}
	if propBoolAny(rec.props["group"]) {
		el = el.Group()
	}
	if _, ok := rec.props["checked"]; ok {
		switch rec.Type {
		case "Checkbox", "Toggle", "Switch", "CheckboxBase", "SwitchBase", "ToggleBase":
			// The native base binds the checked state itself.
		default:
			if rec.dyn("checked") {
				el = el.Checked(func() bool { return rec.checked().Get() })
			} else {
				el = el.Checked(rec.checked().Peek())
			}
		}
	}
	if _, ok := rec.props["mixed"]; ok {
		if rec.dyn("mixed") {
			el = el.AccessMixed(func() bool { return rec.mixed().Get() })
		} else {
			el = el.AccessMixed(rec.mixed().Peek())
		}
	}
	if _, ok := rec.props["accessExpanded"]; ok {
		if host := a.overlayTriggerHost(rec); host != nil {
			// Trigger controls inside an Overlay trigger slot announce the
			// overlay's native open signal directly. Native hover timers flip
			// open before the frame, so ARIA stays in step with the panel even
			// while the JS controlled open prop is still catching up.
			el = el.Expanded(func() bool { return host.open().Get() })
		} else if rec.dyn("accessExpanded") {
			el = el.Expanded(func() bool { return rec.accessExp().Get() })
		} else {
			el = el.Expanded(rec.accessExp().Peek())
		}
	}
	if _, ok := rec.props["accessSelected"]; ok {
		if rec.dyn("accessSelected") {
			el = el.AccessSelected(func() bool { return rec.accessSel().Get() })
		} else {
			el = el.AccessSelected(rec.accessSel().Peek())
		}
	}
	if _, ok := rec.props["accessHidden"]; ok {
		if rec.dyn("accessHidden") {
			el = el.AccessHidden(func() bool { return rec.accessHide().Get() })
		} else {
			el = el.AccessHidden(rec.accessHide().Peek())
		}
	}
	el = a.applyAriaBindings(rec, el)
	if _, ok := rec.events[nativeEventKeydown]; ok {
		el = el.OnKey(func(k ui.KeyEvent) bool {
			// Keydown dispatch is synchronous so a handler returning true or
			// calling event.preventDefault() consumes the key before the native
			// control or ancestor FocusGroup processes it.
			res := a.dispatchEventResult(rec, nativeEventKeydown, map[string]any{
				"type":   "keydown",
				"target": rec.ID,
				"key":    keyNameOf(k.Key),
				"mods":   modsList(k.Mods),
				"repeat": k.Repeat,
			})
			consumed, _ := res.(bool)
			return consumed
		})
	}
	_, hasPointer := rec.events[nativeEventPointer]
	_, hasPointerMove := rec.events[nativeEventPointermove]
	if hasPointer || hasPointerMove {
		el = el.OnPointer(func(ev ui.PointerEvent) {
			payload := pointerPayload(rec, pointerKindName(ev.Kind), ev.X, ev.Y, ev.Window.X, ev.Window.Y, ev.Button, ev.Clicks, ev.Mods)
			if hasPointer {
				a.dispatchEvent(rec, nativeEventPointer, payload)
			}
			if hasPointerMove && ev.Kind == ui.PointerMove {
				a.dispatchEvent(rec, nativeEventPointermove, payload)
			}
		})
	}
	if hasPointerMove {
		el = el.OnPointerMove(func(x, y float32) {
			wx, wy := rec.element.LocalToWindow(x, y)
			mods := ui.Modifiers(0)
			if c := ui.Current(); c != nil {
				mods = c.Modifiers()
			}
			a.dispatchEvent(rec, nativeEventPointermove, pointerPayload(rec, "move", x, y, wx, wy, 0, 0, mods))
		})
	}
	_, hasEnter := rec.events[nativeEventPointerenter]
	_, hasLeave := rec.events[nativeEventPointerleave]
	if hasEnter || hasLeave {
		el = el.OnHover(func(in bool) {
			if in && hasEnter {
				a.dispatchEvent(rec, nativeEventPointerenter, pointerPayload(rec, "enter", 0, 0, 0, 0, 0, 0, 0))
			}
			if !in && hasLeave {
				a.dispatchEvent(rec, nativeEventPointerleave, pointerPayload(rec, "leave", 0, 0, 0, 0, 0, 0, 0))
			}
		})
	}
	if _, ok := rec.events[nativeEventFocuschange]; ok {
		el = el.OnFocus(func(focused bool) {
			a.dispatchEvent(rec, nativeEventFocuschange, map[string]any{
				"type":   "focuschange",
				"target": rec.ID,
				"value":  focused,
			})
		})
	}
	el = a.bindFileDragEvents(rec, el)
	el = a.bindCapabilityEvents(rec, el)
	el = a.applyCommonCapabilities(rec, el)
	return el
}

// overlayTriggerHost returns the Overlay host whose trigger slot contains rec,
// walking up through the trigger wrapper and any nested trigger content.
func (a *Adapter) overlayTriggerHost(rec *NodeRecord) *NodeRecord {
	for p := rec; p != nil; {
		if p.overlayToggleID != 0 {
			return a.nodes[p.overlayToggleID]
		}
		if p.parent == 0 {
			break
		}
		p = a.nodes[p.parent]
	}
	return nil
}

func (a *Adapter) overlayToggleFor(rec *NodeRecord) uint32 {
	// Click-mode overlays let any element in the trigger slot toggle them
	// (the wrapper catches plain content). Hover overlays attach no toggle
	// click to descendants: otherwise a Text child inside the trigger button
	// becomes clickable, absorbs the press, and no-op hover toggling swallows
	// the trigger's own click handler.
	for p := rec; p != nil; {
		if p.overlayToggleID != 0 {
			host := a.nodes[p.overlayToggleID]
			if host != nil && overlayTriggerMode(host) == "click" {
				return p.overlayToggleID
			}
			return 0
		}
		if p.parent == 0 {
			break
		}
		p = a.nodes[p.parent]
	}
	return 0
}

func (a *Adapter) click(rec *NodeRecord, el ui.Element) ui.Element {
	// Only bind a native OnClick when the JS side registered a click listener
	// or the node is inside an overlay trigger slot: in MyGo, clickable
	// children absorb presses before their ancestors, so always attaching
	// OnClick to every Text/Box would stop clicks reaching a parent ButtonBase
	// (or a native tab/row).
	_, hasClick := rec.events[nativeEventClick]
	toggleID := a.overlayToggleFor(rec)
	if !hasClick && toggleID == 0 {
		return el
	}
	return el.OnClick(func() {
		if hasClick {
			a.dispatchEvent(rec, nativeEventClick, map[string]any{"type": "click", "target": rec.ID})
		}
		if toggleID != 0 {
			a.toggleOverlay(a.nodes[toggleID])
		}
	})
}

func (a *Adapter) buildChildren(rec *NodeRecord) {
	if !rec.dyn("children") {
		for _, id := range rec.children().Peek() {
			child := a.nodes[id]
			if child == nil || child.disposed {
				continue
			}
			a.buildNode(child)
		}
		return
	}
	ui.For(rec.children(), func(id uint32) uint32 { return id }, func(id uint32) {
		child := a.nodes[id]
		if child == nil || child.disposed {
			return
		}
		a.buildNode(child)
	})
}

func (a *Adapter) buildPane(rec *NodeRecord, idx int) {
	ui.DynamicOn(func() uint32 {
		cs := rec.children().Get()
		if idx >= 0 && idx < len(cs) {
			return cs[idx]
		}
		return 0
	}, func(id uint32) {
		if id == 0 {
			return
		}
		child := a.nodes[id]
		if child == nil || child.disposed {
			return
		}
		a.buildNode(child)
	})
}

// buildNode is the recursive NodeRecord descriptor renderer. It must run in
// a MyGo view construction context (view root, Children, For row, Show branch,
// Dynamic or DynamicOn). The resulting element is retained on the record so
// imperative bridge actions (focusNode/setChangedNode) can reach it.
func (a *Adapter) buildNode(rec *NodeRecord) ui.Element {
	a.buildCount.Add(1)
	rec.built = true
	// Each build owns a fresh native numeric animation whose cleanup belongs
	// to this element lifetime.
	rec.numeric = nil
	ui.OnCleanup(func() {
		a.cleanupCount.Add(1)
	})

	children := func() { a.buildChildren(rec) }
	el := a.buildNodeFor(rec, children)
	if el.Valid() {
		rec.element = el
		a.flushRelations()
		a.notifyOverlayWaiters(rec)
	}
	return el
}

func (a *Adapter) buildNodeFor(rec *NodeRecord, children func()) ui.Element {
	// A registered custom widget overrides a built-in component of the same
	// name (keeps Phase 1's Badge registration working and lets hosts wrap or
	// replace a built-in).
	if factory := a.opts.Widgets[rec.Type]; factory != nil {
		return a.buildWidget(rec, children)
	}

	switch rec.Type {
	case "Box":
		return a.buildBoxNode(rec, children)
	case "Column":
		return a.buildColumnNode(rec, children)
	case "Row":
		return a.buildRowNode(rec, children)
	case "TitleBar":
		return a.buildTitleBarNode(rec, children)
	case "ScrollView":
		return a.buildScrollViewNode(rec, children)
	case "ButtonBase":
		return a.buildButtonBaseNode(rec, children)
	case "Text":
		return a.buildTextNode(rec)
	case "RichText":
		return a.buildRichTextNode(rec)
	case "Button":
		return a.buildButtonNode(rec)
	case "Input":
		return a.buildInputNode(rec)
	case "OneTimeCodeInput":
		return a.buildOneTimeCodeInputNode(rec)
	case "ErrorCard":
		return a.buildErrorCardNode(rec)
	case "Grid":
		return a.buildGridNode(rec, children)
	case "Split":
		return a.buildSplitNode(rec)
	case "Tabs":
		return a.buildTabsNode(rec)
	case "TabsBase":
		return a.buildTabsBaseNode(rec)
	case "ComboboxBase":
		return a.buildComboboxBaseNode(rec)
	case "Select":
		return a.buildSelectNode(rec)
	case "Sidebar":
		return a.buildSidebarNode(rec)
	case "List":
		return a.buildListNode(rec)
	case "Table":
		return a.buildTableNode(rec)
	case "Tree":
		return a.buildTreeNode(rec)
	case "Toggle", "Checkbox", "Switch":
		return a.buildToggleNode(rec)
	case "CheckboxBase", "SwitchBase", "ToggleBase":
		return a.buildToggleBaseNode(rec, children)
	case "RadioGroup":
		return a.buildRadioGroupNode(rec)
	case "RadioBase":
		return a.buildRadioBaseNode(rec, children)
	case "Slider":
		return a.buildSliderNode(rec)
	case "RangeSlider":
		return a.buildRangeSliderNode(rec)
	case "Icon":
		return a.buildIconNode(rec)
	case "Image":
		return a.buildImageNode(rec)
	case "Svg":
		return a.buildSvgNode(rec)
	case "Canvas":
		return a.buildCanvas(rec)
	case "ShaderBox":
		return a.buildShaderBox(rec)
	case "Draw":
		return a.buildDraw(rec, children)
	case "Badge":
		return a.buildBadgeNode(rec)
	case "Spinner":
		return a.buildSpinnerNode(rec)
	case "Divider":
		return a.buildDividerNode(rec)
	case "Progress":
		return a.buildProgressNode(rec)
	case "Popover", "PopoverBase":
		return a.buildPopoverNode(rec)
	case "Overlay":
		return a.buildOverlayNode(rec)
	case "OverlayTrigger":
		return a.buildOverlayTriggerNode(rec, children)
	case "Portal":
		return a.buildPortalNode(rec, children)
	case "Presence":
		return a.buildPresenceNode(rec, children)
	case "Dialog":
		return a.buildDialogNode(rec)
	case "DialogBase":
		return a.buildDialogBaseNode(rec)
	case "Menu":
		return a.buildMenuNode(rec)
	case "Toast":
		return a.buildToastNode(rec)
	case "Shortcut":
		return a.buildShortcutNode(rec)
	case "ThemeProvider":
		return a.buildThemeProviderNode(rec, children)
	default:
		return a.buildInlineError("unknown component " + rec.Type)
	}
}

func (a *Adapter) applyImageFit(rec *NodeRecord, img *ui.ImageElement) {
	switch propStringAny(rec.props["fit"]) {
	case "", "contain":
		img.Fit(ui.Contain)
	case "cover":
		img.Fit(ui.Cover)
	case "fill":
		img.Fit(ui.FillBox)
	case "scale-down", "scaleDown":
		img.Fit(ui.ScaleDown)
	case "natural", "naturalSize":
		img.Fit(ui.NaturalSize)
	}
}

func (a *Adapter) watchBoolChange(rec *NodeRecord) {
	watchNative(rec, a.gen.Load, rec.checked(), &rec.lastChecked, func(v bool, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
}

func (a *Adapter) watchIndexChange(rec *NodeRecord) {
	watchNative(rec, a.gen.Load, rec.index(), &rec.lastIndex, func(v int, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
}

func (a *Adapter) watchOpenChange(rec *NodeRecord) {
	watchNative(rec, a.gen.Load, rec.open(), &rec.lastOpen, func(v bool, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
}
