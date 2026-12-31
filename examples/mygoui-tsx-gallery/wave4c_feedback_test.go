package main

import (
	"errors"
	"testing"

	"github.com/egoist/mygo/ui"
	"mygotsx/internal/visualaccept"
)

func TestWave4CTabsLinkCopyFeedbackRegression(t *testing.T) {
	h := newAcceptHarness(t)

	t.Run("tabs-no-empty-panel-and-tablist-label", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "tabs", "dark": false})
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		_, ok := tt.AccessByRole(ui.RoleTabList, "Settings tabs")
		if !ok {
			t.Fatalf("missing tablist role/name; access=%+v", tt.AccessAll())
		}
		general := requireAccess(t, tt, ui.RoleTab, "General")
		if !general.Selected {
			t.Fatalf("General tab should be selected: %+v", general)
		}
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleTabPanel {
				t.Fatalf("empty-content tabs should not render a tabpanel: %+v", a)
			}
		}
		h.close(ins, tt)
	})

	t.Run("link-single-access-node-and-native-hover", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "link", "dark": false})
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleLink, "Read architecture guide")
		for _, a := range tt.AccessAll() {
			if a.Name == "Read architecture guide" && a.Role != ui.RoleLink {
				t.Fatalf("unexpected duplicate accessible text node: %+v", a)
			}
		}
		before := visualaccept.Capture(tt, "link", "light", "default")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		after := visualaccept.Capture(tt, "link", "light", "hover")
		m := visualaccept.ImageDiff(before.Image, after.Image)
		if m.ChangedPixels == 0 {
			t.Fatalf("link hover produced no visual feedback: %+v", m)
		}
		h.close(ins, tt)
	})

	t.Run("copy-button-keeps-accessible-label-across-feedback", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "copy-button", "dark": false})
		settleAccept(tt)
		btn := requireAccess(t, tt, ui.RoleButton, "Copy install command")
		tt.ClickAt(btn.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "Copied")
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		settleAccept(tt)
		waitAcceptText(t, tt, ins, "copy: copied")
		if got := tt.Clipboard(); got != "go get github.com/Cyenoch/mygoui" {
			t.Fatalf("clipboard = %q", got)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Copy install command"); !ok {
			t.Fatalf("success state changed accessible label; access=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Copied"); ok {
			t.Fatalf("success state should not rename the button to Copied")
		}
		h.close(ins, tt)
	})

	t.Run("copy-button-error-keeps-accessible-label", func(t *testing.T) {
		ins, tt := h.mount(map[string]any{"component": "copy-button", "dark": false})
		settleAccept(tt)
		tt.FailClipboard(errors.New("denied"))
		btn := requireAccess(t, tt, ui.RoleButton, "Copy install command")
		tt.ClickAt(btn.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "Copy failed")
		settleAccept(tt)
		waitAcceptText(t, tt, ins, "copy: failed")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Copy install command"); !ok {
			t.Fatalf("error state changed accessible label; access=%+v", tt.AccessAll())
		}
		h.close(ins, tt)
	})
}
