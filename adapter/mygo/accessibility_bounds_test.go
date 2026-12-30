package mygo

import (
	"math"
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func applyOps(t *testing.T, a *Adapter, ops ...protocol.Op) {
	t.Helper()
	if err := a.ApplyBatch(ops); err != nil {
		t.Fatalf("ApplyBatch: %v", err)
	}
}

func createNodeOp(id uint32, typ string, props map[string]any) protocol.Op {
	return protocol.Op{Op: protocol.OpCreateNode, ID: id, Type: typ, Props: props}
}

func insertChildOp(parent, child uint32) protocol.Op {
	return protocol.Op{Op: protocol.OpInsertChild, Parent: parent, Child: child}
}

func TestAdapterAccessibilityBindingsAndRoleOverrides(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"selectable": true},
			2: {"unselectable": true},
			3: {"w": float64(80), "h": float64(40), "bg": "#ff0000"},
		}},
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Text", map[string]any{"text": "Email address"}),
		createNodeOp(4, "Text", map[string]any{"text": "Helpful hint"}),
		createNodeOp(3, "Input", map[string]any{
			"value":       "a@b.c",
			"labelledBy":  float64(2),
			"describedBy": []any{float64(4)},
		}),
		createNodeOp(5, "Box", map[string]any{"role": "image", "label": "Chart", "style": float64(3)}),
		createNodeOp(6, "Column", map[string]any{"role": "treegrid", "label": "Files"}),
		createNodeOp(7, "Box", map[string]any{
			"role":      "slider",
			"label":     "Zoom",
			"range":     map[string]any{"min": float64(0), "max": float64(100), "now": float64(42)},
			"valueText": "42 percent",
			"step":      float64(5),
			"style":     float64(3),
		}),
		createNodeOp(8, "Input", map[string]any{"label": "Email field", "error": "Bad email"}),
		createNodeOp(9, "Text", map[string]any{"text": "selectable code", "style": float64(1)}),
		createNodeOp(10, "Text", map[string]any{"text": "gutter", "style": float64(2)}),
		insertChildOp(1, 2),
		insertChildOp(1, 4),
		insertChildOp(1, 3),
		insertChildOp(1, 5),
		insertChildOp(1, 6),
		insertChildOp(1, 7),
		insertChildOp(1, 8),
		insertChildOp(1, 9),
		insertChildOp(1, 10),
	)
	tt := ui.NewTester(func() { a.Render() }, 420, 360)
	tt.Frame()

	// RoleImage and TreeGrid overrides map to MyGo's roles.
	img, ok := tt.AccessByRole(ui.RoleImage, "Chart")
	if !ok {
		t.Fatalf("RoleImage Chart missing; access=%v", tt.AccessAll())
	}
	if img.Bounds.W <= 0 || img.Bounds.H <= 0 {
		t.Fatalf("image bounds = %+v", img.Bounds)
	}
	if _, ok := tt.AccessByRole(ui.RoleTreeGrid, "Files"); !ok {
		t.Fatalf("RoleTreeGrid Files missing; access=%v", tt.AccessAll())
	}

	// LabelledBy names the input from the label element; DescribedBy links the
	// description element. Clicking the label focuses the control.
	field, ok := tt.AccessByRole(ui.RoleTextField, "Email address")
	if !ok {
		t.Fatalf("LabelledBy input missing; access=%v", tt.AccessAll())
	}
	foundDesc := false
	for _, d := range field.DescribedBy {
		if d == "Helpful hint" {
			foundDesc = true
		}
	}
	if !foundDesc && field.Description == "" {
		t.Fatalf("DescribedBy hint missing: %+v", field)
	}
	if err := tt.Click("Email address"); err != nil {
		t.Fatalf("click label: %v", err)
	}
	tt.Frame()
	field, _ = tt.AccessByRole(ui.RoleTextField, "Email address")
	if !field.Focused {
		t.Fatalf("clicking LabelledBy label did not focus control: %+v", field)
	}

	// Error marks the element invalid.
	errField, ok := tt.AccessByRole(ui.RoleTextField, "Email field")
	if !ok {
		t.Fatalf("error field missing; access=%v", tt.AccessAll())
	}
	if !errField.Invalid {
		t.Fatalf("Error did not mark field invalid: %+v", errField)
	}

	// Range/Value/Step surface through MyGo accessibility; now changes flow
	// reactively and min/max changes rebuild the node.
	slider, ok := tt.AccessByRole(ui.RoleSlider, "Zoom")
	if !ok {
		t.Fatalf("slider missing; access=%v", tt.AccessAll())
	}
	if slider.Min != 0 || slider.Max != 100 || slider.Now != 42 || slider.Step != 5 || slider.Value != "42 percent" {
		t.Fatalf("slider access = %+v", slider)
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 7, Key: "range", Value: map[string]any{
		"min": float64(0), "max": float64(100), "now": float64(77),
	}})
	tt.Frame()
	slider, ok = tt.AccessByRole(ui.RoleSlider, "Zoom")
	if !ok || slider.Now != 77 {
		t.Fatalf("reactive range.now update = %+v ok=%v", slider, ok)
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 7, Key: "range", Value: map[string]any{
		"min": float64(-10), "max": float64(50), "now": float64(10),
	}})
	tt.Frame()
	slider, ok = tt.AccessByRole(ui.RoleSlider, "Zoom")
	if !ok || slider.Min != -10 || slider.Max != 50 || slider.Now != 10 {
		t.Fatalf("range min/max rebuild = %+v ok=%v", slider, ok)
	}

}

