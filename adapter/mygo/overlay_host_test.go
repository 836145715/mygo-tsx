package mygo

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

type overlayFixture struct {
	a    *Adapter
	tt   *ui.Tester
	over uint32
}

// newOverlayFixture builds a root Column containing one Overlay with a
// trigger-slot ButtonBase and a labeled panel child Text. Style IDs:
// 1 trigger (120x36), 2 panel (height 50), 3 root layout (padding 20),
// 4 optional panel width/height override.
func newOverlayFixture(t *testing.T, overlayProps map[string]any, rootStyle map[string]any, panelStyle map[string]any) *overlayFixture {
	t.Helper()
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	styles := map[uint32]map[string]any{
		1: {"w": float64(120), "h": float64(36), "bg": "#dddddd"},
		2: {"h": float64(50), "bg": "#ffffff"},
		3: {"p": float64(20)},
	}
	if rootStyle != nil {
		styles[3] = rootStyle
	}
	if panelStyle != nil {
		styles[2] = panelStyle
	}
	props := map[string]any{
		"open":  true,
		"label": "panel-label",
		"style": float64(2),
	}
	for k, v := range overlayProps {
		props[k] = v
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "Column", map[string]any{"style": float64(3)}),
		createNodeOp(2, "Overlay", props),
		createNodeOp(3, "OverlayTrigger", map[string]any{}),
		createNodeOp(4, "ButtonBase", map[string]any{"label": "trigger-label", "style": float64(1)}),
		createNodeOp(5, "Text", map[string]any{"text": "panel-text"}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(3, 4),
		insertChildOp(2, 5),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 400, 320)
	tt.Frame()
	tt.Frame()
	return &overlayFixture{a: a, tt: tt, over: 2}
}

func TestOverlayPlacementOffsetAlignAndMatchWidth(t *testing.T) {
	f := newOverlayFixture(t, map[string]any{
		"placement": "bottom",
		"align":     "start",
		"offset":    float64(12),
	}, nil, nil)
	trigger, ok := f.tt.Find("trigger-label")
	if !ok {
		t.Fatalf("trigger not found; texts=%q", f.tt.Texts())
	}
	panel, ok := f.tt.Find("panel-label")
	if !ok {
		t.Fatalf("panel not found; texts=%q", f.tt.Texts())
	}
	if d := panel.Y - (trigger.Y + trigger.H + 12); d < -0.5 || d > 0.5 {
		t.Fatalf("bottom offset placement Y=%v, want %v (trigger=%+v panel=%+v)", panel.Y, trigger.Y+trigger.H+12, trigger, panel)
	}
	if d := panel.X - trigger.X; d < -0.5 || d > 0.5 {
		t.Fatalf("align start X=%v, want %v", panel.X, trigger.X)
	}

	// Default offset for Overlay is 4 when omitted.
	f2 := newOverlayFixture(t, map[string]any{"placement": "bottom"}, nil, nil)
	tr2, _ := f2.tt.Find("trigger-label")
	pn2, _ := f2.tt.Find("panel-label")
	if d := pn2.Y - (tr2.Y + tr2.H + 4); d < -0.5 || d > 0.5 {
		t.Fatalf("default offset Y=%v, want %v", pn2.Y, tr2.Y+tr2.H+4)
	}

	// align center and end.
	fc := newOverlayFixture(t, map[string]any{"placement": "bottom", "align": "center"}, nil, nil)
	trc, _ := fc.tt.Find("trigger-label")
	pnc, _ := fc.tt.Find("panel-label")
	wantCenter := trc.X + trc.W/2 - pnc.W/2
	if d := pnc.X - wantCenter; d < -1 || d > 1 {
		t.Fatalf("align center X=%v, want ~%v (panel=%+v)", pnc.X, wantCenter, pnc)
	}
	fe := newOverlayFixture(t, map[string]any{"placement": "bottom", "align": "end"}, nil, nil)
	tre, _ := fe.tt.Find("trigger-label")
	pne, _ := fe.tt.Find("panel-label")
	if d := pne.X - (tre.X + tre.W - pne.W); d < -1 || d > 1 {
		t.Fatalf("align end X=%v, want ~%v", pne.X, tre.X+tre.W-pne.W)
	}

	// matchWidth makes the panel as wide as the anchor.
	fm := newOverlayFixture(t, map[string]any{"placement": "bottom", "matchWidth": true}, nil, nil)
	trm, _ := fm.tt.Find("trigger-label")
	pnm, _ := fm.tt.Find("panel-label")
	if d := pnm.W - trm.W; d < -0.5 || d > 0.5 {
		t.Fatalf("matchWidth panel W=%v, want anchor W=%v", pnm.W, trm.W)
	}
}

