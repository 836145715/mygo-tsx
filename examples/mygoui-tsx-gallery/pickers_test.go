package main

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

func TestComponentLabPickerPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("calendar: 2026-12-15") }, "calendar mount")
		if _, ok := tt.AccessByRole(ui.RoleButton, "December 16, 2026"); !ok {
			t.Fatalf("calendar day button missing; access=%v", tt.AccessAll())
		}
		clickRole(t, tt, ins, ui.RoleButton, "December 15, 2026")
		tt.Key(0, ui.KeyRight)
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("calendar: 2026-12-16") }, "calendar arrow+enter select")
		clickRole(t, tt, ins, ui.RoleButton, "Next month")
		waitGallery(t, tt, ins, func() bool { return tt.HasText("January 2027") }, "calendar next month")
		closeLabPage(t, ins, tt)
	})

	t.Run("range-calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "range-calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 2026-12-10 → 2026-12-14") }, "range mount")
		clickRole(t, tt, ins, ui.RoleButton, "December 12, 2026")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "December 12, 2026")
			return ok && info.Checked
		}, "range first pick preview")
		if !tt.HasExactText("range: 2026-12-10 → 2026-12-14") {
			t.Fatalf("first pick must not commit the external range; texts=%q", tt.Texts())
		}
		clickRole(t, tt, ins, ui.RoleButton, "December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 2026-12-12 → 2026-12-16") }, "range complete")
		closeLabPage(t, ins, tt)
	})

	t.Run("date-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "date-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / closed") }, "date-picker mount")
		clickRole(t, tt, ins, ui.RolePopUpButton, "Publish date")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / open") }, "date-picker open")
		clickRole(t, tt, ins, ui.RoleButton, "December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-16 / closed") }, "date-picker select closes")
		closeLabPage(t, ins, tt)
	})

	t.Run("date-range-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "date-range-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / closed") }, "date-range-picker mount")
		clickRole(t, tt, ins, ui.RolePopUpButton, "Report dates")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / open") }, "date-range-picker open")
		clickRole(t, tt, ins, ui.RoleButton, "December 12, 2026")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "December 12, 2026")
			return ok && info.Checked
		}, "date-range-picker first pick preview")
		if !tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / open") {
			t.Fatalf("date-range-picker first pick must not commit; texts=%q", tt.Texts())
		}
		clickRole(t, tt, ins, ui.RoleButton, "December 15, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-12 → 2026-12-15 / closed") }, "date-range-picker complete")
		closeLabPage(t, ins, tt)
	})

	t.Run("time-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "time-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 09:30:00 (12h, seconds)") }, "time-picker mount")
		clickRole(t, tt, ins, ui.RoleStepper, "Meeting time hours")
		tt.Key(0, ui.KeyUp)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 10:30:00 (12h, seconds)") }, "time-picker hour up")
		clickRole(t, tt, ins, ui.RoleStepper, "Meeting time AM/PM")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 22:30:00 (12h, seconds)") }, "time-picker period toggle")
		clickRole(t, tt, ins, ui.RoleStepper, "Meeting time minutes")
		tt.Key(0, ui.KeyPageUp)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 22:35:00 (12h, seconds)") }, "time-picker pageup")
		closeLabPage(t, ins, tt)
	})

	t.Run("color-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "color-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #4976df") }, "color-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Swatch #19a686")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #19a686") }, "color-picker swatch")
		slider, ok := tt.AccessByRole(ui.RoleSlider, "Alpha")
		if !ok {
			t.Fatalf("alpha slider missing; access=%v", tt.AccessAll())
		}
		tt.ClickAt(slider.Bounds.Center())
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("color-picker: #19a686") }, "color-picker alpha keyboard")
		closeLabPage(t, ins, tt)
	})

	t.Run("color-well", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "color-well")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / closed") }, "color-well mount")
		clickRole(t, tt, ins, ui.RoleColorWell, "Badge tint")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / open") }, "color-well open")
		clickRole(t, tt, ins, ui.RoleButton, "Swatch #ef4444")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #ef4444 / open") }, "color-well swatch")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #ef4444 / closed") }, "color-well escape")
		closeLabPage(t, ins, tt)
	})
}

