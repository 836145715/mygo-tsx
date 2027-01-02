package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Tier L2 acceptance: family-level structural / geometry / ARIA / keyboard
// assertions without any screenshots. It runs by default in normal gallery
// tests and complements the full-gallery batch diff (L1) and opt-in deep
// contact-sheet mode (L3).

func acceptAccess(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("missing role=%v name=%q; access=%+v", role, name, tt.AccessAll())
	}
	return info
}

func acceptBounds(t *testing.T, what string, r ui.Rect, w, h float32) {
	t.Helper()
	if r.W < w || r.H < h {
		t.Fatalf("%s bounds = %+v, want at least %.0fx%.0f", what, r, w, h)
	}
	if r.X < 0 || r.Y < 0 || r.X+r.W > 600 || r.Y+r.H > 420 {
		t.Fatalf("%s bounds = %+v outside 600x420 stage", what, r)
	}
}

func TestVisualAcceptanceStructuralL2(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("controls/button", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "button")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "button mount")
		btn := acceptAccess(t, tt, ui.RoleButton, "Save draft")
		acceptBounds(t, "button Save draft", btn.Bounds, 80, 36)
		if err := tt.Focus("Save draft"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: yes") }, "button Enter")
		if info := acceptAccess(t, tt, ui.RoleButton, "Saved"); !info.Disabled {
			t.Fatalf("saved button should be disabled: %+v", info)
		}
		if err := tt.Focus("Undo"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "button Undo Space")
		closeLabPage(t, ins, tt)
	})

	t.Run("controls/switch", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "switch")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch mount")
		sw := acceptAccess(t, tt, ui.RoleSwitch, "Auto-save drafts")
		if !sw.Checked || !sw.Focusable {
			t.Fatalf("switch ARIA = %+v", sw)
		}
		acceptBounds(t, "switch Auto-save drafts", sw.Bounds, 42, 24)
		if err := tt.Focus("Auto-save drafts"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: off") }, "switch Space")
		if info := acceptAccess(t, tt, ui.RoleSwitch, "Auto-save drafts"); info.Checked {
			t.Fatalf("switch Space should uncheck: %+v", info)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch Enter")
		closeLabPage(t, ins, tt)
	})

	t.Run("controls/slider", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "slider")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("65%") }, "slider mount")
		sl := acceptAccess(t, tt, ui.RoleSlider, "Volume")
		if sl.Min != 0 || sl.Max != 100 || sl.Step != 1 || sl.Now != 65 || !sl.Focusable {
			t.Fatalf("slider ARIA = %+v", sl)
		}
		acceptBounds(t, "slider Volume", sl.Bounds, 80, 36)
		if err := tt.Focus("Volume"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("66%") }, "slider Right")
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("100%") }, "slider End")
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("0%") }, "slider Home")
		closeLabPage(t, ins, tt)
	})

	t.Run("inputs/text-field", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "input")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("input: Coastal trails") }, "input mount")
		field := acceptAccess(t, tt, ui.RoleTextField, "Playlist name")
		acceptBounds(t, "text field Playlist name", field.Bounds, 60, 36)
		if err := tt.Click("Clear name"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("input: ") }, "input cleared")
		if err := tt.Focus("Playlist name"); err != nil {
			t.Fatal(err)
		}
		tt.Type("Lofi")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("input: Lofi") }, "input type")
		closeLabPage(t, ins, tt)
	})

	t.Run("overlays/dialog", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "dialog")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("dialog: closed / project: Northwind") }, "dialog mount")
		trigger := acceptAccess(t, tt, ui.RoleButton, "Rename project")
		acceptBounds(t, "dialog trigger", trigger.Bounds, 80, 30)
		tt.ClickAt(trigger.Bounds.Center())
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename project")
			return ok && tt.HasExactText("Project name")
		}, "dialog open")
		dlg := acceptAccess(t, tt, ui.RoleDialog, "Rename project")
		acceptBounds(t, "dialog Rename project", dlg.Bounds, 200, 120)
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename project")
			return !ok && tt.HasExactText("dialog: closed / project: Northwind")
		}, "dialog Escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("disclosure/tabs", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tabs")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tab: account") }, "tabs mount")
		acceptAccess(t, tt, ui.RoleTabList, "Settings sections")
		tab := acceptAccess(t, tt, ui.RoleTab, "Account")
		if !tab.Selected || !tab.Focusable {
			t.Fatalf("Account tab ARIA = %+v", tab)
		}
		acceptBounds(t, "tab Account", tab.Bounds, 50, 24)
		if err := tt.Focus("Billing"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		if !tt.Focused("Security") {
			t.Fatalf("tabs Right did not move focus to Security")
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tab: security") }, "tabs keyboard")
		if info := acceptAccess(t, tt, ui.RoleTab, "Security"); !info.Selected {
			t.Fatalf("Security tab should be selected: %+v", info)
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("disclosure/accordion", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "accordion")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("open: shipping") && tt.HasExactText("Orders leave the warehouse in 2-3 business days.")
		}, "accordion mount")
		ship := acceptAccess(t, tt, ui.RoleDisclosure, "Shipping")
		if !ship.Expanded {
			t.Fatalf("Shipping should be expanded: %+v", ship)
		}
		acceptBounds(t, "accordion Shipping", ship.Bounds, 80, 28)
		if err := tt.Focus("Warranty"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("open: warranty") && tt.HasExactText("Every device includes a two-year limited warranty.")
		}, "accordion Space")
		if info := acceptAccess(t, tt, ui.RoleDisclosure, "Warranty"); !info.Expanded {
			t.Fatalf("Warranty should be expanded: %+v", info)
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc/slider-range-stepper", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:slider")
		waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 64%") }, "uiarc slider mount")
		master := acceptAccess(t, tt, ui.RoleSlider, "Master volume")
		if master.Min != 0 || master.Max != 100 || master.Step != 1 || master.Now != 64 || master.UnclippedBounds.H != 28 {
			t.Fatalf("uiarc master slider = %+v", master)
		}
		acceptBounds(t, "uiarc Master volume", master.Bounds, 80, 28)
		if err := tt.Focus("Master volume"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 65%") }, "uiarc slider Right")
		low := acceptAccess(t, tt, ui.RoleSlider, "Price range minimum")
		high := acceptAccess(t, tt, ui.RoleSlider, "Price range maximum")
		if low.Now != 25 || high.Now != 75 || low.Step != 1 || high.Step != 1 {
			t.Fatalf("uiarc range = low %+v high %+v", low, high)
		}
		stepper := acceptAccess(t, tt, ui.RoleStepper, "Volume stepper")
		if !stepper.Focusable || stepper.Min != 0 || stepper.Max != 100 || stepper.Step != 5 || stepper.Now != 65 {
			t.Fatalf("uiarc stepper = %+v", stepper)
		}
		acceptBounds(t, "uiarc Volume stepper", stepper.Bounds, 60, 28)
		if err := tt.Focus("Volume stepper"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyUp)
		waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 70%") }, "uiarc stepper Up")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc/bar-chart", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:bar-chart")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Focus Minutes") && tt.HasExactText("Weekly distribution with mean reference line")
		}, "uiarc bar chart mount")
		group := acceptAccess(t, tt, ui.RoleGroup, "Focus Minutes")
		acceptBounds(t, "bar chart group", group.Bounds, 200, 180)
		var plot ui.Rect
		for _, info := range tt.AccessAll() {
			if info.Role == ui.RoleGroup && info.Name == "Focus Minutes" && info.Focusable {
				plot = info.Bounds
				break
			}
		}
		if plot.W < 240 || plot.H < 140 {
			t.Fatalf("bar chart plot missing/too small: %+v", plot)
		}
		if err := tt.Click("Focus Minutes"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Mon: 42 min") }, "uiarc bar chart keyboard scrub")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return !hasAnyTextContaining(tt, "42 min") }, "uiarc bar chart Escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc/image-compare", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "image-compare")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Daylight Surface") && tt.HasExactText("Midnight Surface") && tt.HasExactText("54%")
		}, "uiarc image compare mount")
		handle := acceptAccess(t, tt, ui.RoleSlider, "Before and after comparison")
		if !handle.Focusable || handle.Min != 0 || handle.Max != 100 || handle.Step != 0 || handle.Now != 54 {
			t.Fatalf("image compare handle = %+v", handle)
		}
		if handle.Bounds.W < 35 || handle.Bounds.W > 37 || handle.Bounds.H < 35 || handle.Bounds.H > 37 {
			t.Fatalf("image compare handle geometry = %+v, want 36x36", handle.Bounds)
		}
		if err := tt.Focus("Before and after comparison"); err != nil {
			t.Fatal(err)
		}
		tt.Key(ui.Shift, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("64%") }, "uiarc image compare Shift+Right")
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("0%") }, "uiarc image compare Home")
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("100%") }, "uiarc image compare End")
		closeLabPage(t, ins, tt)
	})
}
