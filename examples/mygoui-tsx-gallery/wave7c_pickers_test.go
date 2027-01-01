package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 7C regression: UIArc color-picker/color-well ARIA, tooltips, hex shell
// focus, hue retention, and keyboard toggle/close semantics match the mygoui
// v0.6.0 reference behavior.
func TestWave7CColorFeedbackParity(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc-color-picker-swatch-tooltip-hex-hue", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-picker")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-picker: #3b82f6") }, "uiarc color-picker mount")
		root, ok := tt.AccessByRole(ui.RoleGroup, "Brand accent")
		if !ok || root.Bounds.W <= 0 {
			t.Fatalf("color-picker group root missing: %+v ok=%v all=%v", root, ok, tt.AccessAll())
		}
		blue, ok := tt.AccessByRole(ui.RoleButton, "Blue")
		if !ok || blue.Description != "Blue" || !blue.Checked || blue.Selected || !blue.Focusable {
			t.Fatalf("Blue swatch should be a checked button described by name, not selected: %+v ok=%v", blue, ok)
		}
		tt.MoveTo(blue.Bounds.Center())
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			tip, ok := tt.AccessByRole(ui.RoleTooltip, "Blue")
			return ok && tip.Bounds.W > 0
		}, "Blue swatch tooltip")
		tt.MoveTo(root.Bounds.Center())
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTooltip, "Blue")
			return !ok
		}, "Blue swatch tooltip hide")

		hexLabel, ok := tt.AccessByRole(ui.RoleText, "HEX")
		if !ok {
			t.Fatalf("HEX label missing: %v", tt.AccessAll())
		}
		tt.ClickAt(hexLabel.Bounds.Center())
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			hex, ok := tt.AccessByRole(ui.RoleTextField, "Hex")
			return ok && hex.Focused
		}, "Hex input focused from shell")

		if err := tt.Focus("Saturation"); err != nil {
			t.Fatalf("Focus Saturation: %v", err)
		}
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("color-picker: #3b82f6") }, "saturation Home")
		hue, ok := tt.AccessByRole(ui.RoleSlider, "Hue")
		if !ok || hue.Now < 210 || hue.Now > 225 {
			t.Fatalf("hue should stay at blue after saturation drops to zero: %+v ok=%v", hue, ok)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("color-picker: #f6f6f6") && !tt.HasExactText("color-picker: #3b82f6")
		}, "saturation Right retains hue")
		hue, ok = tt.AccessByRole(ui.RoleSlider, "Hue")
		if !ok || hue.Now < 210 || hue.Now > 225 {
			t.Fatalf("hue should be retained when saturation rises from zero: %+v ok=%v", hue, ok)
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-color-well-keyboard-tooltip-checked", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc-color-well")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #10b981 / #7747ff") }, "uiarc color-well mount")
		trigger, ok := tt.AccessByRole(ui.RoleColorWell, "Status tint")
		if !ok || trigger.Value != "#10b981" || trigger.Expanded || !trigger.Focusable {
			t.Fatalf("color-well trigger ARIA = %+v ok=%v", trigger, ok)
		}
		if err := tt.Focus("Status tint"); err != nil {
			t.Fatalf("Focus Status tint: %v", err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleSlider, "Saturation")
			return ok
		}, "color-well Space open")
		trigger, ok = tt.AccessByRole(ui.RoleColorWell, "Status tint")
		if !ok || !trigger.Expanded {
			t.Fatalf("color-well trigger should be expanded: %+v ok=%v", trigger, ok)
		}
		violet, ok := tt.AccessByRole(ui.RoleButton, "Violet")
		if !ok || violet.Description != "Violet" || violet.Checked || !violet.Focusable {
			t.Fatalf("Violet swatch ARIA = %+v ok=%v", violet, ok)
		}
		tt.MoveTo(violet.Bounds.Center())
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTooltip, "Violet")
			return ok
		}, "Violet swatch tooltip")
		tt.ClickAt(violet.Bounds.Center())
		tt.Frame()
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #7747ff / #7747ff") }, "color-well swatch select")
		violet, ok = tt.AccessByRole(ui.RoleButton, "Violet")
		if !ok || !violet.Checked || violet.Selected || violet.Description != "Violet" {
			t.Fatalf("Violet swatch should be checked and described after selection: %+v ok=%v", violet, ok)
		}
		if _, ok := tt.AccessByRole(ui.RoleTooltip, "Violet"); ok {
			t.Fatalf("tooltip should hide after pressing the swatch")
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleSlider, "Saturation")
			return !ok
		}, "color-well Escape close")
		trigger, ok = tt.AccessByRole(ui.RoleColorWell, "Status tint")
		if !ok || trigger.Expanded {
			t.Fatalf("color-well trigger should collapse after Escape: %+v ok=%v", trigger, ok)
		}
		if err := tt.Focus("Status tint"); err != nil {
			t.Fatalf("Focus Status tint after close: %v", err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleSlider, "Saturation")
			return ok
		}, "color-well Enter open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleSlider, "Saturation")
			return !ok
		}, "color-well Enter Escape close")
		closeLabPage(t, ins, tt)
	})

	t.Run("headless-color-well-keyboard-toggle", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "color-well")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / closed") }, "color-well mount")
		trigger, ok := tt.AccessByRole(ui.RoleColorWell, "Badge tint")
		if !ok || trigger.Value != "#19a686" || trigger.Expanded || !trigger.Focusable {
			t.Fatalf("headless color-well trigger ARIA = %+v ok=%v", trigger, ok)
		}
		if err := tt.Focus("Badge tint"); err != nil {
			t.Fatalf("Focus Badge tint: %v", err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / open") }, "color-well Space open")
		trigger, ok = tt.AccessByRole(ui.RoleColorWell, "Badge tint")
		if !ok || !trigger.Expanded {
			t.Fatalf("headless color-well trigger should be expanded: %+v ok=%v", trigger, ok)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / closed") }, "color-well Escape close")
		if err := tt.Focus("Badge tint"); err != nil {
			t.Fatalf("Focus Badge tint after Escape: %v", err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / open") }, "color-well Enter open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("color-well: #19a686 / closed") }, "color-well Enter Escape close")
		closeLabPage(t, ins, tt)
	})
}
