package mygo

import (
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func TestDrawDisplayListCacheAndReactiveUpdates(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(40), "h": float64(40)},
			2: {"w": "fill", "h": "fill", "bg": "#ffffff"},
		}},
		createNodeOp(1, "Box", map[string]any{"style": float64(2)}),
		createNodeOp(2, "Draw", map[string]any{
			"label": "draw-cache",
			"style": float64(1),
			"layers": []any{
				map[string]any{"shape": "rect", "fill": "#ff0000"},
			},
		}),
		insertChildOp(1, 2),
	)
	tt := ui.NewTester(func() { a.Render() }, 120, 120)
	defer tt.Close()
	tt.Frame()

	if got := a.DrawCompileCount(); got != 1 {
		t.Fatalf("DrawCompileCount after mount = %d, want 1", got)
	}
	if px := tt.Image().RGBAAt(20, 20); px.R < 200 || px.G > 60 || px.B > 60 {
		t.Fatalf("initial draw pixel = %v, want red", px)
	}
	// Frames with no prop changes must reuse the compiled display list.
	for i := 0; i < 4; i++ {
		tt.Frame()
	}
	if got := a.DrawCompileCount(); got != 1 {
		t.Fatalf("DrawCompileCount changed without prop updates: %d", got)
	}

	// A reactive layers update compiles once and repaints to the new fill.
	applyOps(t, a, protocol.Op{
		Op: protocol.OpSetProp, ID: 2, Key: "layers",
		Value: []any{map[string]any{"shape": "circle", "fill": "#0000ff"}},
	})
	tt.Frame()
	if got := a.DrawCompileCount(); got != 2 {
		t.Fatalf("DrawCompileCount after layers update = %d, want 2", got)
	}
	if px := tt.Image().RGBAAt(20, 20); px.B < 200 || px.R > 60 {
		t.Fatalf("updated draw pixel = %v, want blue", px)
	}
	// Clearing layers restores an empty static display list.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "layers", Value: nil})
	tt.Frame()
	if got := a.DrawCompileCount(); got != 3 {
		t.Fatalf("DrawCompileCount after layers reset = %d, want 3", got)
	}
	if px := tt.Image().RGBAAt(20, 20); px.R < 240 || px.G < 240 || px.B < 240 {
		t.Fatalf("reset draw pixel = %v, want white background", px)
	}
}

func TestDrawPathDataParserSubset(t *testing.T) {
	cmds, err := parseDrawPathData("M0,0 1,0 1,1 z", "d")
	if err != nil {
		t.Fatalf("parse path data: %v", err)
	}
	if len(cmds) != 4 {
		t.Fatalf("commands = %d, want 4 (M + implicit L + implicit L + z)", len(cmds))
	}
	if cmds[0].op != 'M' || cmds[1].op != 'L' || cmds[2].op != 'L' || cmds[3].op != 'z' {
		t.Fatalf("command ops = %q %q %q %q", cmds[0].op, cmds[1].op, cmds[2].op, cmds[3].op)
	}
	rel, err := parseDrawPathData("m.1.2 l.3 0 .0.4 q.1 0 .2 .2", "d")
	if err != nil {
		t.Fatalf("parse relative path data: %v", err)
	}
	if len(rel) != 4 || rel[0].op != 'm' || rel[1].op != 'l' || rel[2].op != 'l' || rel[3].op != 'q' {
		t.Fatalf("relative commands = %#v", rel)
	}
	if _, err := parseDrawPathData("M0 0 A1 1 0 0 1 2 2", "d"); err == nil {
		t.Fatal("unsupported arc path command was accepted")
	}
}
