package mygo

import (
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// buildPortalNode builds a native window-level Portal layer: arbitrary
// children outside the normal flow, with optional modal focus trapping/restore
// (Element.Modal), scrim, Escape/outside dismissal and auto-focus. It is the
// generic custom-overlay foundation (popovers, sheets, command palettes and
// other non-native overlays).
func (a *Adapter) buildPortalNode(rec *NodeRecord, children func()) ui.Element {
	a.watchOpenChange(rec)
	open := rec.open()
	modal := overlayPropBool(rec, "modal")
	dismissEscape := true
	if raw, ok := rec.props["dismissOnEscape"]; ok {
		dismissEscape = propBoolAny(raw)
	}
	dismissOutside := modal
	if raw, ok := rec.props["dismissOnOutside"]; ok {
		dismissOutside = propBoolAny(raw)
	}
	autoFocus := overlayPropBool(rec, "autoFocus")
	hasBackdrop := a.overlayHasBackdrop(rec)

	dismiss := func() {
		if rec.disposed {
			return
		}
		a.setOverlayOpen(rec, false)
	}

	wrapper := ui.Box().Hidden(func() bool { return rec.hidden().Get() })
	wrapper.Children(func() {
		ui.Show(open.Get, func() {
			ui.Overlay(func() {
				stage := ui.Box().Style(s.Of(
					s.Position(s.Relative),
					s.Width(s.Fill),
					s.Height(s.Fill),
					s.Align(s.Center),
					s.Justify(s.Center),
				))
				if modal {
					stage = stage.Modal()
				} else {
					stage = stage.PassThrough(true)
				}
				if dismissEscape {
					stage = stage.OverlayShortcut(0, ui.KeyEscape, dismiss)
				}
				stage.Children(func() {
					if hasBackdrop {
						back := ui.Box().Style(s.Of(
							s.Position(s.Absolute),
							s.Top(0),
							s.Left(0),
							s.Width(s.Fill),
							s.Height(s.Fill),
						))
						back = a.overlayBackdrop(rec, back, modal)
						if dismissOutside {
							back = back.OnClick(dismiss)
						}
						_ = back
					}
					panel := ui.Box()
					panel = a.common(rec, panel)
					if modal || autoFocus {
						panel = panel.TabStop(false)
					}
					if autoFocus {
						panel = panel.AutoFocus()
					}
					if dismissOutside {
						// Covers backdrop-less portals and presses on the stage;
						// backdrop click also dismisses when a scrim is shown.
						panel = panel.OnPressOutside(dismiss)
					}
					panel.Children(children)
					_ = panel
				})
			})
		})
	})
	return wrapper
}
