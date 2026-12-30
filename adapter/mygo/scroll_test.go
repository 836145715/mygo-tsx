package mygo

import (
	"image/color"
	"math"
	"sync"
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

type recordedScrollEvent struct {
	event   string
	payload map[string]any
}

func addEventOp(id uint32, event string, cbID uint32) protocol.Op {
	return protocol.Op{Op: protocol.OpAddEvent, ID: id, Event: event, CbID: cbID}
}

func scrollTestOps(fade any, extras ...protocol.Op) []protocol.Op {
	ops := []protocol.Op{
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(200), "h": float64(120), "bg": "#ffffff"},
			2: {"w": float64(200), "h": float64(30.0), "bg": "#ff0000"},
			3: {"w": float64(200), "gap": float64(0)},
		}},
	}
	props := map[string]any{"style": float64(1), "label": "scroll-box"}
	if fade != nil {
		props["fadeEdges"] = fade
	}
	ops = append(ops,
		protocol.Op{Op: protocol.OpCreateNode, ID: 1, Type: "ScrollView", Props: props},
		protocol.Op{Op: protocol.OpCreateNode, ID: 2, Type: "Column", Props: map[string]any{"style": float64(3)}},
	)
	next := uint32(3)
	for i := 0; i < 20; i++ {
		ops = append(ops, protocol.Op{Op: protocol.OpCreateNode, ID: next, Type: "Box", Props: map[string]any{"style": float64(2)}})
		ops = append(ops, protocol.Op{Op: protocol.OpInsertChild, Parent: 2, Child: next})
		next++
	}
	ops = append(ops, protocol.Op{Op: protocol.OpInsertChild, Parent: 1, Child: 2})
	ops = append(ops, extras...)
	return ops
}

func scrollMetricsOK(t *testing.T, a *Adapter, id uint32) map[string]any {
	t.Helper()
	m, ok := a.ScrollMetricsNode(id)
	if !ok {
		t.Fatalf("ScrollMetricsNode(%d) not available", id)
	}
	return m
}

func numField(t *testing.T, m map[string]any, group, key string) float64 {
	t.Helper()
	g, ok := m[group].(map[string]any)
	if !ok {
		t.Fatalf("metrics group %q missing: %+v", group, m)
	}
	v, ok := g[key].(float64)
	if !ok {
		t.Fatalf("metrics %s.%s missing: %+v", group, key, m)
	}
	return v
}

func edgeField(t *testing.T, m map[string]any, key string) bool {
	t.Helper()
	e, ok := m["edges"].(map[string]any)
	if !ok {
		t.Fatalf("metrics edges missing: %+v", m)
	}
	v, ok := e[key].(bool)
	if !ok {
		t.Fatalf("metrics edges.%s missing: %+v", key, m)
	}
	return v
}

func samplePixel(tt *ui.Tester, x, y float32) color.RGBA {
	return tt.Image().RGBAAt(int(x), int(y))
}

func TestAdapterScrollViewFadeReachableAndDynamic(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a, scrollTestOps(true)...)
	tt := ui.NewTester(func() { a.Render() }, 260, 160)
	tt.Frame()
	tt.Frame()
	tt.Frame()

	box, ok := tt.Find("scroll-box")
	if !ok {
		t.Fatal("scroll-box missing")
	}
	cx := box.Center().X
	topY := box.Y + 2
	bottomY := box.Y + box.H - 3
	// At the start: top is solid red, bottom fades to the white surface.
	if px := samplePixel(tt, cx, topY); px.R != 0xff || px.G != 0 {
		t.Fatalf("start top pixel = %+v, want solid red", px)
	}
	if px := samplePixel(tt, cx, bottomY); px.R < 240 || px.G < 100 {
		t.Fatalf("start bottom pixel = %+v, want faded toward white", px)
	}
	if px := samplePixel(tt, cx, box.Center().Y); px.R != 0xff || px.G != 0 {
		t.Fatalf("start middle pixel = %+v, want solid red", px)
	}

	// Partway down both edges fade; middle stays solid.
	if err := a.ScrollToNode(1, float32(math.NaN()), 100, false, nil); err != nil {
		t.Fatalf("ScrollToNode: %v", err)
	}
	tt.Frame()
	tt.Frame()
	if px := samplePixel(tt, cx, topY); px.G < 100 {
		t.Fatalf("mid top pixel = %+v, want faded", px)
	}
	if px := samplePixel(tt, cx, bottomY); px.G < 100 {
		t.Fatalf("mid bottom pixel = %+v, want faded", px)
	}
	if px := samplePixel(tt, cx, box.Center().Y); px.G != 0 {
		t.Fatalf("mid center pixel = %+v, want solid red", px)
	}

	// At the end the top fades and the bottom is solid again.
	if err := a.ScrollToNode(1, float32(math.NaN()), float32(math.MaxFloat32), false, nil); err != nil {
		t.Fatalf("ScrollToNode(end): %v", err)
	}
	tt.Frame()
	tt.Frame()
	m := scrollMetricsOK(t, a, 1)
	if !edgeField(t, m, "atEnd") || edgeField(t, m, "bottom") || !edgeField(t, m, "top") {
		t.Fatalf("end edges = %+v", m["edges"])
	}
	if px := samplePixel(tt, cx, topY); px.G < 100 {
		t.Fatalf("end top pixel = %+v, want faded", px)
	}
	if px := samplePixel(tt, cx, bottomY); px.G != 0 {
		t.Fatalf("end bottom pixel = %+v, want solid red", px)
	}

	// Dynamic fadeEdges: disabling clears the mask; "always" fades even an
	// unreachable edge.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 1, Key: "fadeEdges", Value: false})
	tt.Frame()
	tt.Frame()
	if px := samplePixel(tt, cx, topY); px.G != 0 {
		t.Fatalf("disabled fade top pixel = %+v, want solid red", px)
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 1, Key: "fadeEdges", Value: map[string]any{"mode": "always", "size": float64(20)}})
	tt.Frame()
	tt.Frame()
	if px := samplePixel(tt, cx, topY); px.G < 100 {
		t.Fatalf("always fade top pixel = %+v, want faded", px)
	}
	if px := samplePixel(tt, cx, bottomY); px.G < 100 {
		t.Fatalf("always fade bottom pixel = %+v, want faded", px)
	}
	if err := a.ScrollToNode(1, 0, 0, false, nil); err != nil {
		t.Fatalf("ScrollToNode(0): %v", err)
	}
	tt.Frame()
	tt.Frame()
	if px := samplePixel(tt, cx, topY); px.G < 100 {
		t.Fatalf("always fade at start top pixel = %+v, want faded", px)
	}
}

