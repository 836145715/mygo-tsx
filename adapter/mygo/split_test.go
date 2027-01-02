package mygo

import (
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func TestParseSplitAndScrollbarHelpers(t *testing.T) {
	lim, err := parseSplitLimits(map[string]any{
		"firstMin": float64(120), "secondMin": float64(160), "firstMax": float64(420),
	})
	if err != nil {
		t.Fatalf("parseSplitLimits: %v", err)
	}
	if lim.FirstMin != 120 || lim.SecondMin != 160 || lim.FirstMax != 420 {
		t.Fatalf("limits = %+v", lim)
	}
	if _, err := parseSplitLimits(map[string]any{"firstMin": float64(-1)}); err == nil {
		t.Fatal("negative split limit accepted")
	}
	if _, err := parseSplitLimits("bad"); err == nil {
		t.Fatal("non-object split limits accepted")
	}

	cfg, err := parseSplitGrip(map[string]any{
		"always":            true,
		"dividerColor":      "border",
		"dividerHoverColor": "borderStrong",
		"gripColor":         "borderStrong",
		"gripActiveColor":   "foreground",
	})
	if err != nil {
		t.Fatalf("parseSplitGrip token colors: %v", err)
	}
	if !cfg.enabled || !cfg.always || !cfg.divider.IsSet() || !cfg.gripActive.IsSet() {
		t.Fatalf("grip config = %+v", cfg)
	}
	if _, err := parseSplitGrip(map[string]any{"gripColor": "not-a-color"}); err == nil {
		t.Fatal("invalid grip color accepted")
	}
	if _, err := parseSplitGrip("bad"); err == nil {
		t.Fatal("non-object grip accepted")
	}

	edges, err := parseScrollbarInsets(map[string]any{"top": float64(10), "bottom": float64(10)})
	if err != nil {
		t.Fatalf("parseScrollbarInsets: %v", err)
	}
	if edges.Top != 10 || edges.Bottom != 10 || edges.Left != 0 {
		t.Fatalf("insets = %+v", edges)
	}
	if _, err := parseScrollbarInsets(map[string]any{"top": float64(-2)}); err == nil {
		t.Fatal("negative scrollbar inset accepted")
	}
}

func TestSplitNativeLimitsCollapseAndGrip(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(370), "h": float64(178)},
			2: {"w": "fill", "h": "fill"},
		}},
		createNodeOp(1, "Box", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Split", map[string]any{
			"style": float64(2),
			"size":  float64(220),
			"limits": map[string]any{
				"firstMin": float64(120), "secondMin": float64(160), "firstMax": float64(420),
			},
			"grip": map[string]any{
				"always":            true,
				"dividerColor":      "border",
				"dividerHoverColor": "borderStrong",
				"gripColor":         "borderStrong",
				"gripActiveColor":   "foreground",
			},
		}),
		createNodeOp(3, "Text", map[string]any{"text": "Leading pane"}),
		createNodeOp(4, "Text", map[string]any{"text": "Trailing pane"}),
		insertChildOp(2, 3),
		insertChildOp(2, 4),
		insertChildOp(1, 2),
	)
	tt := ui.NewTester(func() { a.Render() }, 420, 220)
	defer tt.Close()
	tt.Frame()

	handle, ok := tt.AccessByRole(ui.RoleSplitter, "Divider")
	if !ok {
		t.Fatalf("native splitter missing; all=%+v", tt.AccessAll())
	}
	if handle.Value != "209" || handle.Min != 120 || handle.Max != 209 || handle.Step != 10 {
		t.Fatalf("splitter range = %+v, want value 209 min 120 max 209 step 10 (secondMin clamped)", handle)
	}
	if !w13HasTextAccess(tt, "Leading pane") || !w13HasTextAccess(tt, "Trailing pane") {
		t.Fatalf("split panes missing; access=%+v", tt.AccessAll())
	}

	// Collapsed hides the sized pane and splitter while the trailing pane stays.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "collapsed", Value: true})
	tt.Frame()
	if _, ok := tt.AccessByRole(ui.RoleSplitter, "Divider"); ok {
		t.Fatalf("collapsed split still exposes splitter; all=%+v", tt.AccessAll())
	}
	if w13HasTextAccess(tt, "Leading pane") {
		t.Fatalf("collapsed split still exposes leading pane; all=%+v", tt.AccessAll())
	}
	if !w13HasTextAccess(tt, "Trailing pane") {
		t.Fatalf("collapsed split hid trailing pane; all=%+v", tt.AccessAll())
	}

	// Updating limits after build re-clamps the native splitter range.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "collapsed", Value: false})
	tt.Frame()
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "limits", Value: map[string]any{
		"firstMin": float64(100), "secondMin": float64(120),
	}})
	tt.Frame()
	handle, ok = tt.AccessByRole(ui.RoleSplitter, "Divider")
	if !ok {
		t.Fatalf("splitter missing after uncollapse; all=%+v", tt.AccessAll())
	}
	if handle.Min != 100 || handle.Max != 249 {
		t.Fatalf("splitter range after update = %+v, want min 100 max 249", handle)
	}
}

func w13HasTextAccess(tt *ui.Tester, name string) bool {
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 && !a.Offscreen {
			return true
		}
	}
	return false
}
