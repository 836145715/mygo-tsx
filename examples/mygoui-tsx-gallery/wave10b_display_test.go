package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 10B focused regression coverage for display/feedback parity fixes:
// avatar initials/roles/group overlap, alert/callout/banner geometry, and
// toast-stack F6/Escape focus handoff with tucked content input blocking.
func TestWave10BDisplayRegression(t *testing.T) {
	h := newAcceptHarness(t)

	t.Run("avatar", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("avatar", false, "sizes"))
		settleAccept(tt)
		for _, name := range []string{"Nathan", "Olivia Chen", "Marcus", "Chloe Park"} {
			if _, ok := tt.AccessByRole(ui.RoleImage, name); !ok {
				t.Fatalf("avatar %q missing RoleImage; access=%+v", name, tt.AccessAll())
			}
		}
		for _, initials := range []string{"N", "OC", "M", "CP"} {
			if !tt.HasExactText(initials) {
				t.Fatalf("avatar initials %q missing; texts=%q", initials, tt.Texts())
			}
		}
		h.close(ins, tt)

		ins, tt = h.mount(deepPickProps("avatar", false, "group-default"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Maintainers"); !ok {
			t.Fatalf("avatar group role/label missing; access=%+v", tt.AccessAll())
		}
		if !tt.HasExactText("+2") {
			t.Fatalf("avatar group overflow missing; texts=%q", tt.Texts())
		}
		images := 0
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleImage {
				images++
			}
		}
		if images != 3 {
			t.Fatalf("avatar group images=%d, want 3", images)
		}
		h.close(ins, tt)
	})

	t.Run("banner-dismiss", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("banner", false, "warning"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleStatus, "Read-only preview mode"); !ok {
			t.Fatalf("banner status missing; access=%+v", tt.AccessAll())
		}
		if err := tt.Click("Dismiss"); err != nil {
			t.Fatalf("banner Dismiss click: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Read-only preview mode")
		}, "banner dismissed")
		h.close(ins, tt)
	})

	t.Run("alert-dismiss", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("alert", false, "warning"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleAlert, "Certificate expires in 5 days"); !ok {
			t.Fatalf("alert status missing; access=%+v", tt.AccessAll())
		}
		if err := tt.Click("Dismiss"); err != nil {
			t.Fatalf("alert Dismiss click: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Certificate expires in 5 days")
		}, "alert dismissed")
		h.close(ins, tt)
	})

	t.Run("toast-focus-handoff", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("toast-stack", false, ""))
		settleAccept(tt)

		// Tucked cards ignore input: only the newest Dismiss is focusable.
		var dismissButtons []ui.AccessInfo
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleButton && a.Name == "Dismiss" {
				dismissButtons = append(dismissButtons, a)
			}
		}
		if len(dismissButtons) != 3 {
			t.Fatalf("toast Dismiss buttons=%d, want 3; access=%+v", len(dismissButtons), tt.AccessAll())
		}
		focusable := 0
		for _, b := range dismissButtons {
			if b.Focusable {
				focusable++
			}
		}
		if focusable != 1 {
			t.Fatalf("focusable toast Dismiss buttons=%d, want 1 (tucked ignoreInput); buttons=%+v", focusable, dismissButtons)
		}

		// F6 focuses the newest toast close and expands the deck synchronously.
		tt.Key(0, ui.KeyF6)
		tt.Frame()
		focused := 0
		focusable = 0
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleButton && a.Name == "Dismiss" {
				if a.Focused {
					focused++
				}
				if a.Focusable {
					focusable++
				}
			}
		}
		if focused != 1 || focusable != 3 {
			t.Fatalf("after F6 focused=%d focusable=%d, want 1/3; access=%+v", focused, focusable, tt.AccessAll())
		}

		// Escape dismisses the focused newest card and hands focus to the next one.
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Link copied") && tt.HasExactText("Sync paused")
		}, "toast Escape dismiss")
		tt.Frame()
		focused = 0
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleButton && a.Name == "Dismiss" && a.Focused {
				focused++
			}
		}
		if focused != 1 {
			t.Fatalf("after Escape focused toast controls=%d, want 1; access=%+v", focused, tt.AccessAll())
		}
		h.close(ins, tt)
	})
}