func TestGalleryPickerPages(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "gallery picker mount")

	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatalf("Focus Headless filter: %v", err)
	}
	tt.Type("Calendar")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-calendar")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered Headless calendar")
	if err := tt.Click("nav-calendar"); err != nil {
		t.Fatalf("click nav-calendar: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Pick a single date from a keyboard-navigable month grid.") &&
			tt.HasExactText("calendar: 2026-12-15")
	}, "Headless calendar page")
	clickRole(t, tt, ins, ui.RoleButton, "December 16, 2026")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("calendar: 2026-12-16") }, "Headless calendar select")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("Clear Headless filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-input")
		return ok
	}, "Headless filter cleared")

	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("Click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset for pickers")
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter: %v", err)
	}
	tt.Type("Color picker")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-color-picker")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered UIArc color picker")
	if err := tt.Click("nav-color-picker"); err != nil {
		t.Fatalf("click nav-color-picker: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("2D saturation/brightness canvas, circular hue/alpha thumbs, hex editor, and curated swatch presets.") &&
			tt.HasExactText("color-picker: #3b82f6")
	}, "UIArc color picker page")
	clickRole(t, tt, ins, ui.RoleButton, "Green")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #22c55e") }, "UIArc color picker swatch")
}

func TestComponentLabUIArcPickerPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc-calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Selected: Mon, Dec 14, 2026") }, "uiarc calendar mount")
		saveGalleryPng(t, tt, "uiarc-calendar-light.png")
		clickRole(t, tt, ins, ui.RoleButton, "December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Selected: Wed, Dec 16, 2026") }, "uiarc calendar select")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-range-calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-range-calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Range: Dec 14 → Dec 20, 2026") }, "uiarc range mount")
		clickRole(t, tt, ins, ui.RoleButton, "December 12, 2026")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "December 12, 2026")
			return ok && info.Checked
		}, "uiarc range first pick preview")
		if !tt.HasExactText("Range: Dec 14 → Dec 20, 2026") {
			t.Fatalf("uiarc range first pick must not commit; texts=%q", tt.Texts())
		}
		clickRole(t, tt, ins, ui.RoleButton, "December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Range: Dec 12 → Dec 16, 2026") }, "uiarc range complete")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-date-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-date-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Committed: 2026-12-14") }, "uiarc date-picker mount")
		saveGalleryPng(t, tt, "uiarc-date-picker-closed-light.png")
		clickRole(t, tt, ins, ui.RolePopUpButton, "Target date")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTable, "December 2026")
			return ok
		}, "uiarc date-picker open")
		saveGalleryPng(t, tt, "uiarc-date-picker-open-light.png")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTable, "December 2026")
			return !ok
		}, "uiarc date-picker escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-date-range-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-date-range-picker")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RolePopUpButton, "Reporting window")
			return ok
		}, "uiarc date-range-picker mount")
		clickRole(t, tt, ins, ui.RolePopUpButton, "Reporting window")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleGroup, "December 2026\u2009–\u2009January 2027")
			return ok
		}, "uiarc date-range-picker open")
		saveGalleryPng(t, tt, "uiarc-date-range-picker-open-light.png")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-time-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-time-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("10:30") }, "uiarc time-picker mount")
		clickRole(t, tt, ins, ui.RoleStepper, "Publish time hours")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("09:30") }, "uiarc time-picker hour down")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-color-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #3b82f6") }, "uiarc color-picker mount")
		saveGalleryPng(t, tt, "uiarc-color-picker-light.png")
		clickRole(t, tt, ins, ui.RoleButton, "Green")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #22c55e") }, "uiarc color-picker swatch")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-color-well", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-well")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #10b981 / #7747ff") }, "uiarc color-well mount")
		clickRole(t, tt, ins, ui.RoleColorWell, "Status tint")
		waitGallery(t, tt, ins, func() bool { _, ok := tt.AccessByRole(ui.RoleSlider, "Saturation"); return ok }, "uiarc color-well open")
		saveGalleryPng(t, tt, "uiarc-color-well-open-light.png")
		closeLabPage(t, ins, tt)
	})
}