func TestOverlayFlipShiftAndClamp(t *testing.T) {
	// Anchor near the bottom: asking for bottom flips the panel above it.
	ff := newOverlayFixture(t, map[string]any{
		"placement": "bottom",
		"offset":    float64(8),
	}, map[string]any{"pt": float64(180), "pl": float64(20)}, map[string]any{"h": float64(120), "bg": "#ffffff"})
	tr, _ := ff.tt.Find("trigger-label")
	pn, ok := ff.tt.Find("panel-label")
	if !ok {
		t.Fatalf("flipped panel missing; texts=%q", ff.tt.Texts())
	}
	if !(pn.Y+pn.H <= tr.Y-8+0.5 && pn.Y < tr.Y) {
		t.Fatalf("expected flip above anchor: trigger=%+v panel=%+v", tr, pn)
	}

	// Anchor near the right edge: panel shifts left to stay in the window.
	fs := newOverlayFixture(t, map[string]any{
		"placement": "bottom",
		"align":     "start",
	}, map[string]any{"pt": float64(20), "pl": float64(300)}, map[string]any{"w": float64(140), "h": float64(50), "bg": "#ffffff"})
	pns, ok := fs.tt.Find("panel-label")
	if !ok {
		t.Fatalf("shifted panel missing; texts=%q", fs.tt.Texts())
	}
	if pns.X < 4-0.5 || pns.X+pns.W > 400-4+0.5 {
		t.Fatalf("panel not clamped inside window: panel=%+v", pns)
	}

	// edgeMargin controls the clamp inset (negative disables the margin).
	fe := newOverlayFixture(t, map[string]any{
		"placement":  "bottom",
		"align":      "start",
		"edgeMargin": float64(24),
	}, map[string]any{"pt": float64(20), "pl": float64(300)}, map[string]any{"w": float64(140), "h": float64(50), "bg": "#ffffff"})
	pne, _ := fe.tt.Find("panel-label")
	if pne.X+pne.W > 400-24+0.5 {
		t.Fatalf("edgeMargin clamp not applied: panel=%+v", pne)
	}
}

