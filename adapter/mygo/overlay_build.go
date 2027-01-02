package mygo

import (
	"math"
	"strings"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

const overlayDefaultOffset float32 = 4

func overlayPropBool(rec *NodeRecord, key string) bool {
	b, _ := rec.props[key].(bool)
	return b
}

func overlayTriggerMode(rec *NodeRecord) string {
	if s := strings.ToLower(propStringAny(rec.props["triggerMode"])); s != "" {
		return s
	}
	return "click"
}

func overlayMillis(rec *NodeRecord, key string, def float64) time.Duration {
	f, ok := propFloatAny(rec.props[key])
	if !ok {
		f = def
	}
	if f < 0 || math.IsNaN(f) || math.IsInf(f, 0) {
		f = 0
	}
	return time.Duration(f * float64(time.Millisecond))
}

func overlaySafeHover(rec *NodeRecord) (bool, float64) {
	switch v := rec.props["safeHoverArea"].(type) {
	case bool:
		return v, 0
	case nil:
		return false, 0
	default:
		if f, ok := propFloatAny(v); ok && f > 0 {
			return true, f
		}
		return false, 0
	}
}

func overlayPlacement(rec *NodeRecord) ui.Placement {
	pl := ui.Placement{Side: ui.SideBottom, Align: s.Start, Offset: overlayDefaultOffset}
	if parsed := parsePlacement(rec.props); len(parsed) > 0 {
		pl = parsed[0]
		if _, hasOffset := rec.props["offset"]; !hasOffset {
			if rec.Type == "Overlay" || rec.Type == "Popover" {
				pl.Offset = overlayDefaultOffset
			} else {
				pl.Offset = 0
			}
		}
	}
	if f, ok := propFloatAny(rec.props["edgeMargin"]); ok {
		pl.EdgeMargin = float32(f)
	}
	if b, ok := rec.props["matchWidth"].(bool); ok {
		pl.MatchWidth = b
	}
	if b, ok := rec.props["swallowOutside"].(bool); ok {
		pl.SwallowOutside = b
	}
	return pl
}

func overlayPlacements(rec *NodeRecord) []ui.Placement {
	if rec.Type == "Overlay" {
		return []ui.Placement{overlayPlacement(rec)}
	}
	for _, key := range []string{"placement", "align", "offset", "edgeMargin", "matchWidth", "swallowOutside"} {
		if _, ok := rec.props[key]; ok {
			return []ui.Placement{overlayPlacement(rec)}
		}
	}
	return nil
}

func appendUniqueID(ids []uint32, id uint32) []uint32 {
	for _, existing := range ids {
		if existing == id {
			return ids
		}
	}
	return append(ids, id)
}

func (a *Adapter) parentOverlay(rec *NodeRecord) *NodeRecord {
	for p := rec.parent; p != 0; {
		pr := a.nodes[p]
		if pr == nil {
			return nil
		}
		if isOverlayHostType(pr.Type) || pr.Type == "DialogBase" {
			return pr
		}
		p = pr.parent
	}
	return nil
}

func (a *Adapter) setOverlayOpen(rec *NodeRecord, open bool) {
	if rec == nil || rec.disposed {
		return
	}
	if rec.open().Peek() == open {
		return
	}
	rec.open().Set(open)
}

func (a *Adapter) toggleOverlay(rec *NodeRecord) {
	if rec == nil || rec.disposed || rec.disabled().Peek() {
		return
	}
	if overlayTriggerMode(rec) != "click" {
		return
	}
	a.setOverlayOpen(rec, !rec.open().Peek())
}

func (a *Adapter) cancelOverlayOpenTimer(rec *NodeRecord) {
	if rec.overlayOpenTimer != nil {
		rec.overlayOpenTimer()
		rec.overlayOpenTimer = nil
	}
}

func (a *Adapter) cancelOverlayCloseTimer(rec *NodeRecord) {
	if rec.overlayCloseTimer != nil {
		rec.overlayCloseTimer()
		rec.overlayCloseTimer = nil
	}
}

func (a *Adapter) cancelOverlayTimers(rec *NodeRecord) {
	a.cancelOverlayOpenTimer(rec)
	a.cancelOverlayCloseTimer(rec)
}

func (a *Adapter) scheduleOverlayTimer(rec *NodeRecord, open bool, delay time.Duration) {
	if open {
		a.cancelOverlayOpenTimer(rec)
	} else {
		a.cancelOverlayCloseTimer(rec)
	}
	if delay <= 0 {
		a.setOverlayOpen(rec, open)
		return
	}
	ctx := ui.Current()
	if ctx == nil {
		a.setOverlayOpen(rec, open)
		return
	}
	cancel := ctx.After(delay, func() {
		if open {
			rec.overlayOpenTimer = nil
		} else {
			rec.overlayCloseTimer = nil
		}
		if rec.disposed {
			return
		}
		a.setOverlayOpen(rec, open)
	})
	if open {
		rec.overlayOpenTimer = cancel
	} else {
		rec.overlayCloseTimer = cancel
	}
}

func (a *Adapter) bindOverlayHover(rec *NodeRecord, el ui.Element, panel bool) {
	if overlayTriggerMode(rec) != "hover" {
		return
	}
	el.OnHover(func(in bool) {
		if rec.disposed {
			return
		}
		if in {
			a.cancelOverlayCloseTimer(rec)
			if panel || rec.disabled().Peek() || rec.open().Peek() {
				return
			}
			a.scheduleOverlayTimer(rec, true, overlayMillis(rec, "hoverDelay", 0))
			return
		}
		a.cancelOverlayOpenTimer(rec)
		if !rec.open().Peek() {
			return
		}
		delay := overlayMillis(rec, "leaveDelay", 100)
		if safe, ms := overlaySafeHover(rec); safe {
			if d := time.Duration(ms * float64(time.Millisecond)); d > delay {
				delay = d
			}
		}
		a.scheduleOverlayTimer(rec, false, delay)
	})
}

func (a *Adapter) closeOverlayChildren(rec *NodeRecord) {
	for _, id := range rec.overlayChildren {
		child := a.nodes[id]
		if child == nil || child.disposed {
			continue
		}
		if child.open().Peek() {
			a.setOverlayOpen(child, false)
		}
	}
}

func (a *Adapter) notifyOverlayWaiters(rec *NodeRecord) {
	if len(rec.overlayWaiters) == 0 {
		return
	}
	waiters := rec.overlayWaiters
	rec.overlayWaiters = nil
	for _, id := range waiters {
		w := a.nodes[id]
		if w == nil || w.disposed {
			continue
		}
		sig := w.overlayAnchorVersion()
		sig.Set(sig.Peek() + 1)
	}
}

func (a *Adapter) setupOverlayWatchers(rec *NodeRecord) {
	rec.disposers = append(rec.disposers, func() { a.cancelOverlayTimers(rec) })
	ui.Watch(rec.open().Get, func(open, prev bool) {
		if rec.disposed {
			return
		}
		if open {
			a.cancelOverlayCloseTimer(rec)
			return
		}
		a.cancelOverlayOpenTimer(rec)
		if prev {
			a.closeOverlayChildren(rec)
		}
	})
	if overlayPropBool(rec, "closeOnResize") {
		var last ui.Size
		ui.Watch(ui.Current().Size().Get, func(sz, _ ui.Size) {
			if rec.disposed {
				return
			}
			if last.Width > 0 && (sz.Width != last.Width || sz.Height != last.Height) && rec.open().Peek() {
				a.setOverlayOpen(rec, false)
			}
			last = sz
		})
	}
}

func (a *Adapter) overlayTriggerRecords(rec *NodeRecord) []*NodeRecord {
	var out []*NodeRecord
	for _, id := range rec.children().Peek() {
		ch := a.nodes[id]
		if ch != nil && !ch.disposed && ch.Type == "OverlayTrigger" {
			out = append(out, ch)
		}
	}
	return out
}

func (a *Adapter) buildOverlayTextAnchor(rec *NodeRecord) ui.Element {
	anchorText := func() string {
		if v := rec.anchor().Get(); v != "" {
			return v
		}
		if v := propStringAny(rec.props["anchor"]); v != "" {
			return v
		}
		if v := rec.label().Get(); v != "" {
			return v
		}
		return "Open"
	}
	var anchor ui.Element
	if rec.Type == "Popover" {
		anchor = ui.Button(anchorText).Label(anchorText)
	} else {
		anchor = ui.ButtonBase().Label(anchorText).Children(func() { ui.Text(anchorText) })
	}
	if _, ok := rec.props["anchorStyle"]; ok {
		anchor = anchor.Style(a.styleSignalAttr(rec.anchorStyleID()))
	}
	mode := overlayTriggerMode(rec)
	if mode == "click" {
		anchor = anchor.OnClick(func() { a.toggleOverlay(rec) })
	}
	if mode == "hover" {
		a.bindOverlayHover(rec, anchor, false)
	}
	if overlayPropBool(rec, "closeOnScroll") {
		anchor = anchor.OnScroll(func(ui.ScrollEvent) bool {
			a.setOverlayOpen(rec, false)
			return false
		})
	}
	return anchor
}

// buildOverlayAnchor builds the trigger slot or resolves an arbitrary anchor
// reference. ok is false when a referenced anchor has not been built yet; the
// caller then waits on the anchor-version signal and retries.
func (a *Adapter) buildOverlayAnchor(rec *NodeRecord) (ui.Element, bool) {
	if triggers := a.overlayTriggerRecords(rec); len(triggers) > 0 {
		var first ui.Element
		for _, trig := range triggers {
			trig.overlayToggleID = rec.ID
			el := a.buildNode(trig)
			if !first.Valid() {
				first = el
			}
		}
		if _, ok := rec.props["anchorStyle"]; ok && first.Valid() {
			first = first.Style(a.styleSignalAttr(rec.anchorStyleID()))
		}
		if overlayTriggerMode(rec) == "hover" && first.Valid() {
			a.bindOverlayHover(rec, first, false)
		}
		if overlayPropBool(rec, "closeOnScroll") && first.Valid() {
			first = first.OnScroll(func(ui.ScrollEvent) bool {
				a.setOverlayOpen(rec, false)
				return false
			})
		}
		return first, true
	}
	if raw, has := rec.props["anchor"]; has {
		if str, ok := raw.(string); ok {
			if rec.Type != "Overlay" || str != "" {
				return a.buildOverlayTextAnchor(rec), true
			}
		} else if id, err := decodeNodeRefID(raw); err == nil && id != 0 {
			if el, ok := a.resolveElement(id); ok {
				if overlayPropBool(rec, "closeOnScroll") {
					el = el.OnScroll(func(ui.ScrollEvent) bool {
						a.setOverlayOpen(rec, false)
						return false
					})
				}
				return el, true
			}
			if target := a.nodes[id]; target != nil && target.ID != rec.ID {
				target.overlayWaiters = appendUniqueID(target.overlayWaiters, rec.ID)
			}
			return ui.Element{}, false
		}
	}
	return ui.Box().Style(s.Of(s.Width(0), s.Height(0))), true
}

func (a *Adapter) overlayHasBackdrop(rec *NodeRecord) bool {
	if _, ok := rec.props["backdropStyle"]; ok {
		return true
	}
	switch v := rec.props["backdrop"].(type) {
	case bool:
		return v
	case string:
		return v != ""
	}
	return false
}

func (a *Adapter) overlayScrimStyle(rec *NodeRecord) s.Attr {
	base := s.Of(s.Width(s.Fill), s.Height(s.Fill))
	if _, ok := rec.props["backdropStyle"]; ok {
		return s.Of(base, a.styleSignalAttr(rec.backdropStyleID()))
	}
	if str, ok := rec.props["backdrop"].(string); ok {
		if c, err := resolveColor(str); err == nil {
			return s.Of(base, s.Background(c))
		}
	}
	return s.Of(base, s.Background(s.RGBA(0, 0, 0, 0.32)))
}

func (a *Adapter) overlayBackdrop(rec *NodeRecord, backdrop ui.Element, modal bool) ui.Element {
	if _, ok := rec.props["backdropStyle"]; ok {
		return backdrop.Style(a.styleSignalAttr(rec.backdropStyleID()))
	}
	if raw, ok := rec.props["backdrop"]; ok {
		switch v := raw.(type) {
		case bool:
			if !v {
				return backdrop
			}
			return backdrop.Style(s.Of(s.Background(s.RGBA(0, 0, 0, 0.32)), s.Padding(16)))
		case string:
			if c, err := resolveColor(v); err == nil {
				return backdrop.Style(s.Of(s.Background(c), s.Padding(16)))
			}
		}
	}
	if modal {
		return backdrop.Style(s.Of(s.Background(s.RGBA(0, 0, 0, 0.32)), s.Padding(16)))
	}
	return backdrop
}

func defaultOverlayPanelStyle() s.Attr {
	return s.Of(
		s.Padding(8), s.Radius(8),
		s.Background(s.Palette.Surface),
		s.BorderWidth(1), s.BorderColor(s.Palette.Border),
		s.Shadow(s.BoxShadow{Y: 4, Blur: 12, Color: s.RGBA(0, 0, 0, 0.16)}),
	)
}

func (a *Adapter) overlayPanel(rec *NodeRecord, panel ui.Element, anchor ui.Element, modal bool) ui.Element {
	panel = a.panelCommon(rec, panel)
	if rec.Type == "Overlay" {
		if _, hasStyle := rec.props["style"]; !hasStyle {
			panel = panel.Style(defaultOverlayPanelStyle())
		}
	}
	if raw, ok := rec.props["motion"]; ok {
		if attr, err := compileOverlayMotion(raw); err == nil {
			panel = panel.Style(attr)
		}
	}
	if overlayPropBool(rec, "autoFocus") && !modal {
		panel = panel.TabStop(false).AutoFocus()
	}
	if raw, ok := rec.props["arrow"]; ok {
		if arrow, err := parseOverlayArrow(raw); err == nil && arrow.enabled {
			panel = a.applyOverlayArrow(rec, panel, anchor, arrow)
		}
	}
	if overlayPropBool(rec, "closeOnScroll") {
		panel = panel.OnScroll(func(ui.ScrollEvent) bool {
			a.setOverlayOpen(rec, false)
			return false
		})
	}
	if overlayTriggerMode(rec) == "hover" {
		a.bindOverlayHover(rec, panel, true)
	}
	rec.overlayPanel = panel
	return panel
}

func (a *Adapter) buildOverlayPanelChildren(rec *NodeRecord) {
	buildOne := func(id uint32) {
		ch := a.nodes[id]
		if ch == nil || ch.disposed || ch.Type == "OverlayTrigger" {
			return
		}
		a.buildNode(ch)
	}
	if rec.dyn("children") {
		ui.For(rec.children(), func(id uint32) uint32 { return id }, buildOne)
		return
	}
	for _, id := range rec.children().Peek() {
		buildOne(id)
	}
}

func (a *Adapter) buildOverlayLayer(rec *NodeRecord, anchor ui.Element) {
	open := rec.open()
	modal := overlayPropBool(rec, "modal") || overlayPropBool(rec, "focusTrap")
	if modal {
		dismissOutside := true
		if raw, ok := rec.props["dismissOnOutside"]; ok {
			dismissOutside = propBoolAny(raw)
		}
		ui.DialogBase(open, func(backdrop, panel ui.Element) {
			backdrop = a.overlayBackdrop(rec, backdrop, true)
			if !dismissOutside {
				// Like the reference AlertDialog, a backdrop press is absorbed by
				// the backdrop itself: the modal layer does not dismiss on outside
				// presses, and the full-window backdrop stays exposed to assistive
				// technology as a named-less group.
				backdrop = backdrop.OnPointer(func(ui.PointerEvent) {})
			}
			panel = a.overlayPanel(rec, panel, anchor, true)
			a.buildOverlayPanelChildren(rec)
		})
		return
	}
	if a.overlayHasBackdrop(rec) {
		// Created before the popover layer so the scrim sits below the panel.
		ui.Show(open.Get, func() {
			ui.Overlay(func() {
				ui.Box().Style(a.overlayScrimStyle(rec)).OnClick(func() {
					a.setOverlayOpen(rec, false)
				})
			})
		})
	}
	panelFn := func(panel ui.Element) {
		panel = a.overlayPanel(rec, panel, anchor, false)
		// Panel content hides at once when the layer closes, leaving only the
		// panel shell to run its Exit motion (reference MyGo layers retire
		// direct children before the shell fades out).
		content := ui.Column().Style(
			a.overlayContentLayoutStyle(rec),
			s.Of(
				s.Width(s.Fill),
				// Content retires at once on close (1ms opacity exit, gone by the
				// first frame) while the panel shell runs its Exit motion, matching
				// reference layers that drop direct children before fading the shell.
				ui.Animate(&ui.Transition{
					Animation:    ui.Animation{Duration: time.Millisecond, Ease: ui.Linear},
					ExitDuration: time.Millisecond, ExitEase: ui.Linear, Opacity: true,
				}),
				s.Exit(s.Opacity(0)),
			),
		)
		content.Children(func() {
			a.buildOverlayPanelChildren(rec)
		})
	}
	placements := overlayPlacements(rec)
	if rec.Type == "Popover" {
		ui.Popover(anchor, open, panelFn, placements...)
	} else {
		ui.PopoverBase(anchor, open, panelFn, placements...)
	}
}

func (a *Adapter) buildOverlayTriggerNode(rec *NodeRecord, children func()) ui.Element {
	// The trigger slot wrapper must hug its content so the native layer
	// anchors to the trigger element's own bounds instead of stretching.
	// The wrapper is presentational: the trigger slot's own control carries
	// the role/name/expanded state, so hide the wrapper from accessibility.
	el := ui.Box().Style(s.Of(s.Width(s.Fit), s.Height(s.Fit))).Role(ui.RoleNone)
	// For hover/manual overlays the wrapper only exists to anchor the panel;
	// attaching a clickable wrapper would absorb a cold click aimed at the
	// trigger control (which owns its own handler).
	toggleID := a.overlayToggleFor(rec)
	if _, hasClick := rec.events[nativeEventClick]; hasClick {
		el = a.click(rec, el)
	} else if toggleID != 0 {
		if host := a.nodes[toggleID]; host != nil && overlayTriggerMode(host) == "click" {
			el = a.click(rec, el)
		}
	}
	el = a.common(rec, el)
	el.Children(children)
	return el
}

func (a *Adapter) buildOverlayNode(rec *NodeRecord) ui.Element {
	a.watchOpenChange(rec)
	if parent := a.parentOverlay(rec); parent != nil {
		parent.overlayChildren = appendUniqueID(parent.overlayChildren, rec.ID)
	}
	a.setupOverlayWatchers(rec)
	wrapper := ui.Box().Role(ui.RoleNone).
		Disabled(func() bool { return rec.disabled().Get() }).
		Hidden(func() bool { return rec.hidden().Get() })
	wrapper.Children(func() {
		if anchor, ok := a.buildOverlayAnchor(rec); ok {
			a.buildOverlayLayer(rec, anchor)
			return
		}
		ui.DynamicOn(func() uint32 { return rec.overlayAnchorVersion().Get() }, func(_ uint32) {
			if anchor, ok := a.buildOverlayAnchor(rec); ok {
				a.buildOverlayLayer(rec, anchor)
			}
		})
	})
	return wrapper
}
