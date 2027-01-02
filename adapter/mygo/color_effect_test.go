package mygo

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func TestParseColorEffectValidation(t *testing.T) {
	valid := map[string]any{
		"kind":           "shimmer",
		"active":         true,
		"duration":       float64(1200),
		"baseColor":      "#777777",
		"highlightColor": "#111111",
	}
	spec, err := parseColorEffect(valid)
	if err != nil {
		t.Fatalf("parseColorEffect valid: %v", err)
	}
	if spec.Kind != "shimmer" || !spec.Active || spec.Duration != 1200*time.Millisecond {
		t.Fatalf("unexpected spec: %+v", spec)
	}

	// Inactive effects may omit colors so components can strip the sweep.
	inactive, err := parseColorEffect(map[string]any{"kind": "shimmer", "active": false})
	if err != nil {
		t.Fatalf("parseColorEffect inactive: %v", err)
	}
	if inactive.Active {
		t.Fatal("inactive colorEffect parsed as active")
	}

	cases := []struct {
		name string
		raw  any
	}{
		{"non-object", "shimmer"},
		{"unknown field", map[string]any{"kind": "shimmer", "baseColor": "#777777", "highlightColor": "#111111", "speed": 1}},
		{"bad kind", map[string]any{"kind": "bogus"}},
		{"bad active", map[string]any{"active": "yes"}},
		{"missing base", map[string]any{"kind": "shimmer", "highlightColor": "#111111"}},
		{"missing highlight", map[string]any{"kind": "shimmer", "baseColor": "#777777"}},
		{"non-positive duration", map[string]any{"duration": float64(0), "baseColor": "#777777", "highlightColor": "#111111"}},
	}
	for _, tc := range cases {
		if _, err := parseColorEffect(tc.raw); err == nil {
			t.Errorf("%s: expected error for %#v", tc.name, tc.raw)
		}
	}
}

// TestColorEffectLifecycle verifies the native Text shimmer attaches a
// repeating animation loop, stops it when colorEffect turns inactive or the
// node is removed, and restarts cleanly on rebuilds.
func TestColorEffectLifecycle(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(200), "h": float64(60)},
			2: {"fontSize": float64(14)},
		}},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Text", map[string]any{
			"text":  "Shimmering",
			"style": float64(2),
			"colorEffect": map[string]any{
				"kind":           "shimmer",
				"active":         true,
				"duration":       float64(900),
				"baseColor":      "#777777",
				"highlightColor": "#111111",
			},
		}),
		insertChildOp(1, 2),
	)
	tt := ui.NewTester(func() { a.Render() }, 220, 80)
	defer tt.Close()
	tt.Frame()
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("active colorEffect did not schedule a native animation loop")
	}

	// Re-applying the same effect (epoch rebuild) replaces the loop without
	// stacking disposers.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "text", Value: "Shimmering again"})
	tt.Frame()
	tt.Frame()
	if !tt.HasText("Shimmering again") {
		t.Fatalf("text update missing; texts=%q", tt.Texts())
	}
	if !tt.Animating() {
		t.Fatal("shimmer loop stopped after rebuild")
	}

	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "colorEffect", Value: map[string]any{
		"kind": "shimmer", "active": false,
	}})
	tt.Frame()
	tt.Advance(100 * time.Millisecond)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("inactive colorEffect left the animation loop running")
	}
	if !tt.HasText("Shimmering again") {
		t.Fatal("inactive colorEffect removed the text")
	}

	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "colorEffect", Value: map[string]any{
		"kind":           "shimmer",
		"active":         true,
		"duration":       float64(600),
		"baseColor":      "#777777",
		"highlightColor": "#111111",
	}})
	tt.Frame()
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("reactivated colorEffect did not restart the animation loop")
	}

	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveChild, Parent: 1, Child: 2})
	tt.Frame()
	tt.Advance(100 * time.Millisecond)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("removed Text node left the colorEffect loop running")
	}
	if rec := a.nodes[2]; rec != nil {
		t.Fatalf("removed node still tracked: %+v", rec)
	}
}