func TestPickerReferenceGeometryAndOverlay(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("calendar-300-card-38-cells", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Selected: Mon, Dec 14, 2026") }, "calendar mount")
		tt.Advance(300 * time.Millisecond)
		tt.Frame()
		root, ok := tt.AccessByRole(ui.RoleTable, "Release calendar")
		if !ok {
			t.Fatalf("calendar table root missing; all=%v", tt.AccessAll())
		}
		if root.Bounds.W < 299 || root.Bounds.W > 301 {
			t.Fatalf("calendar card width = %v, want ~300", root.Bounds.W)
		}
		day, ok := tt.AccessByRole(ui.RoleButton, "December 16, 2026")
		if !ok {
			t.Fatalf("day button missing; all=%v", tt.AccessAll())
		}
		if day.Bounds.W < 35 || day.Bounds.W > 36.5 || day.Bounds.H < 35 || day.Bounds.H > 36.5 {
			t.Fatalf("day disc bounds = %+v, want ~36x36", day.Bounds)
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("date-picker-266-bare-overlay", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-date-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Committed: 2026-12-14") }, "date-picker mount")
		clickRole(t, tt, ins, ui.RolePopUpButton, "Target date")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTable, "December 2026")
			return ok
		}, "date-picker open")
		tt.Advance(300 * time.Millisecond)
		tt.Frame()
		cal, ok := tt.AccessByRole(ui.RoleTable, "December 2026")
		if !ok {
			t.Fatalf("date picker calendar missing; all=%v", tt.AccessAll())
		}
		if cal.Bounds.W < 265 || cal.Bounds.W > 267 {
			t.Fatalf("bare calendar width = %v, want ~266", cal.Bounds.W)
		}
		day, ok := tt.AccessByRole(ui.RoleButton, "December 16, 2026")
		if !ok || day.Bounds.W < 35 || day.Bounds.W > 36.5 {
			t.Fatalf("popup day disc = %+v ok=%v, want ~36", day.Bounds, ok)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); !ok {
			t.Fatalf("Clear footer action missing; all=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Today"); !ok {
			t.Fatalf("Today footer action missing; all=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("range-picker-552-two-month-presets", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-date-range-picker")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RolePopUpButton, "Reporting window")
			return ok
		}, "range picker mount")
		clickRole(t, tt, ins, ui.RolePopUpButton, "Reporting window")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleGroup, "December 2026\u2009–\u2009January 2027")
			return ok
		}, "range picker open")
		tt.Advance(300 * time.Millisecond)
		tt.Frame()
		cal, ok := tt.AccessByRole(ui.RoleGroup, "December 2026\u2009–\u2009January 2027")
		if !ok {
			t.Fatalf("range calendar missing; all=%v", tt.AccessAll())
		}
		// The 600px lab host shrinks the popup; verify both months and 14
		// weekday headers are present (the unconstrained width is 552).
		if cal.Bounds.W < 430 {
			t.Fatalf("two-month range width = %v, want two months side by side", cal.Bounds.W)
		}
		headers := 0
		for _, info := range tt.AccessAll() {
			if info.Role == ui.RoleColumnHeader {
				headers++
			}
		}
		if headers != 14 {
			t.Fatalf("two-month range weekday headers = %d, want 14", headers)
		}
		if !tt.HasExactText("January 2027") {
			t.Fatalf("second month title missing; texts=%v", tt.Texts())
		}
		for _, name := range []string{"Last 7 days", "Last 30 days", "This month"} {
			if _, ok := tt.AccessByRole(ui.RoleButton, name); !ok {
				t.Fatalf("preset %q missing; all=%v", name, tt.AccessAll())
			}
		}
		if !tt.HasExactText("15 days") {
			t.Fatalf("range day count missing; texts=%v", tt.Texts())
		}
		if err := tt.Click("Last 7 days"); err != nil {
			t.Fatalf("click preset: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleGroup, "December 2026\u2009–\u2009January 2027")
			return !ok
		}, "preset closes popup")
		closeLabPage(t, ins, tt)
	})

	t.Run("color-picker-draw-sliders-2x6", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #3b82f6") }, "color picker mount")
		tt.Advance(300 * time.Millisecond)
		tt.Frame()
		sv, ok := tt.AccessByRole(ui.RoleSlider, "Saturation")
		if !ok {
			t.Fatalf("SV area missing; all=%v", tt.AccessAll())
		}
		if sv.Bounds.H < 155 || sv.Bounds.H > 157 {
			t.Fatalf("SV area height = %v, want 156", sv.Bounds.H)
		}
		hue, ok := tt.AccessByRole(ui.RoleSlider, "Hue")
		if !ok || hue.Bounds.H < 19.5 || hue.Bounds.H > 20.5 {
			t.Fatalf("Hue slider = %+v ok=%v, want h20", hue.Bounds, ok)
		}
		op, ok := tt.AccessByRole(ui.RoleSlider, "Opacity")
		if !ok || op.Bounds.H < 19.5 || op.Bounds.H > 20.5 {
			t.Fatalf("Opacity slider = %+v ok=%v, want h20", op.Bounds, ok)
		}
		for _, name := range []string{"Red", "Orange", "Amber", "Green", "Teal", "Blue", "Indigo", "Violet", "Rose", "Brown", "Slate", "Black"} {
			sw, ok := tt.AccessByRole(ui.RoleButton, name)
			if !ok {
				t.Fatalf("swatch %q missing; all=%v", name, tt.AccessAll())
			}
			if sw.Bounds.W < 27.5 || sw.Bounds.W > 28.5 {
				t.Fatalf("swatch %q size = %+v, want 28", name, sw.Bounds)
			}
		}
		closeLabPage(t, ins, tt)
	})
}