func TestOverlayDismissFocusReturnAndAutoFocus(t *testing.T) {
	f := newOverlayFixture(t, map[string]any{
		"open":      false,
		"autoFocus": true,
		"placement": "bottom",
		"offset":    float64(4),
	}, nil, nil)
	if f.tt.HasExactText("panel-text") {
		t.Fatal("panel visible before opening")
	}
	if err := f.tt.Click("trigger-label"); err != nil {
		t.Fatalf("click trigger: %v", err)
	}
	// Wait for change dispatch round trip / open prop.
	for i := 0; i < 5 && !f.tt.HasExactText("panel-text"); i++ {
		f.tt.Frame()
	}
	if !f.tt.HasExactText("panel-text") {
		t.Fatalf("panel did not open; texts=%q", f.tt.Texts())
	}
	if !f.tt.Focused("panel-label") {
		t.Fatalf("autoFocus did not focus panel; focused trigger=%v", f.tt.Focused("trigger-label"))
	}
	// Escape dismisses and restores focus to the trigger.
	f.tt.Key(0, ui.KeyEscape)
	for i := 0; i < 5 && f.tt.HasExactText("panel-text"); i++ {
		f.tt.Frame()
	}
	if f.tt.HasExactText("panel-text") {
		t.Fatal("Escape did not dismiss overlay")
	}
	if !f.tt.Focused("trigger-label") {
		t.Fatal("focus did not return to trigger after Escape")
	}
	// Outside press dismisses too.
	if err := f.tt.Click("trigger-label"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 5 && !f.tt.HasExactText("panel-text"); i++ {
		f.tt.Frame()
	}
	if !f.tt.HasExactText("panel-text") {
		t.Fatal("panel did not reopen")
	}
	f.tt.ClickAt(ui.Point{X: 390, Y: 310})
	for i := 0; i < 5 && f.tt.HasExactText("panel-text"); i++ {
		f.tt.Frame()
	}
	if f.tt.HasExactText("panel-text") {
		t.Fatal("outside click did not dismiss overlay")
	}
}

func TestOverlayNestedChildClosesWithParent(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	styles := map[uint32]map[string]any{
		1: {"w": float64(100), "h": float64(28), "bg": "#dddddd"},
		2: {"w": float64(120), "h": float64(40), "bg": "#ffffff"},
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "Column", map[string]any{"style": float64(2)}),
		// Parent overlay 2 -> trigger 3 -> button 4; panel child overlay 5.
		createNodeOp(2, "Overlay", map[string]any{"open": false, "label": "parent-panel"}),
		createNodeOp(3, "OverlayTrigger", map[string]any{}),
		createNodeOp(4, "ButtonBase", map[string]any{"label": "parent-trigger", "style": float64(1)}),
		createNodeOp(5, "Overlay", map[string]any{"open": false, "label": "child-panel", "placement": "right"}),
		createNodeOp(6, "OverlayTrigger", map[string]any{}),
		createNodeOp(7, "ButtonBase", map[string]any{"label": "child-trigger", "style": float64(1)}),
		createNodeOp(8, "Text", map[string]any{"text": "parent-body"}),
		createNodeOp(9, "Text", map[string]any{"text": "child-body"}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(3, 4),
		insertChildOp(2, 5),
		insertChildOp(5, 6),
		insertChildOp(6, 7),
		insertChildOp(2, 8),
		insertChildOp(5, 9),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 500, 360)
	tt.Frame()
	tt.Frame()

	if err := tt.Click("parent-trigger"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 6 && !tt.HasExactText("parent-body"); i++ {
		tt.Frame()
	}
	if !tt.HasExactText("parent-body") {
		t.Fatalf("parent did not open; texts=%q", tt.Texts())
	}
	if err := tt.Click("child-trigger"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 6 && !tt.HasExactText("child-body"); i++ {
		tt.Frame()
	}
	if !tt.HasExactText("child-body") {
		t.Fatalf("child did not open; texts=%q", tt.Texts())
	}
	// Escape closes only the topmost child.
	tt.Key(0, ui.KeyEscape)
	for i := 0; i < 6 && tt.HasExactText("child-body"); i++ {
		tt.Frame()
	}
	if tt.HasExactText("child-body") || !tt.HasExactText("parent-body") {
		t.Fatalf("Escape should close child only; texts=%q", tt.Texts())
	}
	// Closing the parent also resets/closes the nested child.
	if err := tt.Click("child-trigger"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 6 && !tt.HasExactText("child-body"); i++ {
		tt.Frame()
	}
	tt.Key(0, ui.KeyEscape)
	for i := 0; i < 6 && tt.HasExactText("child-body"); i++ {
		tt.Frame()
	}
	tt.Key(0, ui.KeyEscape)
	for i := 0; i < 6 && tt.HasExactText("parent-body"); i++ {
		tt.Frame()
	}
	if tt.HasExactText("parent-body") {
		t.Fatalf("parent did not close on Escape; texts=%q", tt.Texts())
	}
	// Reopening the parent must not auto-open the previously open child.
	if err := tt.Click("parent-trigger"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 6 && !tt.HasExactText("parent-body"); i++ {
		tt.Frame()
	}
	if tt.HasExactText("child-body") {
		t.Fatalf("nested child stayed open after parent reopened; texts=%q", tt.Texts())
	}
}

func TestOverlayHoverDelaysAndSafeArea(t *testing.T) {
	f := newOverlayFixture(t, map[string]any{
		"open":          false,
		"triggerMode":   "hover",
		"hoverDelay":    float64(50),
		"leaveDelay":    float64(80),
		"safeHoverArea": true,
	}, nil, nil)
	if err := f.tt.Hover("trigger-label"); err != nil {
		t.Fatal(err)
	}
	f.tt.Advance(10 * time.Millisecond)
	if f.tt.HasExactText("panel-text") {
		t.Fatal("hover opened before hoverDelay elapsed")
	}
	f.tt.Advance(60 * time.Millisecond)
	if !f.tt.HasExactText("panel-text") {
		t.Fatalf("hover did not open after hoverDelay; texts=%q", f.tt.Texts())
	}
	// Moving off trigger closes after leaveDelay.
	f.tt.MoveTo(ui.Point{X: 390, Y: 310})
	f.tt.Advance(10 * time.Millisecond)
	if !f.tt.HasExactText("panel-text") {
		t.Fatal("hover closed before leaveDelay")
	}
	f.tt.Advance(120 * time.Millisecond)
	if f.tt.HasExactText("panel-text") {
		t.Fatal("hover did not close after leaveDelay")
	}
}

func overlayPixel(tt *ui.Tester, x, y int) (uint8, uint8, uint8) {
	c := tt.Image().RGBAAt(x, y)
	return c.R, c.G, c.B
}

func TestOverlayMotionExitAndCloseOnResize(t *testing.T) {
	f := newOverlayFixture(t, map[string]any{
		"open": true,
		"motion": map[string]any{
			"duration":     float64(60),
			"exitDuration": float64(200),
			"scale":        float64(0.9),
			"y":            float64(6),
			"opacity":      float64(0),
		},
	}, map[string]any{"p": float64(20), "bg": "#0000ff"}, map[string]any{"h": float64(50), "bg": "#ff0000"})
	if !f.tt.HasExactText("panel-text") {
		t.Fatalf("panel missing after open; texts=%q", f.tt.Texts())
	}
	// Let the enter animation finish, then sample the panel background.
	f.tt.Advance(120 * time.Millisecond)
	panel, ok := f.tt.Find("panel-label")
	if !ok {
		t.Fatalf("panel not found; texts=%q", f.tt.Texts())
	}
	sx, sy := int(panel.X+6), int(panel.Y+6)
	r0, g0, b0 := overlayPixel(f.tt, sx, sy)
	if r0 < 200 || b0 > 80 {
		t.Fatalf("panel not red before close: rgb=(%d,%d,%d)", r0, g0, b0)
	}
	applyOps(t, f.a, protocol.Op{Op: protocol.OpSetProp, ID: f.over, Key: "open", Value: false})
	f.tt.Frame()
	// During the 200ms exit transition the panel still paints (partially faded).
	r1, g1, b1 := overlayPixel(f.tt, sx, sy)
	if !(r1 > b1) {
		t.Fatalf("panel disappeared immediately instead of playing exit transition: rgb=(%d,%d,%d)", r1, g1, b1)
	}
	f.tt.Advance(300 * time.Millisecond)
	r2, g2, b2 := overlayPixel(f.tt, sx, sy)
	if !(b2 > r2) {
		t.Fatalf("panel still painted after exit duration: rgb=(%d,%d,%d)", r2, g2, b2)
	}
	if f.tt.HasExactText("panel-text") {
		t.Fatal("panel still listed after exit duration")
	}

	// closeOnResize dismisses when the window changes size.
	r := newOverlayFixture(t, map[string]any{"open": true, "closeOnResize": true}, nil, nil)
	if !r.tt.HasExactText("panel-text") {
		t.Fatal("resize fixture not open")
	}
	r.tt.Resize(420, 340)
	r.tt.Frame()
	for i := 0; i < 4 && r.tt.HasExactText("panel-text"); i++ {
		r.tt.Frame()
	}
	if r.tt.HasExactText("panel-text") {
		t.Fatal("closeOnResize did not dismiss overlay")
	}
}

func TestOverlayBackdropAndModalFocusTrap(t *testing.T) {
	// Non-modal scrim click dismisses the panel.
	f := newOverlayFixture(t, map[string]any{
		"open":     true,
		"backdrop": true,
	}, nil, nil)
	if !f.tt.HasExactText("panel-text") {
		t.Fatal("backdrop fixture not open")
	}
	// The scrim sits below the panel: the panel background stays on top.
	if pb, ok := f.tt.Find("panel-label"); ok {
		pr, pg, pbv := overlayPixel(f.tt, int(pb.X+pb.W-4), int(pb.Y+pb.H-4))
		if pr < 200 || pg < 200 || pbv < 200 {
			t.Fatalf("scrim painted over panel: rgb=(%d,%d,%d)", pr, pg, pbv)
		}
	}
	f.tt.ClickAt(ui.Point{X: 390, Y: 310})
	for i := 0; i < 5 && f.tt.HasExactText("panel-text"); i++ {
		f.tt.Frame()
	}
	if f.tt.HasExactText("panel-text") {
		t.Fatal("backdrop click did not dismiss overlay")
	}

	// Modal mode traps focus inside the panel and restores focus on Escape.
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	ops := []protocol.Op{
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Button", map[string]any{"label": "outside-btn", "text": "outside"}),
		createNodeOp(3, "Overlay", map[string]any{"open": true, "modal": true, "label": "modal-panel"}),
		createNodeOp(4, "Button", map[string]any{"label": "inside-btn", "text": "inside"}),
		createNodeOp(5, "Text", map[string]any{"text": "modal-body"}),
		insertChildOp(1, 2),
		insertChildOp(1, 3),
		insertChildOp(3, 4),
		insertChildOp(3, 5),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 400, 300)
	tt.Frame()
	tt.Frame()
	if !tt.HasExactText("modal-body") {
		t.Fatalf("modal panel missing; texts=%q", tt.Texts())
	}
	if !tt.Focused("modal-panel") && !tt.Focused("inside-btn") {
		t.Fatalf("modal did not move focus into panel (outside focused=%v)", tt.Focused("outside-btn"))
	}
	// Tab stays inside the modal (focus trap).
	for i := 0; i < 4; i++ {
		tt.Key(0, ui.KeyTab)
		if tt.Focused("outside-btn") {
			t.Fatal("focus escaped modal layer on Tab")
		}
	}
	tt.Key(0, ui.KeyEscape)
	for i := 0; i < 5 && tt.HasExactText("modal-body"); i++ {
		tt.Frame()
	}
	if tt.HasExactText("modal-body") {
		t.Fatal("modal did not close on Escape")
	}
}

func TestOverlayModalDescriptionAndBlockedOutsideDismiss(t *testing.T) {
	f := newOverlayFixture(t, map[string]any{
		"open":             true,
		"modal":            true,
		"role":             "alertdialog",
		"label":            "Alert title",
		"description":      "Alert description text",
		"dismissOnOutside": false,
	}, nil, nil)
	dlg, ok := f.tt.AccessByRole(ui.RoleAlertDialog, "Alert title")
	if !ok {
		t.Fatalf("alertdialog missing; access=%+v", f.tt.AccessAll())
	}
	if dlg.Description != "Alert description text" {
		t.Fatalf("dialog description=%q, want %q", dlg.Description, "Alert description text")
	}
	// The blocked modal backdrop is an accessible full-window group and
	// absorbs outside presses instead of dismissing the dialog.
	var backdrop bool
	for _, a := range f.tt.AccessAll() {
		if a.Role == ui.RoleGroup && a.Name == "" && a.Bounds.W == 400 && a.Bounds.H == 320 {
			backdrop = true
		}
	}
	if !backdrop {
		t.Fatalf("blocked modal backdrop group missing; access=%+v", f.tt.AccessAll())
	}
	f.tt.ClickAt(ui.Point{X: 390, Y: 310})
	for i := 0; i < 4; i++ {
		f.tt.Frame()
	}
	if !f.tt.HasExactText("panel-text") {
		t.Fatal("outside click dismissed modal despite dismissOnOutside=false")
	}
	f.tt.Key(0, ui.KeyEscape)
	for i := 0; i < 5 && f.tt.HasExactText("panel-text"); i++ {
		f.tt.Frame()
	}
	if f.tt.HasExactText("panel-text") {
		t.Fatal("Escape did not dismiss modal with blocked outside press")
	}
}

func TestOverlayPanelFocusableRoleAndFocusTarget(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Overlay", map[string]any{
			"open": true, "triggerMode": "manual", "role": "menu",
			"label": "Actions", "focusable": true,
		}),
		createNodeOp(3, "Text", map[string]any{"text": "panel-body"}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
	)
	tt := ui.NewTester(func() { a.Render() }, 320, 240)
	tt.Frame()
	tt.Frame()
	menu, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
	if !ok {
		t.Fatalf("menu panel missing; access=%v", tt.AccessAll())
	}
	if !menu.Focusable || menu.Focused {
		t.Fatalf("menu panel initial state = %+v", menu)
	}
	// Focusing the Overlay host node targets the visible layer panel.
	a.FocusNode(2, false, false, false)
	tt.Frame()
	menu, ok = tt.AccessByRole(ui.RoleMenu, "Actions")
	if !ok || !menu.Focused {
		t.Fatalf("overlay focus did not target panel: %+v ok=%v", menu, ok)
	}
}

func TestOverlayPendingAnchorNodeHandleReference(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	styles := map[uint32]map[string]any{
		1: {"w": float64(100), "h": float64(30), "bg": "#dddddd"},
		2: {"h": float64(40), "bg": "#ffffff"},
		3: {"p": float64(20), "gap": float64(16)},
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "Column", map[string]any{"style": float64(3)}),
		createNodeOp(2, "Overlay", map[string]any{
			"open":      true,
			"label":     "pending-panel",
			"anchor":    map[string]any{"id": float64(3)},
			"placement": "bottom",
			"offset":    float64(6),
			"style":     float64(2),
		}),
		createNodeOp(3, "Box", map[string]any{"label": "target", "style": float64(1)}),
		createNodeOp(4, "Text", map[string]any{"text": "pending-body"}),
		insertChildOp(1, 2),
		insertChildOp(1, 3),
		insertChildOp(2, 4),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 360, 240)
	tt.Frame()
	tt.Frame()
	if !tt.HasExactText("pending-body") {
		t.Fatalf("pending anchor overlay did not open; texts=%q", tt.Texts())
	}
	target, ok := tt.Find("target")
	if !ok {
		t.Fatalf("target not found; texts=%q", tt.Texts())
	}
	panel, ok := tt.Find("pending-panel")
	if !ok {
		t.Fatalf("pending panel not found; texts=%q", tt.Texts())
	}
	if d := panel.Y - (target.Y + target.H + 6); d < -0.5 || d > 0.5 {
		t.Fatalf("pending anchor placement panel=%+v target=%+v", panel, target)
	}
	if d := panel.X - target.X; d < -0.5 || d > 0.5 {
		t.Fatalf("pending anchor align panel.X=%v target.X=%v", panel.X, target.X)
	}
}

func TestOverlayArrowAndFocusWithinStyle(t *testing.T) {
	// Arrow draws on the panel edge facing the anchor, outside the panel box.
	fa := newOverlayFixture(t, map[string]any{
		"placement": "bottom",
		"offset":    float64(16),
		"arrow":     true,
	}, map[string]any{"p": float64(20), "bg": "#0000ff"}, map[string]any{"h": float64(50), "bg": "#ff0000"})
	pa, ok := fa.tt.Find("panel-label")
	if !ok {
		t.Fatalf("arrow panel missing; texts=%q", fa.tt.Texts())
	}
	tra, _ := fa.tt.Find("trigger-label")
	ax, ay := int(tra.X+tra.W/2), int(pa.Y-3)
	ar, ag, ab := overlayPixel(fa.tt, ax, ay)
	if ab > 200 && ar < 60 && ag < 60 {
		t.Fatalf("arrow not drawn at facing edge: rgb=(%d,%d,%d)", ar, ag, ab)
	}
	fn := newOverlayFixture(t, map[string]any{
		"placement": "bottom",
		"offset":    float64(16),
	}, map[string]any{"p": float64(20), "bg": "#0000ff"}, map[string]any{"h": float64(50), "bg": "#ff0000"})
	pn, _ := fn.tt.Find("panel-label")
	trn, _ := fn.tt.Find("trigger-label")
	nx, ny := int(trn.X+trn.W/2), int(pn.Y-3)
	nr, ng, nb := overlayPixel(fn.tt, nx, ny)
	if !(nb > 200 && nr < 60 && ng < 60) {
		t.Fatalf("expected root blue without arrow, got rgb=(%d,%d,%d)", nr, ng, nb)
	}

	// focusWithin style state follows focus inside the auto-focused panel.
	ff := newOverlayFixture(t, map[string]any{
		"open":      true,
		"autoFocus": true,
	}, nil, map[string]any{
		"h": float64(50), "bg": "#ffffff",
		"borderWidth": float64(2), "borderColor": "#ff0000",
		"focusWithin": map[string]any{"borderColor": "#00ff00"},
	})
	pf, ok := ff.tt.Find("panel-label")
	if !ok {
		t.Fatalf("focusWithin panel missing; texts=%q", ff.tt.Texts())
	}
	fr, fg, fb := overlayPixel(ff.tt, int(pf.X+1), int(pf.Y+pf.H/2))
	if !(fg > fr+40 && fg > fb+40) {
		t.Fatalf("focusWithin border not green: rgb=(%d,%d,%d)", fr, fg, fb)
	}
}

func TestOverlayFollowsAnchorOnScrollAndResize(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	styles := map[uint32]map[string]any{
		1: {"w": float64(260), "h": float64(160), "bg": "#f0f0f0"},
		2: {"w": float64(240), "h": float64(600), "p": float64(10), "gap": float64(8)},
		3: {"w": float64(120), "h": float64(30), "bg": "#dddddd"},
		4: {"w": float64(90), "h": float64(40), "bg": "#ffffff"},
		5: {"w": float64(100), "h": float64(500)},
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "ScrollView", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Column", map[string]any{"style": float64(2)}),
		createNodeOp(3, "Overlay", map[string]any{
			"open": true, "label": "scroll-panel", "placement": "bottom", "offset": float64(6), "style": float64(4),
		}),
		createNodeOp(4, "OverlayTrigger", map[string]any{}),
		createNodeOp(5, "ButtonBase", map[string]any{"label": "scroll-trigger", "style": float64(3)}),
		createNodeOp(6, "Text", map[string]any{"text": "scroll-body"}),
		createNodeOp(7, "Box", map[string]any{"style": float64(5)}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(3, 4),
		insertChildOp(4, 5),
		insertChildOp(3, 6),
		insertChildOp(2, 7),
	}
	applyOps(t, a, ops...)
	tt := ui.NewTester(func() { a.Render() }, 360, 260)
	tt.Frame()
	tt.Frame()
	tr, ok := tt.Find("scroll-trigger")
	if !ok {
		t.Fatalf("scroll trigger missing; texts=%q", tt.Texts())
	}
	pn, ok := tt.Find("scroll-panel")
	if !ok {
		t.Fatalf("scroll panel missing; texts=%q", tt.Texts())
	}
	if d := pn.Y - (tr.Y + tr.H + 6); d < -0.5 || d > 0.5 {
		t.Fatalf("initial panel not below anchor: trigger=%+v panel=%+v", tr, pn)
	}
	// Scroll down inside the container; the layer follows the anchor.
	tt.Scroll(ui.Point{X: tr.X + tr.W/2, Y: tr.Y + tr.H/2}, 0, 40)
	tt.Frame()
	tr2, _ := tt.Find("scroll-trigger")
	pn2, ok := tt.Find("scroll-panel")
	if !ok {
		t.Fatalf("panel missing after scroll; texts=%q", tt.Texts())
	}
	if !(tr2.Y < tr.Y-1) {
		t.Fatalf("scroll did not move anchor: before=%+v after=%+v", tr, tr2)
	}
	if d := pn2.Y - (tr2.Y + tr2.H + 6); d < -0.5 || d > 0.5 {
		t.Fatalf("panel did not follow scrolled anchor: trigger=%+v panel=%+v", tr2, pn2)
	}
	// Resizing the window re-clamps/follows the anchor without losing the panel.
	tt.Resize(360, 220)
	tt.Frame()
	if !tt.HasExactText("scroll-body") {
		t.Fatalf("panel lost after resize; texts=%q", tt.Texts())
	}
}

func TestOverlayMotionAndArrowParsing(t *testing.T) {
	attr, err := compileOverlayMotion(map[string]any{
		"duration":     float64(160),
		"scale":        float64(0.9),
		"y":            float64(8),
		"opacity":      float64(0),
		"exitDuration": float64(120),
		"exitScale":    float64(0.95),
	})
	if err != nil {
		t.Fatalf("compileOverlayMotion: %v", err)
	}
	_ = attr
	if _, err := compileOverlayMotion(map[string]any{"duration": float64(160), "spring": "snappy"}); err == nil {
		t.Fatal("duration+spring accepted")
	}
	if _, err := compileOverlayMotion(map[string]any{"bogus": true}); err == nil {
		t.Fatal("unknown motion key accepted")
	}
	if _, err := compileOverlayMotion(map[string]any{"spring": "snappy", "scale": float64(0.9), "y": float64(4)}); err != nil {
		t.Fatalf("spring preset motion rejected: %v", err)
	}
	if _, err := compileOverlayMotion(map[string]any{
		"spring": map[string]any{"duration": float64(260), "bounce": float64(0)},
		"scale":  float64(0.9),
	}); err != nil {
		t.Fatalf("spring object motion rejected: %v", err)
	}
	arrow, err := parseOverlayArrow(map[string]any{"size": float64(8), "color": "#ff0000", "offset": float64(2)})
	if err != nil || !arrow.enabled || arrow.size != 8 || arrow.offset != 2 {
		t.Fatalf("parseOverlayArrow = %+v err=%v", arrow, err)
	}
	if _, err := parseOverlayArrow(map[string]any{"size": float64(-1)}); err == nil {
		t.Fatal("negative arrow size accepted")
	}
}
