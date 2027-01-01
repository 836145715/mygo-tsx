package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 9A regression coverage for modal dialog, alert-dialog, sheet and drawer
// reference parity: panel descriptions, compact geometry, checkbox stretch,
// alert-dialog outside-press blocking and programmatic focus behavior.
func TestWave9AOverlayDialogsRegression(t *testing.T) {
	h := newAcceptHarness(t)

	approx := func(got, want float32) bool {
		d := got - want
		if d < 0 {
			d = -d
		}
		return d <= 0.75
	}

	t.Run("dialog", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "dialog", "dark": false})
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Open Dialog")
			return ok
		}, "dialog mount")
		tt.ClickAt(acceptAccess(t, tt, ui.RoleButton, "Open Dialog").Bounds.Center())
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Invite collaborator")
			return ok && tt.HasExactText("olivia@uiarc.dev")
		}, "dialog open")
		settleAccept(tt)
		dlg := acceptAccess(t, tt, ui.RoleDialog, "Invite collaborator")
		if dlg.Description != "Collaborators receive read/write access to this project." {
			t.Fatalf("dialog description=%q", dlg.Description)
		}
		if !approx(dlg.Bounds.X, 8) || !approx(dlg.Bounds.Y, 94.4082) ||
			!approx(dlg.Bounds.W, 404) || !approx(dlg.Bounds.H, 231.1836) {
			t.Fatalf("compact dialog bounds=%+v", dlg.Bounds)
		}
		field := acceptAccess(t, tt, ui.RoleTextField, "Email address")
		if !approx(field.Bounds.X, 17) || !approx(field.Bounds.W, 386) {
			t.Fatalf("compact dialog body field bounds=%+v", field.Bounds)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Invite collaborator")
			return !ok
		}, "dialog Escape")
		h.close(ins, tt)
	})

	t.Run("alert-dialog", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "alert-dialog", "dark": false})
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Trigger AlertDialog")
			return ok
		}, "alert-dialog mount")
		tt.ClickAt(acceptAccess(t, tt, ui.RoleButton, "Trigger AlertDialog").Bounds.Center())
		msg := "Archived workspaces become read-only for all members."
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Archive workspace?")
			return ok && tt.HasExactText(msg)
		}, "alert-dialog open")
		settleAccept(tt)
		dlg := acceptAccess(t, tt, ui.RoleAlertDialog, "Archive workspace?")
		if dlg.Description != msg {
			t.Fatalf("alert-dialog description=%q", dlg.Description)
		}
		if !approx(dlg.Bounds.X, 8) || !approx(dlg.Bounds.Y, 110.71875) ||
			!approx(dlg.Bounds.W, 404) || !approx(dlg.Bounds.H, 138.5625) {
			t.Fatalf("compact alert-dialog bounds=%+v", dlg.Bounds)
		}
		if cancel := acceptAccess(t, tt, ui.RoleButton, "Cancel"); !cancel.Focused {
			t.Fatalf("destructive alert-dialog should focus Cancel: %+v", cancel)
		}
		var backdrop bool
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleGroup && a.Name == "" && a.Bounds.W == 420 && a.Bounds.H == 360 {
				backdrop = true
			}
		}
		if !backdrop {
			t.Fatalf("alert-dialog backdrop group missing; access=%+v", tt.AccessAll())
		}
		// Outside presses are absorbed: the alert dialog stays open.
		tt.ClickAt(ui.Point{X: 4, Y: 348})
		tt.Frame()
		tt.Frame()
		if _, ok := tt.AccessByRole(ui.RoleAlertDialog, "Archive workspace?"); !ok {
			t.Fatalf("outside press dismissed alert-dialog")
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Archive workspace?")
			return !ok
		}, "alert-dialog Escape")
		h.close(ins, tt)
	})

	t.Run("sheet", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "sheet", "dark": false})
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Open Sheet")
			return ok
		}, "sheet mount")
		tt.ClickAt(acceptAccess(t, tt, ui.RoleButton, "Open Sheet").Bounds.Center())
		desc := "Select artifacts to bundle for distribution."
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Export release bundle")
			return ok && tt.HasExactText(desc)
		}, "sheet open")
		settleAccept(tt)
		dlg := acceptAccess(t, tt, ui.RoleDialog, "Export release bundle")
		if dlg.Description != desc {
			t.Fatalf("sheet description=%q", dlg.Description)
		}
		if !approx(dlg.Bounds.X, 0) || !approx(dlg.Bounds.Y, 167.4375) ||
			!approx(dlg.Bounds.W, 420) || !approx(dlg.Bounds.H, 252.5625) {
			t.Fatalf("compact sheet bounds=%+v", dlg.Bounds)
		}
		mac := acceptAccess(t, tt, ui.RoleCheckBox, "Include macOS universal binary")
		wasm := acceptAccess(t, tt, ui.RoleCheckBox, "Include WebAssembly build")
		if !approx(mac.Bounds.X, 9) || !approx(mac.Bounds.W, 402) || !approx(mac.Bounds.Y, 267) {
			t.Fatalf("sheet checkbox row bounds=%+v", mac.Bounds)
		}
		if !approx(wasm.Bounds.X, 9) || !approx(wasm.Bounds.W, 402) || !approx(wasm.Bounds.Y, 307) {
			t.Fatalf("sheet second checkbox row bounds=%+v", wasm.Bounds)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Export release bundle")
			return !ok
		}, "sheet Escape")
		h.close(ins, tt)
	})

	t.Run("drawer", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "drawer", "dark": false})
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Right drawer")
			return ok
		}, "drawer mount")
		tt.ClickAt(acceptAccess(t, tt, ui.RoleButton, "Right drawer").Bounds.Center())
		desc := "Slide-over panel with SurfaceRaised contrast."
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Right drawer")
			return ok && tt.HasExactText(desc)
		}, "drawer right open")
		settleAccept(tt)
		dlg := acceptAccess(t, tt, ui.RoleDialog, "Right drawer")
		if dlg.Description != desc {
			t.Fatalf("drawer description=%q", dlg.Description)
		}
		if !approx(dlg.Bounds.X, 60) || !approx(dlg.Bounds.Y, 0) ||
			!approx(dlg.Bounds.W, 360) || !approx(dlg.Bounds.H, 420) {
			t.Fatalf("compact right drawer bounds=%+v", dlg.Bounds)
		}
		tt.Click("Done")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Right drawer")
			return !ok
		}, "drawer close Done")
		h.close(ins, tt)
	})
}