func TestAdapterBoundsMeasurementAndScrollIntoView(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(200), "h": float64(100), "overflow": "scroll"},
			2: {"w": float64(200), "h": float64(80), "bg": "#eeeeee"},
		}},
		createNodeOp(1, "ScrollView", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Column", map[string]any{}),
		createNodeOp(3, "Box", map[string]any{"style": float64(2)}),
		createNodeOp(4, "Box", map[string]any{"style": float64(2)}),
		createNodeOp(5, "Box", map[string]any{"style": float64(2), "label": "Bottom target"}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(2, 4),
		insertChildOp(2, 5),
	)
	tt := ui.NewTester(func() { a.Render() }, 260, 160)
	tt.Frame()

	// First query marks the node and returns not-yet-measured; the next frame
	// snapshots the bounds in window DIPs.
	if _, _, _, _, ok := a.BoundsNode(5); ok {
		t.Fatal("bounds unexpectedly available before a measurement frame")
	}
	tt.Frame()
	x, y, w, h, ok := a.BoundsNode(5)
	if !ok {
		t.Fatal("bounds unavailable after measurement frame")
	}
	if w <= 0 || h <= 0 {
		t.Fatalf("bounds = %+v", [4]float64{x, y, w, h})
	}
	// Invalid options are rejected before scheduling UI work.
	if err := a.ScrollIntoViewNode(5, "middle", false, nil); err == nil {
		t.Fatal("invalid align accepted")
	}
	if err := a.ScrollIntoViewNode(5, "center", false, map[string]any{"bogus": true}); err == nil {
		t.Fatal("invalid animation accepted")
	}
	// Scroll the bottom target into view at the top of the scroll container.
	if err := a.ScrollIntoViewNode(5, "start", true, nil); err != nil {
		t.Fatalf("ScrollIntoViewNode: %v", err)
	}
	tt.Frame()
	tt.Frame()
	_, yAfter, _, _, ok := a.BoundsNode(5)
	if !ok {
		t.Fatal("bounds unavailable after scroll")
	}
	if math.Abs(float64(yAfter-y)) < 1 {
		t.Fatalf("scrollIntoView did not move target: before y=%v after y=%v", y, yAfter)
	}
}
