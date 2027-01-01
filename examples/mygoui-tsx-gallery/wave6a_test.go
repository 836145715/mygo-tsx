package main

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

// Wave 6A select/multi-select interaction feedback regressions: popup-button
// triggers carry the formatted value, the popup listbox is unnamed/focusable,
// select typeahead tracks aria-selected on the focused option, and multi-select
// toggles keep values in option order.
func TestWave6ASelectFeedbackParity(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("select", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "select")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Weekly") }, "select mount")
		trigger, ok := tt.AccessByRole(ui.RolePopUpButton, "Email digest")
		if !ok {
			t.Fatalf("popup-button trigger missing; access=%v", tt.AccessAll())
		}
		if trigger.Value != "Weekly" || trigger.Expanded {
			t.Fatalf("select default trigger = %+v", trigger)
		}
		if _, ok := tt.AccessByRole(ui.RoleComboBox, "Email digest"); ok {
			t.Fatalf("select trigger must not expose combobox role")
		}
		if err := tt.Focus("Email digest"); err != nil {
			t.Fatalf("focus select trigger: %v", err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "")
			return ok
		}, "select panel open")
		tt.Advance(150 * time.Millisecond)
		tt.Frame()
		panel, ok := tt.AccessByRole(ui.RoleList, "")
		if !ok || !panel.Focusable || panel.Name != "" {
			t.Fatalf("select listbox = %+v ok=%v, want unnamed focusable list", panel, ok)
		}
		weekly, ok := tt.AccessByRole(ui.RoleListItem, "Weekly")
		if !ok || !weekly.Selected || !weekly.Focused {
			t.Fatalf("select open chosen option = %+v ok=%v", weekly, ok)
		}
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "Monthly")
			return ok && opt.Focused && opt.Selected
		}, "select arrow moves aria-selected")
		if weeklyAfter, _ := tt.AccessByRole(ui.RoleListItem, "Weekly"); weeklyAfter.Selected {
			t.Fatalf("select Weekly should no longer report selected while Monthly is focused: %+v", weeklyAfter)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Monthly") }, "select enter value")
		closed, _ := tt.AccessByRole(ui.RolePopUpButton, "Email digest")
		if closed.Value != "Monthly" || closed.Expanded || !closed.Focused {
			t.Fatalf("select after Enter = %+v", closed)
		}
		if _, ok := tt.AccessByRole(ui.RoleList, ""); ok {
			t.Fatalf("select panel should close after Enter")
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("multi-select", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "multi-select")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Photos") }, "multi-select mount")
		trigger, ok := tt.AccessByRole(ui.RolePopUpButton, "Media")
		if !ok {
			t.Fatalf("multi-select popup-button trigger missing; access=%v", tt.AccessAll())
		}
		if trigger.Value != "Photos" || trigger.Expanded {
			t.Fatalf("multi-select default trigger = %+v", trigger)
		}
		if err := tt.Focus("Media"); err != nil {
			t.Fatalf("focus multi-select trigger: %v", err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "")
			return ok
		}, "multi-select panel open")
		tt.Advance(150 * time.Millisecond)
		tt.Frame()
		panel, ok := tt.AccessByRole(ui.RoleList, "")
		if !ok || !panel.Focusable || panel.Name != "" {
			t.Fatalf("multi-select listbox = %+v ok=%v, want unnamed focusable list", panel, ok)
		}
		photos, ok := tt.AccessByRole(ui.RoleListItem, "Photos")
		if !ok || !photos.Selected || !photos.Focused {
			t.Fatalf("multi-select open chosen option = %+v ok=%v", photos, ok)
		}
		// Toggle Documents first then Videos: stored order follows option order.
		clickRole(t, tt, ins, ui.RoleListItem, "Documents")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Photos,Documents") }, "multi-select toggle Documents")
		clickRole(t, tt, ins, ui.RoleListItem, "Videos")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Photos,Videos,Documents") }, "multi-select option order")
		after, _ := tt.AccessByRole(ui.RolePopUpButton, "Media")
		if after.Value != "Photos, Videos, Documents" || !after.Expanded {
			t.Fatalf("multi-select trigger after toggles = %+v", after)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "")
			return !ok
		}, "multi-select Escape closes")
		closeLabPage(t, ins, tt)
	})
}
