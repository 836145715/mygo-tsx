package main

import (
	"strings"
	"testing"

	"github.com/egoist/mygo/ui"
)

// Focused regression for Wave 13C theme-and-utilities / blocks-and-chrome
// reference semantics (no screenshot baseline required).
func TestWave13CThemeUtilitiesReferenceSemantics(t *testing.T) {
	h := newAcceptHarness(t)
	ins, tt := h.mount(deepPickProps("theme-and-utilities", false, ""))
	settleAccept(tt)
	defer h.close(ins, tt)

	if _, ok := tt.AccessByRole(ui.RoleGroup, "Theme utilities"); !ok {
		t.Fatalf("missing group Theme utilities; all=%+v", tt.AccessAll())
	}
	for _, name := range []string{"Theme: light", "Accent: Neutral", "Motion: full"} {
		if info, ok := tt.AccessByRole(ui.RoleButton, name); !ok || info.Bounds.W <= 0 {
			t.Errorf("theme utility button %q missing; all=%+v", name, tt.AccessAll())
		}
	}
	toggle, ok := tt.AccessByRole(ui.RoleToggleButton, "Dark mode")
	if !ok || toggle.Checked {
		t.Fatalf("Dark mode initial togglebutton ARIA=%+v ok=%v", toggle, ok)
	}
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Accent palettes"); ok {
		t.Fatalf("reference accent swatches must not form a named group; all=%+v", tt.AccessAll())
	}
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleButton && strings.HasPrefix(a.Name, "Accent ") {
			t.Fatalf("reference accent swatches must be static text pills, found button %q", a.Name)
		}
	}
	for _, accent := range []string{"Neutral", "Violet", "Blue", "Green", "Amber", "Orange", "Coral", "Rose"} {
		if !w13HasText(tt, accent) {
			t.Errorf("missing accent label %q; texts=%q", accent, tt.Texts())
		}
	}
	if !w13HasText(tt, "Theme utilities") {
		t.Errorf("missing Theme utilities label; texts=%q", tt.Texts())
	}

	// Reference harness Peek reads keep displayed labels on the mount snapshot
	// while the shared appearance still drives ThemeSwitch checked state.
	w13Click(t, tt, toggle)
	if after, ok := tt.AccessByRole(ui.RoleToggleButton, "Dark mode"); !ok || !after.Checked {
		t.Fatalf("Dark mode did not toggle checked: ok=%v %+v", ok, after)
	}
	if _, ok := tt.AccessByRole(ui.RoleButton, "Theme: light"); !ok {
		t.Fatalf("displayed utility label changed unexpectedly; all=%+v", tt.AccessAll())
	}
}

func TestWave13CBlocksAndChromeNonInteractive(t *testing.T) {
	h := newAcceptHarness(t)
	ins, tt := h.mount(deepPickProps("blocks-and-chrome", false, ""))
	settleAccept(tt)
	defer h.close(ins, tt)

	for _, want := range []string{"Weekly deploys", "1,284", "+8.4%", "Across 14 clusters", "P99 latency", "18 ms", "-3.1%", "us-east-1 edge", "Default accent", "Neutral", "ConfirmFlow guard", "Built-in AlertDialog"} {
		if !w13HasText(tt, want) {
			t.Errorf("missing %q; texts=%q", want, tt.Texts())
		}
	}
	foundGroup := false
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleButton {
			t.Fatalf("reference composite blocks must be non-interactive, found button %+v", a)
		}
		if a.Role == ui.RoleGroup && a.Bounds.W > 0 {
			foundGroup = true
		}
	}
	if !foundGroup {
		t.Fatalf("missing PropertyList group role; all=%+v", tt.AccessAll())
	}
	tt.Key(0, ui.KeyTab)
	tt.Frame()
	if w13HasFocused(tt) {
		t.Fatalf("reference composite blocks must not take focus; all=%+v", tt.AccessAll())
	}
}
