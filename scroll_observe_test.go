package mygotsx_test

import (
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func hasRuntimeText(tt *ui.Tester, sub string) bool {
	for _, text := range tt.Texts() {
		if strings.Contains(text, sub) {
			return true
		}
	}
	return false
}

// TestRuntimeScrollViewObservabilityAndFade covers the generic ScrollView
// scroll capability end to end: signal write-back props, callbacks, NodeHandle
// scrollTo/scrollBy/getScrollMetrics, resize metrics, reduced motion and
// adaptive edge-fade pixels, driven by Tester wheel/click/resize only.
func TestRuntimeScrollViewObservabilityAndFade(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, createRef, ScrollView, Column, Row, Box, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const offset = signal({ x: 0, y: 0 });
  const viewport = signal({ width: 0, height: 0 });
  const content = signal({ width: 0, height: 0 });
  const edges = signal({ top: false, bottom: false, left: false, right: false, atStart: true, atEnd: true });
  const scrollCalls = signal(0);
  const edgeCalls = signal(0);
  const viewportCalls = signal(0);
  const metricsOut = signal("none");
  const scrollRef = createRef();
  const rows = [];
  for (let i = 0; i < 20; i++) {
    rows.push(<Box key={i} style={{ w: "fill", h: 30, bg: "#ff0000", shrink: 0 }} />);
  }
  const edgeText = (e: any) =>
    (e.top ? "T" : "-") + (e.bottom ? "B" : "-") + (e.left ? "L" : "-") +
    (e.right ? "R" : "-") + (e.atStart ? "S" : "-") + (e.atEnd ? "E" : "-");
  const readMetrics = () => {
    const m = scrollRef.current && scrollRef.current.getScrollMetrics();
    metricsOut.set(m ? "y=" + Math.round(m.offset.y) + " maxY=" + Math.round(m.maxOffset.y) + " h=" + Math.round(m.content.height) : "null");
  };
  return <Column style={{ w: "fill", h: "fill", bg: "#ffffff", gap: 0 }}>
    <ScrollView
      ref={scrollRef}
      label="scroll-box"
      fadeEdges={{ size: 24 }}
      keepScrollbars={false}
      scrollOffset={offset}
      viewportSize={viewport}
      contentSize={content}
      edges={edges}
      onScroll={() => scrollCalls.update((n) => n + 1)}
      onEdgesChange={() => edgeCalls.update((n) => n + 1)}
      onViewportChange={() => viewportCalls.update((n) => n + 1)}
      style={{ w: "fill", h: 120, bg: "#ffffff" }}
    >
      <Column style={{ w: "fill", gap: 0 }}>{rows}</Column>
    </ScrollView>
    <Text label="metrics-main" style={{ fg: "#000000", h: 18, noWrap: true }}>
      {() => "y=" + Math.round(offset.get().y) + " edges=" + edgeText(edges.get()) +
        " scroll=" + scrollCalls.get() + " edgecb=" + edgeCalls.get()}
    </Text>
    <Text label="metrics-sizes" style={{ fg: "#000000", h: 18, noWrap: true }}>
      {() => "vp=" + Math.round(viewport.get().width) + "x" + Math.round(viewport.get().height) +
        " content=" + Math.round(content.get().width) + "x" + Math.round(content.get().height) +
        " vpCalls=" + viewportCalls.get() + " metrics=" + metricsOut.get()}
    </Text>
    <Row style={{ gap: 4, p: 4 }}>
      <Button label="to-100" onClick={() => scrollRef.current && scrollRef.current.scrollTo({ y: 100 })}>to-100</Button>
      <Button label="by-30" onClick={() => scrollRef.current && scrollRef.current.scrollBy({ y: 30 })}>by-30</Button>
      <Button label="to-end" onClick={() => scrollRef.current && scrollRef.current.scrollTo({ y: "end" })}>to-end</Button>
      <Button label="read-metrics" onClick={readMetrics}>read-metrics</Button>
      <Button label="to-top-animated" onClick={() => scrollRef.current && scrollRef.current.scrollTo({ y: 0, animated: true })}>to-top-animated</Button>
    </Row>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return hasRuntimeText(tt, "y=0 edges=-B--S-") && hasRuntimeText(tt, "content=600x600")
	}, "scroll metrics initial")
	if _, ok := tt.Find("scroll-box"); !ok {
		t.Fatal("scroll-box missing")
	}
	box, _ := tt.Find("scroll-box")
	cx := box.Center().X
	topY := box.Y + 2
	bottomY := box.Y + box.H - 3
	// Initial: top solid red, bottom faded to the white background.
	if px := tt.Image().RGBAAt(int(cx), int(topY)); px.R != 0xff || px.G != 0 {
		t.Fatalf("initial top pixel = %+v, want solid red", px)
	}
	if px := tt.Image().RGBAAt(int(cx), int(bottomY)); px.R < 240 || px.G < 100 {
		t.Fatalf("initial bottom pixel = %+v, want faded", px)
	}
	if hasRuntimeText(tt, "scroll=0") {
		t.Fatal("initial scroll callback did not fire")
	}

	// Native wheel scroll updates offset/edges signals and callbacks.
	tt.Scroll(ui.Point{X: box.Center().X, Y: box.Center().Y}, 0, 80)
	waitCond(t, tt, ins, func() bool {
		return hasRuntimeText(tt, "edges=TB----") && !hasRuntimeText(tt, "scroll=0")
	}, "wheel metrics")
	if !hasRuntimeText(tt, "y=80 ") {
		t.Fatalf("wheel offset text missing y=80; texts=%v", tt.Texts())
	}
	if px := tt.Image().RGBAAt(int(cx), int(topY)); px.G < 100 {
		t.Fatalf("wheel top pixel = %+v, want faded", px)
	}

	// Programmatic scrollTo/scrollBy and cached getScrollMetrics via ref.
	if err := tt.Click("to-100"); err != nil {
		t.Fatalf("Click to-100: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return hasRuntimeText(tt, "y=100 ") }, "scrollTo 100")
	if err := tt.Click("by-30"); err != nil {
		t.Fatalf("Click by-30: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return hasRuntimeText(tt, "y=130 ") }, "scrollBy 30")
	if err := tt.Click("read-metrics"); err != nil {
		t.Fatalf("Click read-metrics: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return hasRuntimeText(tt, "metrics=y=130 maxY=480 h=600")
	}, "getScrollMetrics")
	if px := tt.Image().RGBAAt(int(cx), int(box.Center().Y)); px.R != 0xff || px.G != 0 {
		t.Fatalf("mid center pixel = %+v, want solid red", px)
	}

	// End: bottom edge solid, top faded, atEnd true.
	if err := tt.Click("to-end"); err != nil {
		t.Fatalf("Click to-end: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return hasRuntimeText(tt, "y=480 edges=T----E")
	}, "scrollTo end")
	if px := tt.Image().RGBAAt(int(cx), int(bottomY)); px.G != 0 {
		t.Fatalf("end bottom pixel = %+v, want solid red", px)
	}
	if px := tt.Image().RGBAAt(int(cx), int(topY)); px.G < 100 {
		t.Fatalf("end top pixel = %+v, want faded", px)
	}

	// Resize updates viewportSize and invokes onViewportChange (initial
	// snapshot + resize = 2 calls).
	tt.Resize(420, 300)
	waitCond(t, tt, ins, func() bool {
		return hasRuntimeText(tt, "vp=420x120") && hasRuntimeText(tt, "content=420x600") && hasRuntimeText(tt, "vpCalls=2")
	}, "resize viewport metrics")

	// Reduced motion: animated scrollTo jumps immediately.
	tt.SetReduceMotion(true)
	if err := tt.Click("to-top-animated"); err != nil {
		t.Fatalf("Click to-top-animated: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return hasRuntimeText(tt, "y=0 edges=-B--S-")
	}, "reduced-motion animated scrollTo")
	closeAndDone(t, ins, tt)
}
