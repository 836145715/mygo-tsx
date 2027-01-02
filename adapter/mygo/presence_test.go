package mygo

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

// TestPresenceRetainsChildThroughExitFade verifies the generic Presence host:
// closing keeps the child mounted, painted and accessible while the native
// opacity animation runs, then unmounts it after settle; reopening remounts it.
func TestPresenceRetainsChildThroughExitFade(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(120), "h": float64(40), "bg": "#ff0000"},
		}},
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Presence", map[string]any{
			"open": true,
			"motion": map[string]any{
				"duration":  float64(160),
				"easing":    []any{float64(0.22), float64(1), float64(0.36), float64(1)},
				"nonMotion": true,
			},
		}),
		createNodeOp(3, "Box", map[string]any{"role": "status", "label": "Syncing", "style": float64(1)}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
	)
	tt := ui.NewTester(func() { a.Render() }, 200, 120)
	defer tt.Close()
	tt.Frame()
	tt.Frame()
	if _, ok := tt.AccessByRole(ui.RoleStatus, "Syncing"); !ok {
		t.Fatalf("initial Presence child missing from accessibility; all=%+v", tt.AccessAll())
	}

	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "open", Value: false})
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("Presence exit fade did not animate")
	}
	tt.Advance(50 * time.Millisecond)
	if _, ok := tt.AccessByRole(ui.RoleStatus, "Syncing"); !ok {
		t.Fatalf("Presence child left accessibility during fade; all=%+v", tt.AccessAll())
	}
	if !tt.HasExactText("Syncing") {
		t.Fatalf("Presence child label missing during fade; texts=%q", tt.Texts())
	}

	tt.Advance(200 * time.Millisecond)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("Presence remained animating after exit settle")
	}
	if _, ok := tt.AccessByRole(ui.RoleStatus, "Syncing"); ok {
		t.Fatal("Presence child remained accessible after exit settle")
	}

	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "open", Value: true})
	tt.Frame()
	tt.Frame()
	if _, ok := tt.AccessByRole(ui.RoleStatus, "Syncing"); !ok {
		t.Fatalf("Presence child did not remount on reopen; all=%+v", tt.AccessAll())
	}
}
