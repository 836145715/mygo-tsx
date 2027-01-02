package mygo

import (
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

// TestOverlayPanelContentPreservesPanelLayout verifies that the 11A content
// retirement wrapper keeps the popup panel's own gap, alignment and padding
// geometry instead of resetting children layout to Column defaults.
func TestOverlayPanelContentPreservesPanelLayout(t *testing.T) {
	t.Run("vertical gap and align", func(t *testing.T) {
		a := NewAdapter(Options{DevMode: true})
		a.SetRoot(1)
		styles := map[uint32]map[string]any{
			1: {"w": float64(120), "h": float64(36), "bg": "#dddddd"},
			2: {"w": float64(140), "p": float64(8), "gap": float64(10), "align": "center", "bg": "#ffffff"},
			3: {"w": float64(40), "h": float64(20), "bg": "#ff0000"},
			4: {"w": float64(40), "h": float64(20), "bg": "#0000ff"},
			5: {"p": float64(20), "bg": "#ffffff"},
		}
		ops := []protocol.Op{
			{Op: protocol.OpRegisterStyles, Styles: styles},
			createNodeOp(1, "Column", map[string]any{"style": float64(5)}),
			createNodeOp(2, "Overlay", map[string]any{
				"open": true, "placement": "bottom", "offset": float64(4),
				"label": "panel-label", "style": float64(2),
			}),
			createNodeOp(3, "OverlayTrigger", map[string]any{}),
			createNodeOp(4, "ButtonBase", map[string]any{"label": "trigger-label", "style": float64(1)}),
			createNodeOp(5, "Box", map[string]any{"label": "panel-a", "style": float64(3)}),
			createNodeOp(6, "Box", map[string]any{"label": "panel-b", "style": float64(4)}),
			insertChildOp(1, 2),
			insertChildOp(2, 3),
			insertChildOp(3, 4),
			insertChildOp(2, 5),
			insertChildOp(2, 6),
		}
		applyOps(t, a, ops...)
		tt := ui.NewTester(func() { a.Render() }, 400, 320)
		defer tt.Close()
		tt.Frame()
		tt.Frame()
		panel, ok := tt.Find("panel-label")
		if !ok {
			t.Fatalf("panel not found; texts=%q", tt.Texts())
		}
		childA, ok := tt.Find("panel-a")
		if !ok {
			t.Fatalf("panel-a not found; texts=%q", tt.Texts())
		}
		childB, ok := tt.Find("panel-b")
		if !ok {
			t.Fatalf("panel-b not found; texts=%q", tt.Texts())
		}
		wantH := float32(8 + 20 + 10 + 20 + 8)
		if d := panel.H - wantH; d < -0.5 || d > 0.5 {
			t.Fatalf("panel H=%v, want %v (within gap 10; panel=%+v a=%+v b=%+v)", panel.H, wantH, panel, childA, childB)
		}
		if d := childA.Y - (panel.Y + 8); d < -0.5 || d > 0.5 {
			t.Fatalf("panel-a Y=%v, want %v", childA.Y, panel.Y+8)
		}
		if d := childB.Y - (childA.Y + childA.H + 10); d < -0.5 || d > 0.5 {
			t.Fatalf("panel-b Y=%v, want %v (gap 10)", childB.Y, childA.Y+childA.H+10)
		}
		wantX := panel.X + (panel.W-40)/2
		if d := childA.X - wantX; d < -0.5 || d > 0.5 {
			t.Fatalf("panel-a X=%v, want centered %v (panel=%+v)", childA.X, wantX, panel)
		}
	})

	t.Run("popover native default gap", func(t *testing.T) {
		a := NewAdapter(Options{DevMode: true})
		a.SetRoot(1)
		styles := map[uint32]map[string]any{
			1: {"w": float64(120), "h": float64(36), "bg": "#dddddd"},
			3: {"w": float64(30), "h": float64(20), "bg": "#ff0000"},
			4: {"w": float64(30), "h": float64(20), "bg": "#0000ff"},
			5: {"p": float64(20), "bg": "#ffffff"},
		}
		ops := []protocol.Op{
			{Op: protocol.OpRegisterStyles, Styles: styles},
			createNodeOp(1, "Column", map[string]any{"style": float64(5)}),
			createNodeOp(2, "Popover", map[string]any{
				"open": true, "placement": "bottom", "offset": float64(4),
				"label": "panel-label",
			}),
			createNodeOp(3, "OverlayTrigger", map[string]any{}),
			createNodeOp(4, "ButtonBase", map[string]any{"label": "trigger-label", "style": float64(1)}),
			createNodeOp(5, "Box", map[string]any{"label": "panel-a", "style": float64(3)}),
			createNodeOp(6, "Box", map[string]any{"label": "panel-b", "style": float64(4)}),
			insertChildOp(1, 2),
			insertChildOp(2, 3),
			insertChildOp(3, 4),
			insertChildOp(2, 5),
			insertChildOp(2, 6),
		}
		applyOps(t, a, ops...)
		tt := ui.NewTester(func() { a.Render() }, 400, 320)
		defer tt.Close()
		tt.Frame()
		tt.Frame()
		childA, ok := tt.Find("panel-a")
		if !ok {
			t.Fatalf("panel-a not found; texts=%q", tt.Texts())
		}
		childB, ok := tt.Find("panel-b")
		if !ok {
			t.Fatalf("panel-b not found; texts=%q", tt.Texts())
		}
		if d := childB.Y - (childA.Y + childA.H + 4); d < -0.5 || d > 0.5 {
			t.Fatalf("Popover panel-b Y=%v, want %v (native gap 4; a=%+v b=%+v)", childB.Y, childA.Y+childA.H+4, childA, childB)
		}
	})

	t.Run("horizontal gap and padding", func(t *testing.T) {
		a := NewAdapter(Options{DevMode: true})
		a.SetRoot(1)
		styles := map[uint32]map[string]any{
			1: {"w": float64(120), "h": float64(36), "bg": "#dddddd"},
			2: {"w": float64(140), "p": float64(6), "gap": float64(12), "direction": "horizontal", "align": "center", "bg": "#ffffff"},
			3: {"w": float64(30), "h": float64(20), "bg": "#ff0000"},
			4: {"w": float64(30), "h": float64(20), "bg": "#0000ff"},
			5: {"p": float64(20), "bg": "#ffffff"},
		}
		ops := []protocol.Op{
			{Op: protocol.OpRegisterStyles, Styles: styles},
			createNodeOp(1, "Column", map[string]any{"style": float64(5)}),
			createNodeOp(2, "Overlay", map[string]any{
				"open": true, "placement": "bottom", "offset": float64(4),
				"label": "panel-label", "style": float64(2),
			}),
			createNodeOp(3, "OverlayTrigger", map[string]any{}),
			createNodeOp(4, "ButtonBase", map[string]any{"label": "trigger-label", "style": float64(1)}),
			createNodeOp(5, "Box", map[string]any{"label": "panel-a", "style": float64(3)}),
			createNodeOp(6, "Box", map[string]any{"label": "panel-b", "style": float64(4)}),
			insertChildOp(1, 2),
			insertChildOp(2, 3),
			insertChildOp(3, 4),
			insertChildOp(2, 5),
			insertChildOp(2, 6),
		}
		applyOps(t, a, ops...)
		tt := ui.NewTester(func() { a.Render() }, 400, 320)
		defer tt.Close()
		tt.Frame()
		tt.Frame()
		panel, ok := tt.Find("panel-label")
		if !ok {
			t.Fatalf("panel not found; texts=%q", tt.Texts())
		}
		childA, ok := tt.Find("panel-a")
		if !ok {
			t.Fatalf("panel-a not found; texts=%q", tt.Texts())
		}
		childB, ok := tt.Find("panel-b")
		if !ok {
			t.Fatalf("panel-b not found; texts=%q", tt.Texts())
		}
		wantH := float32(6 + 20 + 6)
		if d := panel.H - wantH; d < -0.5 || d > 0.5 {
			t.Fatalf("panel H=%v, want %v (horizontal p6; panel=%+v a=%+v b=%+v)", panel.H, wantH, panel, childA, childB)
		}
		if d := childA.X - (panel.X + 6); d < -0.5 || d > 0.5 {
			t.Fatalf("panel-a X=%v, want %v", childA.X, panel.X+6)
		}
		if d := childB.X - (childA.X + childA.W + 12); d < -0.5 || d > 0.5 {
			t.Fatalf("panel-b X=%v, want %v (gap 12)", childB.X, childA.X+childA.W+12)
		}
		if d := childA.Y - childB.Y; d < -0.5 || d > 0.5 {
			t.Fatalf("horizontal children Y differ: a=%v b=%v", childA.Y, childB.Y)
		}
	})
}
