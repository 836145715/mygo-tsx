package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestComponentLabPickerPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("calendar: 2026-12-15") }, "calendar mount")
		if _, ok := tt.AccessByRole(ui.RoleCell, "Wednesday, December 16, 2026"); !ok {
			t.Fatalf("calendar day cell missing; access=%v", tt.AccessAll())
		}
		clickRole(t, tt, ins, ui.RoleCell, "Tuesday, December 15, 2026")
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
		clickRole(t, tt, ins, ui.RoleCell, "Saturday, December 12, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 2026-12-12 → …") }, "range start")
		clickRole(t, tt, ins, ui.RoleCell, "Wednesday, December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 2026-12-12 → 2026-12-16") }, "range complete")
		closeLabPage(t, ins, tt)
	})

	t.Run("date-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "date-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / closed") }, "date-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Dec 15, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / open") }, "date-picker open")
		clickRole(t, tt, ins, ui.RoleCell, "Wednesday, December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-16 / closed") }, "date-picker select closes")
		closeLabPage(t, ins, tt)
	})

	t.Run("date-range-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "date-range-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / closed") }, "date-range-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Dec 10, 2026 – Dec 14, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / open") }, "date-range-picker open")
		clickRole(t, tt, ins, ui.RoleCell, "Saturday, December 12, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-12 → … / open") }, "date-range-picker start")
		clickRole(t, tt, ins, ui.RoleCell, "Tuesday, December 15, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-12 → 2026-12-15 / closed") }, "date-range-picker complete")
		closeLabPage(t, ins, tt)
	})

	t.Run("time-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "time-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 09:30:00 (12h, seconds)") }, "time-picker mount")
		clickRole(t, tt, ins, ui.RoleGroup, "Hours")
		tt.Key(0, ui.KeyUp)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 10:30:00 (12h, seconds)") }, "time-picker hour up")
		clickRole(t, tt, ins, ui.RoleGroup, "Period")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 22:30:00 (12h, seconds)") }, "time-picker period toggle")
		clickRole(t, tt, ins, ui.RoleGroup, "Minutes")
		tt.Key(0, ui.KeyPageUp)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 22:35:00 (12h, seconds)") }, "time-picker pageup")
		closeLabPage(t, ins, tt)
	})

	t.Run("color-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "color-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #7747ff") }, "color-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Swatch #22c55e")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #22c55e") }, "color-picker swatch")
		slider, ok := tt.AccessByRole(ui.RoleSlider, "Hue")
		if !ok {
			t.Fatalf("hue slider missing; access=%v", tt.AccessAll())
		}
		tt.ClickAt(slider.Bounds.Center())
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("color-picker: #22c55e") }, "color-picker hue keyboard")
		closeLabPage(t, ins, tt)
	})

	t.Run("color-well", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "color-well")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #22c55e / closed") }, "color-well mount")
		clickRole(t, tt, ins, ui.RoleButton, "#22c55e")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #22c55e / open") }, "color-well open")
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
		return tt.HasExactText("mygoui-tsx Gallery") && tt.HasExactText("saved: no")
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
	clickRole(t, tt, ins, ui.RoleCell, "Wednesday, December 16, 2026")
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
		return tt.HasExactText("Token-styled HSV/RGB/hex color picker with alpha and swatches.") &&
			tt.HasExactText("color-picker: #7747ff")
	}, "UIArc color picker page")
	clickRole(t, tt, ins, ui.RoleButton, "Swatch #22c55e")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #22c55e") }, "UIArc color picker swatch")
}

func TestComponentLabUIArcPickerPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc-calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("calendar: 2026-12-15") }, "uiarc calendar mount")
		clickRole(t, tt, ins, ui.RoleCell, "Wednesday, December 16, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("calendar: 2026-12-16") }, "uiarc calendar select")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-range-calendar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-range-calendar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 2026-12-10 → 2026-12-14") }, "uiarc range mount")
		clickRole(t, tt, ins, ui.RoleCell, "Saturday, December 12, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 2026-12-12 → …") }, "uiarc range start")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-date-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-date-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / closed") }, "uiarc date-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Dec 15, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / open") }, "uiarc date-picker open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-picker: 2026-12-15 / closed") }, "uiarc date-picker escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-date-range-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-date-range-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / closed") }, "uiarc date-range-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Dec 10, 2026 – Dec 14, 2026")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("date-range-picker: 2026-12-10 → 2026-12-14 / open") }, "uiarc date-range-picker open")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-time-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-time-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 09:30:00 (12h, seconds)") }, "uiarc time-picker mount")
		clickRole(t, tt, ins, ui.RoleGroup, "Hours")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("time-picker: 08:30:00 (12h, seconds)") }, "uiarc time-picker hour down")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-color-picker", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #7747ff") }, "uiarc color-picker mount")
		clickRole(t, tt, ins, ui.RoleButton, "Swatch #22c55e")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #22c55e") }, "uiarc color-picker swatch")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-color-well", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-well")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #22c55e / closed") }, "uiarc color-well mount")
		clickRole(t, tt, ins, ui.RoleButton, "#22c55e")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #22c55e / open") }, "uiarc color-well open")
		closeLabPage(t, ins, tt)
	})
}
