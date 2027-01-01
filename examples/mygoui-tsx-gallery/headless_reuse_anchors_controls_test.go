package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
	mygotsx "mygotsx"
)

// Tier L2 reuse-anchor regressions for the eight Headless controls pages that
// reuse already-covered UIArc/Headless controls (no new L3 image baselines):
// button, checkbox, checkbox-group, switch, toggle, toggle-group, radio-group
// and slider. These page-level tests assert roles, names, states, bounds,
// keyboard focus/activation and the page state text without screenshots.

func reuseAnchorAccess(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("missing role=%v name=%q; access=%+v", role, name, tt.AccessAll())
	}
	return info
}

func reuseAnchorBounds(t *testing.T, what string, r ui.Rect, w, h float32) {
	t.Helper()
	if r.W < w || r.H < h {
		t.Fatalf("%s bounds = %+v, want at least %.0fx%.0f", what, r, w, h)
	}
	if r.X < 0 || r.Y < 0 || r.X+r.W > 600 || r.Y+r.H > 420 {
		t.Fatalf("%s bounds = %+v outside 600x420 lab stage", what, r)
	}
}

func reuseAnchorWaitState(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, text, what string, extra func() bool) {
	t.Helper()
	waitGallery(t, tt, ins, func() bool {
		if !tt.HasExactText(text) {
			return false
		}
		return extra == nil || extra()
	}, what)
}

