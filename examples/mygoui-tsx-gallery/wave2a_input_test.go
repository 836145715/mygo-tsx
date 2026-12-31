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

// TestWave2ATextAreaLineGrowth locks UIArcTextArea to the reference
// TextArea.Lines(3, 8) behavior: grow with lines up to maxRows=8, then cap.
func TestWave2ATextAreaLineGrowth(t *testing.T) {
	h := newAcceptHarness(t)
	measure := func(label, text string) float32 {
		t.Helper()
		ins, tt := h.mount(map[string]any{
			"component": "text-area",
			"dark":      false,
			"text":      text,
		})
		tt.Resize(420, 800)
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleTextField, "Accept text area")
			return ok && info.Value == text
		}, "text area growth "+label)
		info := requireAccess(t, tt, ui.RoleTextField, "Accept text area")
		h.close(ins, tt)
		return info.Bounds.H
	}

	hMin := measure("min", "one")
	if hMin < 109.5 || hMin > 110.5 {
		t.Fatalf("one-line text area height = %.1f, want 110px min height", hMin)
	}
	hEight := measure("eight", "1\n2\n3\n4\n5\n6\n7\n8")
	if hEight <= hMin+8 {
		t.Fatalf("eight-line text area height = %.1f, want growth above %.1f", hEight, hMin)
	}
	hNine := measure("nine", "1\n2\n3\n4\n5\n6\n7\n8\n9")
	if diff := hNine - hEight; diff < -1 || diff > 1 {
		t.Fatalf("nine-line text area height = %.1f vs eight-line %.1f, want cap at maxRows=8", hNine, hEight)
	}
}
