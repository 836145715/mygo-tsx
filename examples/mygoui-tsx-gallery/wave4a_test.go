package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
	"mygotsx/internal/visualaccept"
)

// TestWave4AInteractionFeedbackRegression locks the Wave 4A controls
// feedback fixes: checkbox-group stretch rows/indent, mixed state and hover
// feedback; radio-cards intrinsic card width with native card face; and
// toggle-group checked fill via item style instead of an overlay Draw.
func TestWave4AInteractionFeedbackRegression(t *testing.T) {
	t.Run("checkbox-group", func(t *testing.T) {
		h := newAcceptHarness(t)
		base := map[string]any{"component": "checkbox-group", "dark": false}
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		parent := requireAccess(t, tt, ui.RoleCheckBox, "All folders")
		if parent.Checked || !parent.Mixed {
			t.Fatalf("checkbox-group parent = %+v", parent)
		}
		photos := requireAccess(t, tt, ui.RoleCheckBox, "Photos")
		videos := requireAccess(t, tt, ui.RoleCheckBox, "Videos")
		docs := requireAccess(t, tt, ui.RoleCheckBox, "Documents")
		if photos.Bounds.X != parent.Bounds.X+27 || photos.Bounds.W != parent.Bounds.W-27 {
			t.Fatalf("checkbox-group indent/stretch: parent=%+v photos=%+v", parent.Bounds, photos.Bounds)
		}
		if videos.Bounds.Y-photos.Bounds.Y != 32 || docs.Bounds.Y-videos.Bounds.Y != 32 {
			t.Fatalf("checkbox-group rows should have 4px gap: photos=%+v videos=%+v docs=%+v", photos.Bounds, videos.Bounds, docs.Bounds)
		}
		baseSnap := h.capture(tt, "checkbox-group", "light", "default")
		tt.MoveTo(parent.Bounds.Center())
		settleAccept(tt)
		hoverSnap := h.capture(tt, "checkbox-group", "light", "hover")
		if diff := visualaccept.ImageDiff(baseSnap.Image, hoverSnap.Image); diff.ChangedPixels < 8 {
			t.Fatalf("checkbox-group hover feedback changed %d pixels, want >= 8", diff.ChangedPixels)
		}
		h.close(ins, tt)

		insDis, ttDis := h.mount(map[string]any{"component": "checkbox-group", "dark": false, "disabled": true})
		waitGallery(t, ttDis, insDis, func() bool { return ttDis.HasExactText("selected: 1") }, "disabled checkbox-group")
		settleAccept(ttDis)
		disabledParent := requireAccess(t, ttDis, ui.RoleCheckBox, "All folders")
		if !disabledParent.Mixed {
			t.Fatalf("disabled partial selection must keep parent mixed: %+v", disabledParent)
		}
		if item := requireAccess(t, ttDis, ui.RoleCheckBox, "Photos"); !item.Disabled {
			t.Fatalf("disabled item ARIA = %+v", item)
		}
		h.close(insDis, ttDis)
	})

	t.Run("radio-cards", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(map[string]any{"component": "radio-cards", "dark": false})
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		standard := requireAccess(t, tt, ui.RoleRadio, "Standard")
		perf := requireAccess(t, tt, ui.RoleRadio, "Performance")
		cluster := requireAccess(t, tt, ui.RoleRadio, "Cluster")
		if !perf.Checked || standard.Checked || cluster.Checked {
			t.Fatalf("radio-cards default ARIA = standard:%+v perf:%+v cluster:%+v", standard, perf, cluster)
		}
		if standard.Bounds.W != perf.Bounds.W || perf.Bounds.W != cluster.Bounds.W {
			t.Fatalf("radio-cards equal widths = %v %v %v", standard.Bounds.W, perf.Bounds.W, cluster.Bounds.W)
		}
		// Reference cards size to their widest content instead of filling the 372px stage.
		if standard.Bounds.W < 340 || standard.Bounds.W > 360 {
			t.Fatalf("radio-cards intrinsic width = %.2f, want about 343", standard.Bounds.W)
		}
		baseSnap := h.capture(tt, "radio-cards", "light", "default")
		tt.MoveTo(standard.Bounds.Center())
		settleAccept(tt)
		hoverSnap := h.capture(tt, "radio-cards", "light", "hover")
		if diff := visualaccept.ImageDiff(baseSnap.Image, hoverSnap.Image); diff.ChangedPixels < 8 {
			t.Fatalf("radio-cards hover feedback changed %d pixels, want >= 8", diff.ChangedPixels)
		}
		tt.ClickAt(standard.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "plan: standard")
		if after := requireAccess(t, tt, ui.RoleRadio, "Standard"); !after.Checked {
			t.Fatalf("radio-cards click did not select Standard: %+v", after)
		}
		h.close(ins, tt)
	})

	t.Run("toggle-group", func(t *testing.T) {
		h := newAcceptHarness(t)
		ins, tt := h.mount(map[string]any{"component": "toggle-group", "dark": false})
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		bold := requireAccess(t, tt, ui.RoleToggleButton, "Bold")
		italic := requireAccess(t, tt, ui.RoleToggleButton, "Italic")
		underline := requireAccess(t, tt, ui.RoleToggleButton, "Underline")
		if !bold.Checked || !italic.Checked || underline.Checked {
			t.Fatalf("toggle-group default ARIA = bold:%+v italic:%+v underline:%+v", bold, italic, underline)
		}
		tt.ClickAt(underline.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "format: Bold,Italic,Underline")
		if after := requireAccess(t, tt, ui.RoleToggleButton, "Underline"); !after.Checked {
			t.Fatalf("toggle-group click did not check Underline: %+v", after)
		}
		h.close(ins, tt)
	})
}