func TestHeadlessReuseAnchorsControls(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("button", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "button")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "button mount")
		save := reuseAnchorAccess(t, tt, ui.RoleButton, "Save draft")
		if save.Disabled || !save.Focusable {
			t.Fatalf("Save draft should be enabled and focusable: %+v", save)
		}
		reuseAnchorBounds(t, "button Save draft", save.Bounds, 110, 36)
		undo := reuseAnchorAccess(t, tt, ui.RoleButton, "Undo")
		if undo.Disabled || !undo.Focusable {
			t.Fatalf("Undo should be enabled and focusable: %+v", undo)
		}
		reuseAnchorBounds(t, "button Undo", undo.Bounds, 80, 36)

		// Enter activates Save draft, swaps the label and disables it.
		if err := tt.Focus("Save draft"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Save draft") {
			t.Fatalf("Save draft should hold focus after Focus")
		}
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "saved: yes", "button Enter", func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Saved")
			return ok && info.Disabled
		})
		saved := reuseAnchorAccess(t, tt, ui.RoleButton, "Saved")
		if saved.Checked || saved.Mixed || saved.Focusable {
			t.Fatalf("Saved button state = %+v, want disabled and out of focus order", saved)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Save draft"); ok {
			t.Fatalf("old Save draft label should be replaced by Saved")
		}

		// Disabled Saved ignores pointer activation.
		tt.ClickAt(saved.Bounds.Center())
		tt.Frame()
		if !tt.HasExactText("saved: yes") {
			t.Fatalf("disabled Saved changed page state: %q", tt.Texts())
		}
		if info, ok := tt.AccessByRole(ui.RoleButton, "Saved"); !ok || !info.Disabled {
			t.Fatalf("Saved should remain disabled after click: %+v ok=%v", info, ok)
		}

		// Undo restores Save draft via Space, then Space saves and Enter undoes.
		if err := tt.Focus("Undo"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "saved: no", "button Undo Space", func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Save draft")
			return ok && !info.Disabled
		})
		if _, ok := tt.AccessByRole(ui.RoleButton, "Saved"); ok {
			t.Fatalf("Undo should restore Save draft label")
		}
		reuseAnchorBounds(t, "button restored Save draft", reuseAnchorAccess(t, tt, ui.RoleButton, "Save draft").Bounds, 110, 36)

		if err := tt.Focus("Save draft"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "saved: yes", "button Space", func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Saved")
			return ok && info.Disabled
		})
		if err := tt.Focus("Undo"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "saved: no", "button Undo Enter", nil)
		closeLabPage(t, ins, tt)
	})

	t.Run("checkbox", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "checkbox")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("checkbox: on") && tt.HasExactText("tri-state: mixed")
		}, "checkbox mount")

		binary := reuseAnchorAccess(t, tt, ui.RoleCheckBox, "Include attachments")
		if !binary.Checked || binary.Mixed || binary.Disabled || !binary.Focusable {
			t.Fatalf("Include attachments initial ARIA = %+v", binary)
		}
		reuseAnchorBounds(t, "checkbox Include attachments", binary.Bounds, 80, 24)

		// Tri-state starts mixed (aria-checked=mixed, not checked).
		tri := reuseAnchorAccess(t, tt, ui.RoleCheckBox, "Partial selection")
		if !tri.Mixed || tri.Checked || tri.Disabled || !tri.Focusable {
			t.Fatalf("Partial selection initial ARIA = %+v", tri)
		}
		reuseAnchorBounds(t, "checkbox Partial selection", tri.Bounds, 80, 24)
		if _, ok := tt.Find("checkbox-box"); !ok {
			t.Fatalf("checkbox-box mark missing")
		}
		if _, ok := tt.Find("tristate-box"); !ok {
			t.Fatalf("tristate-box mark missing")
		}

		// Binary keyboard: Space off, Enter on.
		if err := tt.Focus("Include attachments"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Include attachments") {
			t.Fatalf("Include attachments should hold focus")
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "checkbox: off", "checkbox Space off", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Include attachments")
			return ok && !info.Checked && !info.Mixed
		})
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "checkbox: on", "checkbox Enter on", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Include attachments")
			return ok && info.Checked && !info.Mixed
		})

		// Tri-state: mixed -> on via Space, on -> off via Space, off -> on via Enter.
		if err := tt.Focus("Partial selection"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Partial selection") {
			t.Fatalf("Partial selection should hold focus")
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "tri-state: on", "tri-state mixed to on", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Partial selection")
			return ok && info.Checked && !info.Mixed
		})
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "tri-state: off", "tri-state on to off", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Partial selection")
			return ok && !info.Checked && !info.Mixed
		})
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "tri-state: on", "tri-state off to on", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Partial selection")
			return ok && info.Checked && !info.Mixed
		})
		closeLabPage(t, ins, tt)
	})

	t.Run("checkbox-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "checkbox-group")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: Photos") }, "checkbox-group mount")

		group := reuseAnchorAccess(t, tt, ui.RoleGroup, "Backup")
		if group.Disabled {
			t.Fatalf("Backup group should be enabled: %+v", group)
		}
		reuseAnchorBounds(t, "checkbox-group Backup", group.Bounds, 80, 100)
		parent := reuseAnchorAccess(t, tt, ui.RoleCheckBox, "All files")
		if !parent.Mixed || parent.Checked || parent.Disabled || !parent.Focusable {
			t.Fatalf("All files initial ARIA = %+v", parent)
		}
		reuseAnchorBounds(t, "checkbox-group All files", parent.Bounds, 80, 24)
		photos := reuseAnchorAccess(t, tt, ui.RoleCheckBox, "Photos")
		if !photos.Checked || photos.Mixed || photos.Disabled || !photos.Focusable {
			t.Fatalf("Photos initial ARIA = %+v", photos)
		}
		reuseAnchorBounds(t, "checkbox-group Photos", photos.Bounds, 80, 24)
		for _, name := range []string{"Videos", "Documents"} {
			item := reuseAnchorAccess(t, tt, ui.RoleCheckBox, name)
			if item.Checked || item.Mixed || item.Disabled || !item.Focusable {
				t.Fatalf("%s initial ARIA = %+v", name, item)
			}
		}

		// Parent Space from mixed selects all.
		if err := tt.Focus("All files"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("All files") {
			t.Fatalf("All files should hold focus")
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "selection: Photos,Videos,Documents", "checkbox-group parent all", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files")
			return ok && info.Checked && !info.Mixed
		})

		// Parent Space from all clears every item.
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "selection: (none)", "checkbox-group parent none", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files")
			if !ok || info.Checked || info.Mixed {
				return false
			}
			for _, name := range []string{"Photos", "Videos", "Documents"} {
				item, ok := tt.AccessByRole(ui.RoleCheckBox, name)
				if !ok || item.Checked {
					return false
				}
			}
			return true
		})

		// Item Space creates a mixed parent again.
		if err := tt.Focus("Photos"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Photos") {
			t.Fatalf("Photos should hold focus")
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "selection: Photos", "checkbox-group item Space", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files")
			photos, pok := tt.AccessByRole(ui.RoleCheckBox, "Photos")
			return ok && info.Mixed && !info.Checked && pok && photos.Checked
		})

		// Parent Space from mixed selects all again.
		if err := tt.Focus("All files"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "selection: Photos,Videos,Documents", "checkbox-group mixed to all", func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files")
			return ok && info.Checked && !info.Mixed
		})
		closeLabPage(t, ins, tt)
	})

	t.Run("switch", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "switch")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch mount")

		sw := reuseAnchorAccess(t, tt, ui.RoleSwitch, "Auto-save drafts")
		if !sw.Checked || sw.Mixed || sw.Disabled || !sw.Focusable {
			t.Fatalf("Auto-save drafts initial ARIA = %+v", sw)
		}
		reuseAnchorBounds(t, "switch Auto-save drafts", sw.Bounds, 80, 24)
		track, ok := tt.Find("switch-track")
		if !ok {
			t.Fatalf("switch-track missing")
		}
		reuseAnchorBounds(t, "switch-track", track, 40, 22)
		if track.W > 43 || track.H > 25 {
			t.Fatalf("switch-track bounds = %+v, want about 42x24", track)
		}

		if err := tt.Focus("Auto-save drafts"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Auto-save drafts") {
			t.Fatalf("Auto-save drafts should hold focus")
		}
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "switch: off", "switch Space off", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSwitch, "Auto-save drafts")
			return ok && !info.Checked && !info.Mixed
		})
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "switch: on", "switch Enter on", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSwitch, "Auto-save drafts")
			return ok && info.Checked && !info.Mixed
		})
		closeLabPage(t, ins, tt)
	})

	t.Run("toggle", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "toggle")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("toggle: off") }, "toggle mount")

		pin := reuseAnchorAccess(t, tt, ui.RoleToggleButton, "Pin note")
		if pin.Checked || pin.Disabled || !pin.Focusable {
			t.Fatalf("Pin note initial ARIA = %+v", pin)
		}
		reuseAnchorBounds(t, "toggle Pin note", pin.Bounds, 60, 32)
		if _, ok := tt.AccessByRole(ui.RoleButton, "Pin note"); ok {
			t.Fatalf("toggle must expose role=togglebutton, not button")
		}

		if err := tt.Focus("Pin note"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Pin note") {
			t.Fatalf("Pin note should hold focus")
		}
		// aria-pressed maps to Checked on the toggle button role.
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "toggle: on", "toggle Space on", func() bool {
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Pin note")
			return ok && info.Checked
		})
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "toggle: off", "toggle Enter off", func() bool {
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Pin note")
			return ok && !info.Checked
		})
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "toggle: on", "toggle Space on again", func() bool {
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Pin note")
			return ok && info.Checked && !info.Mixed && info.Name == "Pin note"
		})
		closeLabPage(t, ins, tt)
	})

	t.Run("toggle-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "toggle-group")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("view: none") }, "toggle-group mount")

		group := reuseAnchorAccess(t, tt, ui.RoleGroup, "Project view")
		if group.Disabled || !group.Horizontal || group.Vertical {
			t.Fatalf("Project view group ARIA = %+v, want horizontal enabled group", group)
		}
		reuseAnchorBounds(t, "toggle-group Project view", group.Bounds, 120, 24)
		for _, name := range []string{"List", "Grid", "Board"} {
			item := reuseAnchorAccess(t, tt, ui.RoleToggleButton, name)
			if item.Checked || item.Disabled || !item.Focusable {
				t.Fatalf("%s initial ARIA = %+v", name, item)
			}
			reuseAnchorBounds(t, "toggle-group "+name, item.Bounds, 40, 24)
		}

		// Roving focus moves with Arrow/Home/End without changing selection.
		if err := tt.Focus("List"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("List") {
			t.Fatalf("List should hold focus")
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		if !tt.Focused("Grid") {
			t.Fatalf("Right did not move focus to Grid; access=%+v", tt.AccessAll())
		}
		if !tt.HasExactText("view: none") {
			t.Fatalf("Arrow focus changed selection: %q", tt.Texts())
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		if !tt.Focused("Board") {
			t.Fatalf("Right did not move focus to Board")
		}
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		if !tt.Focused("List") {
			t.Fatalf("Home did not move focus to List")
		}
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		if !tt.Focused("Board") {
			t.Fatalf("End did not move focus to Board")
		}
		tt.Key(0, ui.KeyLeft)
		tt.Frame()
		if !tt.Focused("Grid") {
			t.Fatalf("Left did not move focus to Grid")
		}
		for _, name := range []string{"List", "Grid", "Board"} {
			if info := reuseAnchorAccess(t, tt, ui.RoleToggleButton, name); info.Checked {
				t.Fatalf("arrow roving should not select %s: %+v", name, info)
			}
		}

		// Space selects the focused Grid; Enter selects Board without arrow selection.
		tt.Key(0, ui.KeySpace)
		reuseAnchorWaitState(t, tt, ins, "view: Grid", "toggle-group Space Grid", func() bool {
			grid, gok := tt.AccessByRole(ui.RoleToggleButton, "Grid")
			list, lok := tt.AccessByRole(ui.RoleToggleButton, "List")
			board, bok := tt.AccessByRole(ui.RoleToggleButton, "Board")
			return gok && grid.Checked && lok && !list.Checked && bok && !board.Checked
		})
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		if !tt.Focused("Board") {
			t.Fatalf("Right did not move focus to Board after Grid")
		}
		if !tt.HasExactText("view: Grid") {
			t.Fatalf("Right changed selection before activation: %q", tt.Texts())
		}
		tt.Key(0, ui.KeyEnter)
		reuseAnchorWaitState(t, tt, ins, "view: Board", "toggle-group Enter Board", func() bool {
			board, bok := tt.AccessByRole(ui.RoleToggleButton, "Board")
			grid, gok := tt.AccessByRole(ui.RoleToggleButton, "Grid")
			return bok && board.Checked && gok && !grid.Checked
		})

		// Page uses single mode with default allowEmpty=false (reference
		// DisallowEmpty): re-activating the selected Board keeps it selected.
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			if !tt.HasExactText("view: Board") {
				return false
			}
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Board")
			return ok && info.Checked
		}, "toggle-group selected stays checked")
		closeLabPage(t, ins, tt)
	})

	t.Run("radio-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "radio-group")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: Daily digest") }, "radio-group mount")

		group := reuseAnchorAccess(t, tt, ui.RoleRadioGroup, "Email digest")
		if group.Disabled || group.Vertical {
			t.Fatalf("Email digest group ARIA = %+v, want enabled vertical-unset group", group)
		}
		reuseAnchorBounds(t, "radio-group Email digest", group.Bounds, 100, 80)
		daily := reuseAnchorAccess(t, tt, ui.RoleRadio, "Daily digest")
		if !daily.Checked || daily.Disabled || !daily.Focusable {
			t.Fatalf("Daily digest initial ARIA = %+v", daily)
		}
		reuseAnchorBounds(t, "radio-group Daily digest", daily.Bounds, 100, 24)
		weekly := reuseAnchorAccess(t, tt, ui.RoleRadio, "Weekly digest")
		none := reuseAnchorAccess(t, tt, ui.RoleRadio, "No emails")
		for _, info := range []ui.AccessInfo{weekly, none} {
			if info.Checked || info.Disabled || !info.Focusable {
				t.Fatalf("radio initial ARIA = %+v", info)
			}
			reuseAnchorBounds(t, "radio-group "+info.Name, info.Bounds, 100, 24)
		}

		if err := tt.Focus("Daily digest"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Daily digest") {
			t.Fatalf("Daily digest should hold focus")
		}
		// Arrow keys select and move focus; Home/End jump to first/last.
		tt.Key(0, ui.KeyDown)
		reuseAnchorWaitState(t, tt, ins, "digest: Weekly digest", "radio Down Weekly", func() bool {
			w, wok := tt.AccessByRole(ui.RoleRadio, "Weekly digest")
			d, dok := tt.AccessByRole(ui.RoleRadio, "Daily digest")
			return wok && w.Checked && w.Focused && dok && !d.Checked
		})
		tt.Key(0, ui.KeyDown)
		reuseAnchorWaitState(t, tt, ins, "digest: No emails", "radio Down No emails", func() bool {
			n, nok := tt.AccessByRole(ui.RoleRadio, "No emails")
			w, wok := tt.AccessByRole(ui.RoleRadio, "Weekly digest")
			return nok && n.Checked && n.Focused && wok && !w.Checked
		})
		tt.Key(0, ui.KeyUp)
		reuseAnchorWaitState(t, tt, ins, "digest: Weekly digest", "radio Up Weekly", func() bool {
			w, wok := tt.AccessByRole(ui.RoleRadio, "Weekly digest")
			n, nok := tt.AccessByRole(ui.RoleRadio, "No emails")
			return wok && w.Checked && w.Focused && nok && !n.Checked
		})
		tt.Key(0, ui.KeyHome)
		reuseAnchorWaitState(t, tt, ins, "digest: Daily digest", "radio Home Daily", func() bool {
			d, dok := tt.AccessByRole(ui.RoleRadio, "Daily digest")
			w, wok := tt.AccessByRole(ui.RoleRadio, "Weekly digest")
			return dok && d.Checked && d.Focused && wok && !w.Checked
		})
		tt.Key(0, ui.KeyEnd)
		reuseAnchorWaitState(t, tt, ins, "digest: No emails", "radio End No emails", func() bool {
			n, nok := tt.AccessByRole(ui.RoleRadio, "No emails")
			d, dok := tt.AccessByRole(ui.RoleRadio, "Daily digest")
			return nok && n.Checked && n.Focused && dok && !d.Checked
		})
		closeLabPage(t, ins, tt)
	})

	t.Run("slider", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "slider")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("65%") }, "slider mount")

		sl := reuseAnchorAccess(t, tt, ui.RoleSlider, "Volume")
		if sl.Min != 0 || sl.Max != 100 || sl.Step != 1 || sl.Now != 65 || sl.Disabled || !sl.Focusable {
			t.Fatalf("Volume initial ARIA = %+v", sl)
		}
		if sl.Value != "65%" {
			t.Fatalf("Volume value text = %q, want 65%%", sl.Value)
		}
		reuseAnchorBounds(t, "slider Volume", sl.Bounds, 80, 32)
		if !tt.HasExactText("Volume") {
			t.Fatalf("slider label text missing: %q", tt.Texts())
		}

		if err := tt.Focus("Volume"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if !tt.Focused("Volume") {
			t.Fatalf("Volume should hold focus")
		}
		tt.Key(0, ui.KeyRight)
		reuseAnchorWaitState(t, tt, ins, "66%", "slider Right", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 66 && info.Step == 1 && info.Min == 0 && info.Max == 100
		})
		tt.Key(0, ui.KeyLeft)
		reuseAnchorWaitState(t, tt, ins, "65%", "slider Left", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 65
		})
		tt.Key(0, ui.KeyUp)
		reuseAnchorWaitState(t, tt, ins, "66%", "slider Up", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 66
		})
		tt.Key(0, ui.KeyDown)
		reuseAnchorWaitState(t, tt, ins, "65%", "slider Down", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 65
		})
		tt.Key(0, ui.KeyEnd)
		reuseAnchorWaitState(t, tt, ins, "100%", "slider End", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 100 && info.Value == "100%"
		})
		tt.Key(0, ui.KeyHome)
		reuseAnchorWaitState(t, tt, ins, "0%", "slider Home", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 0 && info.Value == "0%"
		})
		tt.Key(0, ui.KeyRight)
		reuseAnchorWaitState(t, tt, ins, "1%", "slider Home plus step", func() bool {
			info, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
			return ok && info.Now == 1 && info.Step == 1 && info.Value == "1%"
		})
		closeLabPage(t, ins, tt)
	})
}
