package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// TestFeedbackDisplayParityPages covers the UIArc-specific Avatar & Group,
// Separator, and Progress & Meter pages added for the feedback/display parity
// slice.
func TestFeedbackDisplayParityPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc/avatar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/avatar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Nathan") && tt.HasExactText("Olivia Chen") &&
				tt.HasExactText("Marcus") && tt.HasExactText("+2")
		}, "uiarc avatar mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Maintainers"); !ok {
			t.Fatalf("avatar group role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Olivia Chen"); !ok {
			t.Fatalf("avatar role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc/separator", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/separator")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Subtotal") && tt.HasExactText("$24.00") &&
				tt.HasExactText("Total") && tt.HasExactText("$28.00")
		}, "uiarc separator mount")
		if _, ok := tt.AccessByRole(ui.RoleSeparator, ""); !ok {
			t.Fatalf("separator role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc/meter", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/meter")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Asset upload") && tt.HasExactText("65%") &&
				tt.HasExactText("Disk quota") && tt.HasExactText("82 GB")
		}, "uiarc meter mount")
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Asset upload"); !ok {
			t.Fatalf("progress role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleMeter, "Disk quota"); !ok {
			t.Fatalf("meter role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})
}