func TestAdapterScrollMetricsEventsAndControl(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	extras := []protocol.Op{
		addEventOp(1, "scroll", 11),
		addEventOp(1, "scrollmetrics", 12),
		addEventOp(1, "edgeschange", 13),
		addEventOp(1, "viewportchange", 14),
		addEventOp(1, "contentchange", 15),
	}
	applyOps(t, a, scrollTestOps(nil, extras...)...)
	var mu sync.Mutex
	var events []recordedScrollEvent
	a.SetOnEvent(func(nodeID uint32, event string, payload map[string]any) {
		if nodeID != 1 {
			return
		}
		mu.Lock()
		events = append(events, recordedScrollEvent{event: event, payload: payload})
		mu.Unlock()
	})
	tt := ui.NewTester(func() { a.Render() }, 260, 160)
	for i := 0; i < 4; i++ {
		tt.Frame()
	}
	m := scrollMetricsOK(t, a, 1)
	if vw, vh := numField(t, m, "viewport", "width"), numField(t, m, "viewport", "height"); vw != 200 || vh != 120 {
		t.Fatalf("viewport = %v x %v, want 200x120", vw, vh)
	}
	if ch := numField(t, m, "content", "height"); ch != 600 {
		t.Fatalf("content height = %v, want 600", ch)
	}
	if maxY := numField(t, m, "maxOffset", "y"); maxY != 480 {
		t.Fatalf("maxY = %v, want 480", maxY)
	}
	if !edgeField(t, m, "bottom") || edgeField(t, m, "top") || !edgeField(t, m, "atStart") || edgeField(t, m, "atEnd") {
		t.Fatalf("initial edges = %+v", m["edges"])
	}
	mu.Lock()
	initial := map[string]int{}
	for _, e := range events {
		initial[e.event]++
	}
	events = nil
	mu.Unlock()
	for _, name := range []string{"scroll", "scrollmetrics", "edgeschange", "viewportchange", "contentchange"} {
		if initial[name] != 1 {
			t.Fatalf("initial event %q count = %d, want 1 (all=%v)", name, initial[name], initial)
		}
	}

	// No metrics change: extra frames emit nothing (dedupe/no busy loop).
	for i := 0; i < 4; i++ {
		tt.Frame()
	}
	mu.Lock()
	if len(events) != 0 {
		mu.Unlock()
		t.Fatalf("idle frames emitted events: %+v", events)
	}
	mu.Unlock()

	// Programmatic scrollTo moves the content and emits coalesced events.
	if err := a.ScrollToNode(1, float32(math.NaN()), 80, false, nil); err != nil {
		t.Fatalf("ScrollToNode: %v", err)
	}
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	m = scrollMetricsOK(t, a, 1)
	if y := numField(t, m, "offset", "y"); y != 80 {
		t.Fatalf("offset.y = %v, want 80", y)
	}
	if !edgeField(t, m, "top") || !edgeField(t, m, "bottom") || edgeField(t, m, "atStart") || edgeField(t, m, "atEnd") {
		t.Fatalf("mid edges = %+v", m["edges"])
	}
	mu.Lock()
	counts := map[string]int{}
	for _, e := range events {
		counts[e.event]++
	}
	events = nil
	mu.Unlock()
	if counts["scroll"] != 1 || counts["scrollmetrics"] != 1 || counts["edgeschange"] != 1 {
		t.Fatalf("scrollTo events = %v", counts)
	}
	if counts["viewportchange"] != 0 || counts["contentchange"] != 0 {
		t.Fatalf("scrollTo emitted unrelated events: %v", counts)
	}

	// scrollBy moves relative to the current offset.
	if err := a.ScrollByNode(1, 0, 30, false, nil); err != nil {
		t.Fatalf("ScrollByNode: %v", err)
	}
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	if y := numField(t, scrollMetricsOK(t, a, 1), "offset", "y"); y != 110 {
		t.Fatalf("scrollBy offset.y = %v, want 110", y)
	}

	// Native wheel scroll also updates metrics and edges.
	box, _ := tt.Find("scroll-box")
	tt.Scroll(ui.Point{X: box.Center().X, Y: box.Center().Y}, 0, 60)
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	if y := numField(t, scrollMetricsOK(t, a, 1), "offset", "y"); y <= 110 {
		t.Fatalf("wheel did not move scroll view: y = %v", y)
	}

	// "end" reaches the bottom limit and updates edges.
	if err := a.ScrollToNode(1, float32(math.NaN()), float32(math.MaxFloat32), false, nil); err != nil {
		t.Fatalf("ScrollToNode(end): %v", err)
	}
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	m = scrollMetricsOK(t, a, 1)
	if y, maxY := numField(t, m, "offset", "y"), numField(t, m, "maxOffset", "y"); y != maxY {
		t.Fatalf("end y = %v, want %v", y, maxY)
	}
	if !edgeField(t, m, "atEnd") || edgeField(t, m, "bottom") || !edgeField(t, m, "top") {
		t.Fatalf("end edges = %+v", m["edges"])
	}

	// Reduced motion honors animated scrollTo immediately.
	tt.SetReduceMotion(true)
	if err := a.ScrollToNode(1, float32(math.NaN()), 40, true, nil); err != nil {
		t.Fatalf("ScrollToNode(animated): %v", err)
	}
	tt.Frame()
	tt.Frame()
	if y := numField(t, scrollMetricsOK(t, a, 1), "offset", "y"); y != 40 {
		t.Fatalf("reduced-motion animated scrollTo y = %v, want 40", y)
	}
	// Invalid animation specs are rejected before scheduling UI work.
	if err := a.ScrollToNode(1, float32(math.NaN()), 10, true, map[string]any{"bogus": true}); err == nil {
		t.Fatal("invalid scroll animation accepted")
	}
	if err := a.ScrollByNode(1, 0, 10, true, map[string]any{"duration": "slow"}); err == nil {
		t.Fatal("invalid scrollBy animation accepted")
	}
}

