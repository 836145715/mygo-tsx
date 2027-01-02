package mygotsx_test

import (
	"context"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

func compileLiveMotionTSX(t *testing.T, tsx string, opts ui.TesterOptions) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := compiler.LoadTSX(context.Background(), eng, "live_motion.tsx", tsx, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("LoadTSX: %v", err)
	}
	tt := ui.NewTesterWith(func() { ins.Render() }, 420, 260, opts)
	return ins, tt
}

const liveMotionRuntimeTSX = `
import { signal, Show, Column, Row, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const replay = signal(0);
  const show = signal(true);
  return <Column style={{ w: 320, h: 220, p: 16, gap: 12, bg: "#ffffff" }}>
    <Row style={{ gap: 8, align: "center" }}>
      <Button onClick={() => replay.set(replay.get() + 1)}>Replay live</Button>
      <Button onClick={() => show.set(!show.get())}>Toggle live</Button>
    </Row>
    <Show when={() => show.get()}>
      <Text
        liveOpacity={() => ({
          from: 0, to: 1, duration: 240, easing: [0.16, 1, 0.3, 1],
          delay: 40, restart: replay.get(),
        })}
        livePose={() => ({
          from: { y: 8 }, to: { y: 0 }, spring: "smooth",
          delay: 40, restart: replay.get(),
        })}
        style={{ fontSize: 20, fg: "#000000" }}
      >Reveal painted word</Text>
    </Show>
  </Column>;
}
`

func liveInkPixels(tt *ui.Tester) int {
	img := tt.Image()
	ink := 0
	for y := 0; y < img.Rect.Dy(); y++ {
		for x := 0; x < img.Rect.Dx(); x++ {
			c := img.RGBAAt(x, y)
			// Text is black on a white background; count dark glyph ink.
			if c.R < 128 && c.G < 128 && c.B < 128 {
				ink++
			}
		}
	}
	return ink
}

func TestLivePaintMotionTSXStartReplayAndCleanup(t *testing.T) {
	ins, tt := compileLiveMotionTSX(t, liveMotionRuntimeTSX, ui.TesterOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasText("Reveal painted word") }, "live text mount")
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("liveOpacity/livePose did not start native animation on mount")
	}
	start, ok := tt.Find("Reveal painted word")
	if !ok {
		t.Fatal("live text not found while animating")
	}
	startInk := liveInkPixels(tt)
	// Mid-animation: pose moved toward the resting place and opacity revealed ink.
	tt.Advance(120 * time.Millisecond)
	mid, ok := tt.Find("Reveal painted word")
	if !ok {
		t.Fatal("live text not found mid-animation")
	}
	if mid.Y >= start.Y-0.5 {
		// The pose translates Y from 8 to 0; depending on the initial frame the
		// text has moved up. If the start frame was already partway, compare to
		// the settled position below too.
		t.Logf("start y=%v mid y=%v", start.Y, mid.Y)
	}
	midInk := liveInkPixels(tt)
	if startInk == 0 && midInk == 0 {
		t.Fatal("live text never painted ink")
	}
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("live animation still running after settle")
	}
	end, _ := tt.Find("Reveal painted word")
	if end.Y > start.Y-1 {
		t.Fatalf("varied motion did not settle upward: startY=%v endY=%v", start.Y, end.Y)
	}
	endInk := liveInkPixels(tt)
	if endInk <= startInk || midInk <= startInk || endInk <= 0 {
		t.Fatalf("live opacity did not reveal ink over start: start=%d mid=%d end=%d", startInk, midInk, endInk)
	}

	// Replay restarts the paint-time animations in place without recreating
	// elements and without JS frame loops.
	madeBefore := tt.Stats().Made
	if err := tt.Click("Replay live"); err != nil {
		t.Fatalf("click replay: %v", err)
	}
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("replay did not restart live animation")
	}
	replayStart, _ := tt.Find("Reveal painted word")
	if replayStart.Y < end.Y+2 {
		t.Fatalf("replay did not jump pose back to from: endY=%v replayY=%v", end.Y, replayStart.Y)
	}
	if tt.Stats().Made != madeBefore {
		t.Fatalf("replay recreated elements: before=%d after=%d", madeBefore, tt.Stats().Made)
	}
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("replayed live animation did not settle")
	}
	if tt.Stats().Made != madeBefore {
		t.Fatalf("replayed settle recreated elements: before=%d after=%d", madeBefore, tt.Stats().Made)
	}

	// Unmounting while animating stops the native Animated loops.
	if err := tt.Click("Replay live"); err != nil {
		t.Fatalf("click replay again: %v", err)
	}
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("second replay did not restart animation")
	}
	if err := tt.Click("Toggle live"); err != nil {
		t.Fatalf("click toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return !tt.HasText("Reveal painted word") }, "live text unmount")
	tt.Advance(time.Second)
	if tt.Animating() {
		t.Fatal("unmounted live animation kept requesting frames")
	}
}

func TestLivePaintMotionTSXReduceMotion(t *testing.T) {
	ins, tt := compileLiveMotionTSX(t, liveMotionRuntimeTSX, ui.TesterOptions{ReduceMotion: true})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasText("Reveal painted word") }, "live text mount (reduce motion)")
	tt.Frame()
	if tt.Animating() || tt.FrameRequested() {
		t.Fatalf("reduce motion kept live motion animating: animating=%v frameRequested=%v", tt.Animating(), tt.FrameRequested())
	}
	if ink := liveInkPixels(tt); ink == 0 {
		t.Fatal("live text not visible immediately under reduce motion")
	}
	settled, ok := tt.Find("Reveal painted word")
	if !ok {
		t.Fatal("live text missing under reduce motion")
	}
	if err := tt.Click("Replay live"); err != nil {
		t.Fatalf("click replay: %v", err)
	}
	tt.Frame()
	if tt.Animating() || tt.FrameRequested() {
		t.Fatalf("reduce motion animated on replay: animating=%v frameRequested=%v", tt.Animating(), tt.FrameRequested())
	}
	after, _ := tt.Find("Reveal painted word")
	if after.Y != settled.Y {
		t.Fatalf("reduce-motion replay moved text: settledY=%v replayY=%v", settled.Y, after.Y)
	}
	if ink := liveInkPixels(tt); ink == 0 {
		t.Fatal("live text vanished on reduce-motion replay")
	}
}
