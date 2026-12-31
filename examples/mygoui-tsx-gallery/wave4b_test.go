package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 4B interaction feedback regressions for SegmentedControl, ChipGroup
// and ButtonGroup on their Gallery lab pages (headless only).
func TestWave4BInteractionFeedback(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("segmented-control radio semantics", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "segmented-control")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("View mode") && tt.HasExactText("Metrics")
		}, "segmented mount")
		if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "View mode"); !ok {
			t.Fatalf("segmented radio group missing; access=%v", tt.AccessAll())
		}
		metrics, ok := tt.AccessByRole(ui.RoleRadio, "Metrics")
		if !ok || !metrics.Checked || metrics.Disabled {
			t.Fatalf("Metrics radio should start checked: %+v ok=%v", metrics, ok)
		}
		for _, name := range []string{"Overview", "Metrics", "Logs"} {
			if _, ok := tt.AccessByRole(ui.RoleToggleButton, name); ok {
				t.Fatalf("segmented item %q must not expose toggle button role", name)
			}
		}
		clickAccess(t, tt, ins, ui.RoleRadio, "Logs")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRadio, "Logs")
			metrics, mok := tt.AccessByRole(ui.RoleRadio, "Metrics")
			return ok && info.Checked && mok && !metrics.Checked
		}, "segmented choose Logs")
		closeLabPage(t, ins, tt)
	})

	t.Run("chip-group no reserved check cap", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "chip-group")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Capabilities") && tt.HasExactText("Keyboard nav")
		}, "chip mount")
		chip, ok := tt.AccessByRole(ui.RoleToggleButton, "Keyboard nav")
		if !ok || !chip.Checked {
			t.Fatalf("Keyboard nav chip should start checked: %+v ok=%v", chip, ok)
		}
		// Reference chip is label text + 14px horizontal padding + 1px border.
		// The removed reserved 14px check cap (+6px gap) made this ~137px.
		if chip.Bounds.W > 126 {
			t.Fatalf("chip width = %.2f, reserved check cap appears to still be present", chip.Bounds.W)
		}
		if chip.Bounds.H < 35 || chip.Bounds.H > 37 {
			t.Fatalf("chip height = %.2f, want 36", chip.Bounds.H)
		}
		clickAccess(t, tt, ins, ui.RoleToggleButton, "Virtual scroll")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Virtual scroll")
			return ok && info.Checked
		}, "chip toggle Virtual scroll")
		closeLabPage(t, ins, tt)
	})

	t.Run("button-group seams and native states", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "button-group")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Day") && tt.HasExactText("Week") && tt.HasExactText("Deploy")
		}, "button-group mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Range selector"); !ok {
			t.Fatalf("Range selector group missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Deploy group"); !ok {
			t.Fatalf("Deploy group missing; access=%v", tt.AccessAll())
		}
		day, okDay := tt.AccessByRole(ui.RoleButton, "Day")
		week, okWeek := tt.AccessByRole(ui.RoleButton, "Week")
		month, okMonth := tt.AccessByRole(ui.RoleButton, "Month")
		if !okDay || !okWeek || !okMonth {
			t.Fatalf("button-group segments missing; access=%v", tt.AccessAll())
		}
		for _, b := range []ui.AccessInfo{day, week, month} {
			if b.Disabled || !b.Focusable {
				t.Fatalf("button-group segment should be enabled/focusable: %+v", b)
			}
			if b.Bounds.H != 44 {
				t.Fatalf("button-group segment height = %.2f, want 44", b.Bounds.H)
			}
		}
		// Shared 1px seams: each next segment overlaps the previous by 1px and
		// the group is narrower than the sum of its segments.
		if overlap := day.Bounds.X + day.Bounds.W - week.Bounds.X; overlap < 0.9 || overlap > 1.1 {
			t.Fatalf("Day/Week seam overlap = %.2f, want 1", overlap)
		}
		if overlap := week.Bounds.X + week.Bounds.W - month.Bounds.X; overlap < 0.9 || overlap > 1.1 {
			t.Fatalf("Week/Month seam overlap = %.2f, want 1", overlap)
		}
		tt.MoveTo(week.Bounds.Center())
		settleAccept(tt)
		tt.Press(week.Bounds.Center(), 0)
		tt.Frame()
		tt.Release(week.Bounds.Center())
		tt.Frame()
		closeLabPage(t, ins, tt)
	})
}