func TestAdapterScrollResizeMetrics(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": "fill", "h": "fill"},
			2: {"w": "fill", "h": float64(100), "bg": "#ffffff"},
			3: {"w": "fill", "h": float64(300), "bg": "#ff0000"},
		}},
		protocol.Op{Op: protocol.OpCreateNode, ID: 1, Type: "Column", Props: map[string]any{"style": float64(1)}},
		protocol.Op{Op: protocol.OpCreateNode, ID: 2, Type: "ScrollView", Props: map[string]any{"style": float64(2), "label": "fill-scroll"}},
		protocol.Op{Op: protocol.OpCreateNode, ID: 3, Type: "Box", Props: map[string]any{"style": float64(3)}},
		protocol.Op{Op: protocol.OpInsertChild, Parent: 2, Child: 3},
		protocol.Op{Op: protocol.OpInsertChild, Parent: 1, Child: 2},
		addEventOp(2, "viewportchange", 21),
		addEventOp(2, "contentchange", 22),
	)
	var mu sync.Mutex
	var events []recordedScrollEvent
	a.SetOnEvent(func(nodeID uint32, event string, payload map[string]any) {
		mu.Lock()
		events = append(events, recordedScrollEvent{event: event, payload: payload})
		mu.Unlock()
	})
	tt := ui.NewTester(func() { a.Render() }, 260, 160)
	for i := 0; i < 4; i++ {
		tt.Frame()
	}
	m := scrollMetricsOK(t, a, 2)
	if vw := numField(t, m, "viewport", "width"); vw != 260 {
		t.Fatalf("initial viewport width = %v, want 260", vw)
	}
	if ch := numField(t, m, "content", "height"); ch != 300 {
		t.Fatalf("initial content height = %v, want 300", ch)
	}
	mu.Lock()
	events = nil
	mu.Unlock()
	tt.Resize(200, 160)
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	m = scrollMetricsOK(t, a, 2)
	if vw := numField(t, m, "viewport", "width"); vw != 200 {
		t.Fatalf("resized viewport width = %v, want 200", vw)
	}
	if cw := numField(t, m, "content", "width"); cw != 200 {
		t.Fatalf("resized content width = %v, want 200", cw)
	}
	mu.Lock()
	sawViewport := false
	for _, e := range events {
		if e.event == "viewportchange" {
			sawViewport = true
		}
	}
	mu.Unlock()
	if !sawViewport {
		t.Fatal("resize did not emit viewportchange")
	}
}
