package main

import (
	"strings"
	"testing"

	"github.com/egoist/mygo/ui"
)

// TestWave2AInputParity locks the Wave 2A TextInput/TextArea page behavior:
// TextArea keeps the reference 110px minimum height, exposes a multiline
// textbox, and accepts native multiline typing.
func TestWave2AInputParity(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("text-area", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "text-area")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Description") &&
				tt.HasExactText("Native desktop & WebAssembly UI kit built on MyGo.")
		}, "text area mount")
		info, ok := tt.AccessByRole(ui.RoleTextField, "Description")
		if !ok {
			t.Fatalf("text area textbox missing; access=%v", tt.AccessAll())
		}
		if !info.Multiline || !info.Focusable || info.Disabled {
			t.Fatalf("text area ARIA = %+v", info)
		}
		if info.Bounds.H < 110 || info.Bounds.H > 111 {
			t.Fatalf("text area height = %.1f, want reference 110px min height", info.Bounds.H)
		}
		focusRole(t, tt, ins, ui.RoleTextField, "Description")
		tt.Type("Draft")
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		tt.Type("notes")
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			cur, ok := tt.AccessByRole(ui.RoleTextField, "Description")
			return ok && strings.Contains(cur.Value, "Draft\nnotes")
		}, "text area multiline typing")
		closeLabPage(t, ins, tt)
	})
}
