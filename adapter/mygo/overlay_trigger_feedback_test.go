package mygo

import (
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

// newOverlayTriggerFeedbackFixture builds a hover overlay whose trigger slot
// holds a ButtonBase with a Text child, plus a panel child Text.
func newOverlayTriggerFeedbackFixture(t *testing.T, triggerProps map[string]any) (*Adapter, *ui.Tester) {
	t.Helper()
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	styles := map[uint32]map[string]any{
		1: {"w": float64(120), "h": float64(36), "bg": "#dddddd"},
		2: {"h": float64(50), "bg": "#ffffff"},
		3: {"p": float64(20)},
	}
	btnProps := map[string]any{"label": "trigger-name", "style": float64(1)}
	for k, v := range triggerProps {
		btnProps[k] = v
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "Column", map[string]any{"style": float64(3)}),
		createNodeOp(2, "Overlay", map[string]any{
			"open": false, "triggerMode": "hover", "hoverDelay": float64(0), "leaveDelay": float64(0),
			"placement": "bottom", "offset": float64(4), "label": "panel-label", "style": float64(2),
		}),
		createNodeOp(3, "OverlayTrigger", map[string]any{}),
		createNodeOp(4, "ButtonBase", btnProps),
		createNodeOp(5, "Text", map[string]any{"text": "panel-text"}),
		createNodeOp(6, "Text", map[string]any{"text": "trigger-label"}),
		{Op: protocol.OpAddEvent, ID: 4, Event: "click", CbID: 17},
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(3, 4),
		insertChildOp(4, 6),
		insertChildOp(2, 5),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 400, 320)
	tt.Frame()
	tt.Frame()
	return a, tt
}

func TestOverlayTriggerChildTextDoesNotSwallowTriggerClick(t *testing.T) {
	a, tt := newOverlayTriggerFeedbackFixture(t, map[string]any{"accessExpanded": false})
	defer tt.Close()
	var gotID uint32
	var gotEvent string
	a.onEventFrameSync = func(id uint32, event string, _ map[string]any) {
		gotID, gotEvent = id, event
	}
	bb, ok := tt.Find("trigger-label")
	if !ok {
		t.Fatalf("trigger label not found; texts=%q", tt.Texts())
	}
	tt.ClickAt(bb.Center())
	if gotID != 4 || gotEvent != "click" {
		t.Fatalf("trigger click = id:%d event:%q, want id:4 event:click", gotID, gotEvent)
	}
}

func TestOverlayTriggerExpandedFollowsNativeOpen(t *testing.T) {
	_, tt := newOverlayTriggerFeedbackFixture(t, map[string]any{"accessExpanded": false, "role": "button"})
	defer tt.Close()
	bb, ok := tt.Find("trigger-label")
	if !ok {
		t.Fatalf("trigger label not found; texts=%q", tt.Texts())
	}
	info, ok := tt.AccessByRole(ui.RoleButton, "trigger-name")
	if !ok || info.Expanded {
		t.Fatalf("initial trigger access = %+v ok=%v, want expanded=false", info, ok)
	}
	tt.MoveTo(bb.Center())
	tt.Frame()
	info, ok = tt.AccessByRole(ui.RoleButton, "trigger-name")
	if !ok || !info.Expanded {
		t.Fatalf("hover-open trigger access = %+v ok=%v, want expanded=true", info, ok)
	}
}

func TestOverlayPanelContentRetiresBeforeShellExit(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	styles := map[uint32]map[string]any{
		1: {"w": float64(120), "h": float64(36), "bg": "#dddddd"},
		2: {"w": float64(160), "h": float64(60), "p": float64(8), "bg": "#ffffff"},
		3: {"p": float64(20), "bg": "#ffffff"},
		4: {"w": float64(100), "h": float64(40), "bg": "#ff0000"},
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "Column", map[string]any{"style": float64(3)}),
		createNodeOp(2, "Overlay", map[string]any{
			"open": true, "placement": "bottom", "offset": float64(4), "label": "panel-label",
			"style": float64(2),
			"motion": map[string]any{
				"duration": float64(200), "exitDuration": float64(200),
				"opacity": float64(0), "exitOpacity": float64(0),
			},
		}),
		createNodeOp(3, "OverlayTrigger", map[string]any{}),
		createNodeOp(4, "ButtonBase", map[string]any{"label": "trigger-label", "style": float64(1)}),
		createNodeOp(5, "Box", map[string]any{"style": float64(4)}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(3, 4),
		insertChildOp(2, 5),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 400, 320)
	defer tt.Close()
	tt.Frame()
	tt.Frame()
	pixel := func(x, y int) (r, g, b byte) {
		img := tt.Image()
		o := img.PixOffset(x, y)
		return img.Pix[o], img.Pix[o+1], img.Pix[o+2]
	}
	r, g, b := pixel(80, 80)
	if !(r > 200 && g < 80 && b < 80) {
		t.Fatalf("open panel content pixel = (%d,%d,%d), want red", r, g, b)
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "open", Value: false})
	tt.Frame()
	r, g, b = pixel(80, 80)
	if r > 240 && g < 80 && b < 80 {
		t.Fatalf("closing panel still painted child content: pixel = (%d,%d,%d), want blank shell", r, g, b)
	}
}
