package mygotsx_test

import (
	"context"
	"fmt"
	"image"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

func waitMountTexts(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, texts ...string) {
	t.Helper()
	waitCond(t, tt, ins, func() bool {
		for _, text := range texts {
			if !tt.HasExactText(text) {
				return false
			}
		}
		return true
	}, "mount")
}

func waitMountLabel(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, label string) {
	t.Helper()
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find(label)
		return ok
	}, "find "+label)
}

func pixelRGB(tt *ui.Tester, x, y int) (r, g, b uint8) {
	c := tt.Image().RGBAAt(x, y)
	return c.R, c.G, c.B
}

func assertPixel(t *testing.T, tt *ui.Tester, x, y int, wantR, wantG, wantB, tol uint8, what string) {
	t.Helper()
	r, g, b := pixelRGB(tt, x, y)
	diff := func(a, b uint8) int {
		if a > b {
			return int(a) - int(b)
		}
		return int(b) - int(a)
	}
	if diff(r, wantR) > int(tol) || diff(g, wantG) > int(tol) || diff(b, wantB) > int(tol) {
		t.Fatalf("%s at (%d,%d) = (%d,%d,%d), want ~(%d,%d,%d) ±%d", what, x, y, r, g, b, wantR, wantG, wantB, tol)
	}
}

func TestStyleCornersGradientsAndFocusRing(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { Column, Box, ButtonBase, ThemeProvider } from "@mygo-tsx/core";
export default function App() {
  return <ThemeProvider palette={() => ({ focus: "#00ff00", focusRingWidth: 2, focusRingOffset: 2 })}>
    <Column style={{ p: 16, gap: 12, w: "fill", h: "fill", bg: "#ffffff" }}>
      <Box label="corners-box" style={{ w: 80, h: 60, radius: [20, 0, 0, 0], bg: "#ff0000" }} />
      <Box label="clip-box" style={{ w: 80, h: 60, radius: 20, overflow: "clip", bg: "#0000ff" }}>
        <Box style={{ w: "fill", h: "fill", bg: "#00ff00" }} />
      </Box>
      <Box label="gradient-box" style={{
        w: 120, h: 40,
        bgGradient: { kind: "linear", angle: 90, from: "#ff0000", to: "#0000ff" },
      }} />
      <Box label="border-gradient-box" style={{
        w: 120, h: 40, borderWidth: 6, bg: "#000000",
        borderGradient: { kind: "linear", angle: 90, from: "#ff0000", to: "#00ff00" },
      }} />
      <ButtonBase label="no-ring" style={{ focusRing: false, w: 80, h: 32, p: 0, bg: "#000000", borderWidth: 0, fg: "#ffffff" }}>
        no ring
      </ButtonBase>
      <ButtonBase label="ring-box" style={{ focusRing: { color: "#ff00ff", offset: 4 }, w: 80, h: 32, p: 0, bg: "#000000", borderWidth: 0, fg: "#ffffff" }}>
        ring
      </ButtonBase>
    </Column>
  </ThemeProvider>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "no ring", "ring")

	// Per-corner radius: top-left is rounded, top-right/bottom-left stay square.
	corners, ok := tt.Find("corners-box")
	if !ok {
		t.Fatal("corners-box not found")
	}
	assertPixel(t, tt, int(corners.X+1), int(corners.Y+1), 255, 255, 255, 8, "rounded top-left corner")
	assertPixel(t, tt, int(corners.X+corners.W-2), int(corners.Y+2), 255, 0, 0, 8, "square top-right corner")
	assertPixel(t, tt, int(corners.X+2), int(corners.Y+corners.H-2), 255, 0, 0, 8, "square bottom-left corner")
	assertPixel(t, tt, int(corners.X+corners.W/2), int(corners.Center().Y), 255, 0, 0, 8, "corners-box center")

	// overflow:"clip" follows the rounded corners: the child's square corner is clipped.
	clip, ok := tt.Find("clip-box")
	if !ok {
		t.Fatal("clip-box not found")
	}
	assertPixel(t, tt, int(clip.X+1), int(clip.Y+1), 255, 255, 255, 8, "clip-box rounded clip corner")
	assertPixel(t, tt, int(clip.Center().X), int(clip.Center().Y), 0, 255, 0, 8, "clip-box center child")

	// Linear background gradient: red on the left, blue on the right, blend in the middle.
	grad, ok := tt.Find("gradient-box")
	if !ok {
		t.Fatal("gradient-box not found")
	}
	gy := int(grad.Center().Y)
	gr, gg, gb := pixelRGB(tt, int(grad.X+3), gy)
	if gr < 200 || gb > 80 || gg > 80 {
		t.Fatalf("gradient left = (%d,%d,%d), want red", gr, gg, gb)
	}
	gr, gg, gb = pixelRGB(tt, int(grad.X+grad.W-4), gy)
	if gb < 200 || gr > 80 || gg > 80 {
		t.Fatalf("gradient right = (%d,%d,%d), want blue", gr, gg, gb)
	}
	gr, gg, gb = pixelRGB(tt, int(grad.Center().X), gy)
	if gr < 90 || gb < 90 || gr > 170 || gb > 170 || gg > 40 {
		t.Fatalf("gradient middle = (%d,%d,%d), want red/blue blend", gr, gg, gb)
	}

	// Border gradient paints over borderColor along the border.
	bgrad, ok := tt.Find("border-gradient-box")
	if !ok {
		t.Fatal("border-gradient-box not found")
	}
	by := int(bgrad.Center().Y)
	br, bg, bb := pixelRGB(tt, int(bgrad.X+2), by)
	if br < 200 || bg > 80 || bb > 80 {
		t.Fatalf("border gradient left = (%d,%d,%d), want red", br, bg, bb)
	}
	br, bg, bb = pixelRGB(tt, int(bgrad.X+bgrad.W-3), by)
	if bg < 200 || br > 80 || bb > 80 {
		t.Fatalf("border gradient right = (%d,%d,%d), want green", br, bg, bb)
	}

	// Keyboard focus: the first button hides its ring (focusRing:false), the
	// second draws a custom magenta ring offset 4 DIPs outside.
	scanRing := func(r ui.Rect, want func(rr, gg, bb uint8) bool) (bool, int, uint8, uint8, uint8) {
		y := int(r.Center().Y)
		for dx := 1; dx <= 10; dx++ {
			x := int(r.X) - dx
			if x < 0 {
				continue
			}
			rr, gg, bb := pixelRGB(tt, x, y)
			if want(rr, gg, bb) {
				return true, dx, rr, gg, bb
			}
		}
		return false, 0, 0, 0, 0
	}
	noRing, ok := tt.Find("no-ring")
	if !ok {
		t.Fatal("no-ring not found")
	}
	tt.Key(0, ui.KeyTab)
	tt.Frame()
	if hit, dx, rr, gg, bb := scanRing(noRing, func(rr, gg, bb uint8) bool {
		return (rr > 180 && gg < 120 && bb > 180) || (rr < 120 && gg > 180 && bb < 120)
	}); hit {
		t.Fatalf("focusRing:false still painted a ring around %+v at x-%d: (%d,%d,%d)", noRing, dx, rr, gg, bb)
	}
	ringBox, ok := tt.Find("ring-box")
	if !ok {
		t.Fatal("ring-box not found")
	}
	tt.Key(0, ui.KeyTab)
	tt.Frame()
	if hit, _, _, _, _ := scanRing(ringBox, func(rr, gg, bb uint8) bool { return rr > 180 && gg < 120 && bb > 180 }); !hit {
		t.Fatalf("custom focus ring not painted around %+v", ringBox)
	}
}

// advanceToElapsed moves the Tester clock to start+elapsed exactly. Tester.Frame
// advances its clock by one 16ms refresh at the end of Advance, so the delta
// passed to Advance subtracts that refresh.
func advanceToElapsed(t *testing.T, tt *ui.Tester, start time.Time, elapsed time.Duration) {
	t.Helper()
	if elapsed <= 0 {
		return
	}
	delta := elapsed - tt.Now().Sub(start) - 16*time.Millisecond
	if delta < 0 {
		delta = 0
	}
	tt.Advance(delta)
	if got := tt.Now().Sub(start); got != elapsed {
		t.Fatalf("tester clock = %v since start, want %v", got, elapsed)
	}
}

// colorBounds returns the bounding box of blue pixels inside region of one
// cached frame.
func colorBounds(tt *ui.Tester, region ui.Rect) (int, int, int, int) {
	img := tt.Image()
	minX, maxX, minY, maxY := 1<<30, -1, 1<<30, -1
	x0, y0 := int(region.X), int(region.Y)
	x1, y1 := int(region.X+region.W), int(region.Y+region.H)
	for y := y0; y < y1; y++ {
		for x := x0; x < x1; x++ {
			c := img.RGBAAt(x, y)
			if c.B > 180 && c.R < 60 && c.G < 60 {
				if x < minX {
					minX = x
				}
				if x > maxX {
					maxX = x
				}
				if y < minY {
					minY = y
				}
				if y > maxY {
					maxY = y
				}
			}
		}
	}
	return minX, maxX, minY, maxY
}

func TestKeyframeLoopsDeterministicAndReduceMotion(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { Column, Box } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 16, gap: 10, bg: "#ffffff" }}>
    <Box label="pulse-box" style={{
      w: 80, h: 40, bg: "#ff0000",
      keyframes: { duration: 1000, repeat: "forever", opacity: [1, 0.25] },
    }} />
    <Box label="spin-frame" style={{ position: "relative", w: 60, h: 60, bg: "#ffffff" }}>
      <Box style={{
        position: "absolute", left: 10, top: 10, w: 40, h: 24, bg: "#0000ff",
        keyframes: { duration: 1000, repeat: "forever", rotate: [0, 360] },
      }} />
    </Box>
    <Box label="breathe-frame" style={{ position: "relative", w: 60, h: 60, bg: "#ffffff" }}>
      <Box style={{
        position: "absolute", left: 10, top: 10, w: 40, h: 40, bg: "#ff0000",
        keyframes: { duration: 1000, repeat: "forever", scale: [1, 0.5] },
      }} />
    </Box>
    <Box label="slide-frame" style={{ position: "relative", w: 100, h: 24, bg: "#ffffff" }}>
      <Box style={{
        position: "absolute", left: 10, top: 0, w: 40, h: 24, bg: "#00aa00",
        keyframes: { duration: 800, repeat: "forever", x: [0, 40] },
      }} />
    </Box>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountLabel(t, tt, ins, "pulse-box")

	// Loops run natively and keep the tester animating without JS frames.
	if !tt.Animating() {
		t.Fatal("keyframe loops did not start")
	}
	start := tt.Now()

	// Baseline samples at the tester's current clock (deterministic phase).
	pulse, _ := tt.Find("pulse-box")
	px, py := int(pulse.Center().X), int(pulse.Center().Y)
	pr0, pg0, pb0 := pixelRGB(tt, px, py)
	if pr0 < 240 || pg0 > 40 || pb0 > 40 {
		t.Fatalf("pulse start = (%d,%d,%d), want near red", pr0, pg0, pb0)
	}
	frame, ok := tt.Find("spin-frame")
	if !ok {
		t.Fatal("spin-frame not found")
	}
	spinBounds := func() (int, int) {
		minX, maxX, minY, maxY := colorBounds(tt, frame)
		if maxX < minX {
			t.Fatal("spin box not painted")
		}
		return maxX - minX + 1, maxY - minY + 1
	}
	w0, h0 := spinBounds()
	breathe, ok := tt.Find("breathe-frame")
	if !ok {
		t.Fatal("breathe-frame not found")
	}
	bx, by := int(breathe.X+13), int(breathe.Y+13)
	assertPixel(t, tt, bx, by, 255, 0, 0, 12, "breathe start edge")
	slide, ok := tt.Find("slide-frame")
	if !ok {
		t.Fatal("slide-frame not found")
	}
	sx, sy := int(slide.X+10+18), int(slide.Center().Y)
	sx2 := int(slide.X + 10 + 56)
	assertPixel(t, tt, sx, sy, 0, 170, 0, 12, "slide start")
	assertPixel(t, tt, sx2, sy, 255, 255, 255, 12, "slide right empty at start")

	// t=250ms: a 40x24 rectangle swaps bounding orientation after a quarter turn.
	advanceToElapsed(t, tt, start, 250*time.Millisecond)
	if w1, h1 := spinBounds(); w1 == w0 && h1 == h0 {
		t.Fatalf("spin quarter turn bounds unchanged (%dx%d)", w0, h0)
	}

	// t=400ms: x translation (800ms loop 0 -> 40) moved the box right.
	advanceToElapsed(t, tt, start, 400*time.Millisecond)
	assertPixel(t, tt, sx, sy, 255, 255, 255, 12, "slide moved away")
	assertPixel(t, tt, sx2, sy, 0, 170, 0, 12, "slide shifted box")

	// t=500ms: opacity 1 -> 0.25 over white is partial; scale 1 -> 0.5 has
	// shrunk the box away from the edge.
	advanceToElapsed(t, tt, start, 500*time.Millisecond)
	prMid, pgMid, pbMid := pixelRGB(tt, px, py)
	if prMid < 240 || pgMid < 70 || pgMid > 140 || pbMid < 70 || pbMid > 140 {
		t.Fatalf("pulse mid = (%d,%d,%d), want partial opacity over white", prMid, pgMid, pbMid)
	}
	assertPixel(t, tt, bx, by, 255, 255, 255, 12, "breathe half edge")

	// t=800ms: the slide loop wrapped to its start phase.
	advanceToElapsed(t, tt, start, 800*time.Millisecond)
	assertPixel(t, tt, sx, sy, 0, 170, 0, 12, "slide wrap")

	// t=1000ms: every 1s loop wrapped to its exact baseline frame.
	advanceToElapsed(t, tt, start, 1000*time.Millisecond)
	if pr1, pg1, pb1 := pixelRGB(tt, px, py); pr1 != pr0 || pg1 != pg0 || pb1 != pb0 {
		t.Fatalf("pulse full period = (%d,%d,%d), want wrapped start (%d,%d,%d)", pr1, pg1, pb1, pr0, pg0, pb0)
	}
	if w2, h2 := spinBounds(); w2 != w0 || h2 != h0 {
		t.Fatalf("spin full period bounds = %dx%d, want %dx%d", w2, h2, w0, h0)
	}
	assertPixel(t, tt, bx, by, 255, 0, 0, 12, "breathe wrap edge")

	// Reduced motion: motion channels rest; opacity can opt in with
	// nonMotion:true and keeps playing.
	eng2 := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsxReduce := `
import { Column, Box } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 16, bg: "#ffffff" }}>
    <Box label="spin-frame" style={{ position: "relative", w: 60, h: 60, bg: "#ffffff" }}>
      <Box style={{
        position: "absolute", left: 10, top: 10, w: 40, h: 40, bg: "#0000ff",
        keyframes: { duration: 1000, repeat: "forever", rotate: [0, 360] },
      }} />
    </Box>
    <Box label="pulse-box" style={{
      w: 80, h: 40, bg: "#ff0000",
      keyframes: { duration: 1000, repeat: "forever", opacity: [1, 0.25], nonMotion: true },
    }} />
  </Column>;
}`
	ins2, tt2 := loadTSX(t, eng2, tsxReduce, mygotsx.MountOptions{})
	defer closeAndDone(t, ins2, tt2)
	waitMountLabel(t, tt2, ins2, "pulse-box")
	tt2.SetReduceMotion(true)
	tt2.Frame()
	frame2, ok := tt2.Find("spin-frame")
	if !ok {
		t.Fatal("spin-frame (reduce motion) not found")
	}
	// Rotation rests at 360deg (same painted corner as 0deg).
	assertPixel(t, tt2, int(frame2.X+10+38), int(frame2.Y+10+2), 0, 0, 255, 12, "reduce motion spin rests")
	restImg := tt2.Image()
	restCached := image.NewRGBA(restImg.Rect)
	copy(restCached.Pix, restImg.Pix)
	pulse2, ok := tt2.Find("pulse-box")
	if !ok {
		t.Fatal("pulse-box (reduce motion) not found")
	}
	p2x, p2y := int(pulse2.Center().X), int(pulse2.Center().Y)
	prA, pgA, pbA := pixelRGB(tt2, p2x, p2y)
	start2 := tt2.Now()
	advanceToElapsed(t, tt2, start2, 400*time.Millisecond)
	prB, pgB, pbB := pixelRGB(tt2, p2x, p2y)
	if prB < 240 || absInt(int(pgA)-int(pgB)) < 30 || absInt(int(pbA)-int(pbB)) < 30 {
		t.Fatalf("nonMotion pulse under reduced motion = (%d,%d,%d) -> (%d,%d,%d), want opacity motion", prA, pgA, pbA, prB, pgB, pbB)
	}
	// The resting spin frame stays unchanged while reduced motion is on.
	nowImg := tt2.Image()
	nowCached := image.NewRGBA(nowImg.Rect)
	copy(nowCached.Pix, nowImg.Pix)
	same := true
	for y := int(frame2.Y); y < int(frame2.Y+frame2.H) && same; y++ {
		for x := int(frame2.X); x < int(frame2.X+frame2.W); x++ {
			if nowCached.RGBAAt(x, y) != restCached.RGBAAt(x, y) {
				same = false
				break
			}
		}
	}
	if !same {
		t.Fatal("rotation kept moving under reduced motion")
	}
	// Turn motion back on: the rotation loop resumes.
	tt2.SetReduceMotion(false)
	tt2.Frame()
	if !tt2.Animating() {
		t.Fatal("loops did not resume after motion re-enabled")
	}
	beforeImg := tt2.Image()
	beforeCached := image.NewRGBA(beforeImg.Rect)
	copy(beforeCached.Pix, beforeImg.Pix)
	tt2.Advance(125 * time.Millisecond)
	afterImg := tt2.Image()
	changed := false
	for y := int(frame2.Y); y < int(frame2.Y+frame2.H) && !changed; y++ {
		for x := int(frame2.X); x < int(frame2.X+frame2.W); x++ {
			if beforeCached.RGBAAt(x, y) != afterImg.RGBAAt(x, y) {
				changed = true
				break
			}
		}
	}
	if !changed {
		t.Fatal("rotation did not resume after motion re-enabled")
	}
}

func absInt(v int) int {
	if v < 0 {
		return -v
	}
	return v
}

func TestKeyframeCleanupAndValidation(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Show, Column, Box, Button } from "@mygo-tsx/core";
export default function App() {
  const on = signal(true);
  return <Column style={{ p: 16 }}>
    <Button onClick={() => on.set(!on.get())}>toggle-loop</Button>
    <Show when={() => on.get()}>
      <Box label="loop-box" style={{
        w: 40, h: 40, bg: "#0000ff",
        keyframes: { duration: 500, repeat: "forever", rotate: [0, 360] },
      }} />
    </Show>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "toggle-loop")
	if !tt.Animating() {
		t.Fatal("loop did not start")
	}
	if err := tt.Click("toggle-loop"); err != nil {
		t.Fatalf("click toggle-loop: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("loop-box")
		return !ok
	}, "loop-box hidden")
	tt.Frame()
	if tt.Animating() {
		t.Fatal("unmounted keyframe loop kept the frame clock running")
	}

	// Invalid style specs produce structured RenderError messages in DevMode.
	badCases := []struct{ name, style, want string }{
		{"bad_duration", `keyframes: { duration: 0, rotate: [0, 10] }`, "duration must be a positive"},
		{"no_channels", `keyframes: { duration: 500 }`, "at least one channel"},
		{"one_frame", `keyframes: { duration: 500, rotate: [0] }`, "at least two"},
		{"bad_repeat", `keyframes: { duration: 500, repeat: "always", rotate: [0, 10] }`, "repeat"},
		{"bad_easing", `keyframes: { duration: 500, rotate: [0, 10], easing: "wobble" }`, "unknown easing"},
		{"bad_corner", `radius: [1, 2, 3]`, "4 numbers"},
		{"bad_gradient", `bgGradient: { kind: "linear" }`, "from and to"},
	}
	for _, tc := range badCases {
		t.Run(tc.name, func(t *testing.T) {
			eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
			tsx := `import { Column, Box } from "@mygo-tsx/core";
export default function App() {
  return <Column><Box style={{ ` + tc.style + ` }} /></Column>;
}`
			ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
			if err != nil {
				t.Fatalf("LoadTSX compile: %v", err)
			}
			tt := ui.NewTester(func() { ins.Render() }, 240, 160)
			waitRenderError(t, tt, ins, tc.want)
			_ = ins.Close()
			tt.Frame()
			<-ins.Done()
			tt.Close()
		})
	}
}

func TestAdditionalStyleCapabilities(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Box, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const hits = signal(0);
  return <Column style={{ p: 10, gap: 8, bg: "#ffffff", w: "fill", h: "fill" }}>
    <Box label="percent-parent" style={{ position: "relative", w: 200, h: 80, bg: "#ffffff" }}>
      <Box label="percent-box" style={{ w: { percent: 50 }, h: { percent: 50 }, bg: "#ff0000" }} />
    </Box>
    <Box label="clip-box" style={{ w: 100, h: 40, bg: "#ff0000", clipInset: { right: 50, percent: true } }} />
    <Box label="size-box" style={{ size: 30, bg: "#0000ff" }} />
    <Box label="small" onClick={() => hits.set(hits.get() + 1)} style={{ w: 16, h: 16, bg: "#00aa00", hitSlop: 10 }} />
    <Text>{() => "hits:" + hits.get()}</Text>
    <Box label="origin-frame" style={{ position: "relative", w: 80, h: 80, bg: "#ffffff" }}>
      <Box style={{
        position: "absolute", left: 30, top: 30, w: 20, h: 10, bg: "#ff0000",
        origin: [0, 0], rotate: 180,
      }} />
    </Box>
    <Box label="translate-frame" style={{ position: "relative", w: 60, h: 40, bg: "#ffffff" }}>
      <Box style={{
        position: "absolute", left: 20, top: 20, w: 40, h: 20, bg: "#00aa00",
        translatePercent: [-50, -50],
      }} />
    </Box>
    <Box label="attach-frame" style={{ position: "relative", w: 80, h: 60, bg: "#ffffff" }}>
      <Box label="attached" style={{
        w: 20, h: 10, bg: "#0000ff",
        attach: { at: "bottomRight", self: "bottomRight" },
      }} />
    </Box>
    <Box label="logical-box" style={{ w: 40, h: 10, bg: "#000000", marginStart: 6, marginEnd: 4 }} />
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "hits:0")

	// Percent lengths resolve against the parent box.
	pbox, ok := tt.Find("percent-box")
	if !ok {
		t.Fatal("percent-box not found")
	}
	if diffF(pbox.W, 100) > 2 || diffF(pbox.H, 40) > 2 {
		t.Fatalf("percent-box = %+v, want 100x40", pbox)
	}

	// clipInset percent clips the right half away.
	clip, ok := tt.Find("clip-box")
	if !ok {
		t.Fatal("clip-box not found")
	}
	cy := int(clip.Center().Y)
	assertPixel(t, tt, int(clip.X+clip.W*0.25), cy, 255, 0, 0, 8, "clipInset visible left")
	assertPixel(t, tt, int(clip.X+clip.W*0.75), cy, 255, 255, 255, 8, "clipInset clipped right")

	// size shorthand sets both dimensions.
	sbox, ok := tt.Find("size-box")
	if !ok || diffF(sbox.W, 30) > 1 || diffF(sbox.H, 30) > 1 {
		t.Fatalf("size-box = %+v (%v), want 30x30", sbox, ok)
	}

	// hitSlop lets a click outside the 16x16 box still reach it.
	small, ok := tt.Find("small")
	if !ok {
		t.Fatal("small box not found")
	}
	outside := ui.Point{X: small.X + small.W/2 + 12, Y: small.Center().Y}
	tt.ClickAt(outside)
	waitMountTexts(t, tt, ins, "hits:1")

	// origin [0,0] + rotate 180 flips a 20x10 box to the other side of its top-left.
	oframe, ok := tt.Find("origin-frame")
	if !ok {
		t.Fatal("origin-frame not found")
	}
	assertPixel(t, tt, int(oframe.X+15), int(oframe.Y+25), 255, 0, 0, 12, "origin rotated box new place")
	assertPixel(t, tt, int(oframe.X+40), int(oframe.Y+40), 255, 255, 255, 12, "origin old place empty")

	// translatePercent shifts by half of the element's own size.
	tframe, ok := tt.Find("translate-frame")
	if !ok {
		t.Fatal("translate-frame not found")
	}
	assertPixel(t, tt, int(tframe.X+5), int(tframe.Y+15), 0, 170, 0, 12, "translatePercent moved box")
	assertPixel(t, tt, int(tframe.X+45), int(tframe.Y+25), 255, 255, 255, 12, "translatePercent old area empty")

	// attach places the element at the parent's bottom-right corner.
	frame, ok := tt.Find("attach-frame")
	if !ok {
		t.Fatal("attach-frame not found")
	}
	attached, ok := tt.Find("attached")
	if !ok {
		t.Fatal("attached not found")
	}
	if diffF(attached.X+attached.W, frame.X+frame.W) > 2 || diffF(attached.Y+attached.H, frame.Y+frame.H) > 2 {
		t.Fatalf("attached = %+v in frame %+v, want bottom-right aligned", attached, frame)
	}
}

func TestCapabilityEventsAndContentTransition(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Box, Button, Text } from "@mygo-tsx/core";
export default function App() {
  const log = signal("");
  const io = signal("");
  const count = signal(10);
  const word = signal("cat");
  const add = (s: string) => log.set(log.get() === "" ? s : log.get() + "," + s);
  const addIO = (s: string) => io.set(io.get() === "" ? s : io.get() + "," + s);
  return <Column style={{ p: 16, gap: 8, bg: "#ffffff" }}>
    <Box label="evt-box" focusable style={{ w: 80, h: 24, bg: "#eeeeee" }}
      onKeyDown={(e) => add("down:" + e.key)}
      onKeyUp={(e) => add("up:" + e.key)}
      onPress={(e) => add("press:" + e.value)}
      onWheel={(e) => { add("wheel:" + Math.round(e.dy)); return true; }}
      onPinch={(e) => add("pinch:" + Math.round(e.scale * 100))} />
    <Box label="inside-box" style={{ w: 60, h: 24, bg: "#dddddd" }}
      onPressInside={() => addIO("inside")}
      onPressOutside={() => addIO("outside")} />
    <Text>{() => log.get()}</Text>
    <Text>{() => io.get()}</Text>
    <Button onClick={() => count.set(count.get() + 1)}>inc</Button>
    <Text label="count-text" contentTransition={{ numeric: true, animation: { duration: 200 } }}>{() => String(count.get())}</Text>
    <Button onClick={() => word.set(word.get() === "cat" ? "car" : "cat")}>word</Button>
    <Text label="word-text" contentTransition={{ morph: true, animation: { duration: 200 } }}>{() => word.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "inc", "word")

	if err := tt.Focus("evt-box"); err != nil {
		t.Fatalf("Focus evt-box: %v", err)
	}
	tt.KeyPress(0, ui.KeyA)
	tt.KeyRelease(0, ui.KeyA)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("down:a,up:a") }, "keyup event")

	box, _ := tt.Find("evt-box")
	tt.PressButton(ui.Point{X: box.Center().X, Y: box.Center().Y}, 0, 1)
	tt.ReleaseButton(ui.Point{X: box.Center().X, Y: box.Center().Y}, 0)
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("down:a,up:a,press:true,press:false")
	}, "press event")

	tt.Wheel(ui.Point{X: box.Center().X, Y: box.Center().Y}, 0, -30, false, 0)
	waitCond(t, tt, ins, func() bool {
		return len(tt.Texts()) > 0 && containsText(tt.Texts(), "wheel:-30")
	}, "wheel event")

	tt.Pinch(ui.Point{X: box.Center().X, Y: box.Center().Y}, 1.5)
	waitCond(t, tt, ins, func() bool { return containsText(tt.Texts(), "pinch:150") }, "pinch event")

	inside, _ := tt.Find("inside-box")
	tt.ClickAt(inside.Center())
	waitCond(t, tt, ins, func() bool { return containsText(tt.Texts(), "inside") }, "pressinside event")
	tt.ClickAt(ui.Point{X: 550, Y: 360})
	waitCond(t, tt, ins, func() bool { return containsText(tt.Texts(), "outside") }, "pressoutside event")

	// Content transitions: numeric rolls digits and morph animates text via
	// native motion, settling to the new text.
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("idle before content transition")
	}
	if err := tt.Click("inc"); err != nil {
		t.Fatalf("Click inc: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("11") }, "numeric text updated")
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "numeric content transition starts")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("numeric content transition did not settle")
	}
	if err := tt.Click("word"); err != nil {
		t.Fatalf("Click word: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("car") }, "morph text updated")
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "morph content transition starts")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("morph content transition did not settle")
	}
}

func TestDraggableLongPressAndScrollSnap(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Column, Box, Button, ScrollView, Text } from "@mygo-tsx/core";
export default function App() {
  const offset = signal({ x: 0, y: 0 });
  const log = signal("");
  const scrollY = signal(0);
  const add = (s: string) => log.set(log.get() === "" ? s : log.get() + "," + s);
  return <Column style={{ p: 10, gap: 8, bg: "#ffffff" }}>
    <Box label="drag-box" style={{ w: 40, h: 40, bg: "#ff0000" }}
      draggable={{ axis: "both", rigid: true }}
      dragOffset={() => offset.get()}
      onDragging={(e) => add("drag:" + e.value)}
      onDragEnd={(e) => add("end:" + Math.round(e.velocity.x))}
      onSettle={(e) => add("settle:" + Math.round(e.offset.x) + "," + Math.round(e.offset.y))} />
    <Button onClick={() => offset.set({ x: 0, y: 0 })}>reset-drag</Button>
    <Box label="long-box" style={{ w: 60, h: 24, bg: "#00aa00" }} onLongPress={() => add("long")} />
    <Text>{() => log.get()}</Text>
    <ScrollView label="snap-scroll" scrollSnap="mandatory"
      onScrollMetrics={(e) => scrollY.set(Math.round(e.offset.y))}
      style={{ w: 120, h: 100, gap: 0, bg: "#ffffff" }}>
      <Box label="snap-row-0" style={{ size: 100, snapAlign: "start", bg: "#ff0000" }} />
      <Box label="snap-row-1" style={{ size: 100, snapAlign: "start", bg: "#00ff00" }} />
      <Box label="snap-row-2" style={{ size: 100, snapAlign: "start", bg: "#0000ff" }} />
    </ScrollView>
    <Text>{() => "scrollY:" + scrollY.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "reset-drag")
	start, ok := tt.Find("drag-box")
	if !ok {
		t.Fatal("drag-box not found")
	}

	// Native draggable follows the pointer and emits dragging/dragend/settle.
	from := ui.Point{X: start.Center().X, Y: start.Center().Y}
	tt.Drag(from, ui.Point{X: from.X + 30, Y: from.Y + 15})
	waitCond(t, tt, ins, func() bool { return containsText(tt.Texts(), "settle:30,15") }, "drag settle event")
	tt.Advance(2 * time.Second)
	moved, ok := tt.Find("drag-box")
	if !ok {
		t.Fatal("drag-box missing after drag")
	}
	if diffF(moved.X-start.X, 30) > 6 || diffF(moved.Y-start.Y, 15) > 6 {
		t.Fatalf("dragged box moved by (%v,%v), want ~(30,15)", moved.X-start.X, moved.Y-start.Y)
	}

	// JS dragOffset writes move the native offset back to rest.
	if err := tt.Click("reset-drag"); err != nil {
		t.Fatalf("Click reset-drag: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		r, ok := tt.Find("drag-box")
		return ok && diffF(r.X, start.X) < 4 && diffF(r.Y, start.Y) < 4
	}, "drag offset reset")
	texts := tt.Texts()
	if !containsText(texts, "drag:true") || !containsText(texts, "drag:false") || !containsText(texts, "end:") {
		t.Fatalf("drag events missing: %q", texts)
	}

	// Long press fires through the native touch hold path.
	long, ok := tt.Find("long-box")
	if !ok {
		t.Fatal("long-box not found")
	}
	tt.FingerDown(long.Center())
	tt.Advance(700 * time.Millisecond)
	tt.FingerUp(long.Center())
	waitCond(t, tt, ins, func() bool { return containsText(tt.Texts(), "long") }, "longpress event")

	// Scroll snap: a wheel scroll of 80px settles at the next snap point (100px).
	snapBox, ok := tt.Find("snap-scroll")
	if !ok {
		t.Fatal("snap-scroll not found")
	}
	tt.Scroll(ui.Point{X: snapBox.Center().X, Y: snapBox.Center().Y}, 0, 80)
	tt.Advance(1500 * time.Millisecond)
	// The second child (green) now fills the viewport; sample near the top.
	pr, pg, pb := pixelRGB(tt, int(snapBox.Center().X), int(snapBox.Y+8))
	if !(pg > 200 && pr < 80 && pb < 80) {
		t.Fatalf("snap scroll top pixel = (%d,%d,%d), texts=%q", pr, pg, pb, tt.Texts())
	}
}

func TestKeyframeColorAndGradientLoops(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { Column, Box } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 16, gap: 10, bg: "#ffffff" }}>
    <Box label="color-box" style={{
      w: 80, h: 40,
      keyframes: { duration: 1000, repeat: "forever", bg: ["#ff0000", "#0000ff"] },
    }} />
    <Box label="grad-box" style={{
      w: 120, h: 40,
      keyframes: {
        duration: 1000, repeat: "forever",
        bgGradient: [
          { kind: "linear", angle: 90, from: "#ff0000", to: "#ff0000" },
          { kind: "linear", angle: 90, from: "#0000ff", to: "#0000ff" },
        ],
      },
    }} />
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountLabel(t, tt, ins, "color-box")
	start := tt.Now()
	colorBox, _ := tt.Find("color-box")
	cx, cy := int(colorBox.Center().X), int(colorBox.Center().Y)
	gradBox, _ := tt.Find("grad-box")
	gx, gy := int(gradBox.X+gradBox.W/2), int(gradBox.Center().Y)

	r0, g0, b0 := pixelRGB(tt, cx, cy)
	gr0, gg0, gb0 := pixelRGB(tt, gx, gy)
	colorMoved := false
	gradMoved := false
	for ms := 100; ms <= 1000; ms += 100 {
		advanceToElapsed(t, tt, start, time.Duration(ms)*time.Millisecond)
		rr, gg, bb := pixelRGB(tt, gx, gy)
		cr, cg, cb := pixelRGB(tt, cx, cy)
		t.Logf("t=%dms grad=(%d,%d,%d) color=(%d,%d,%d)", ms, rr, gg, bb, cr, cg, cb)
		if cg > 60 {
			t.Fatalf("color keyframe green channel drifted: %d", cg)
		}
		if cr < r0-40 || cb > b0+40 {
			colorMoved = true
		}
		if absInt(int(rr)-int(gr0)) > 40 || absInt(int(bb)-int(gb0)) > 40 {
			gradMoved = true
		}
		if ms == 1000 && (cr != r0 || cb != b0) {
			t.Fatalf("color at 1000ms = (%d,%d), want (%d,%d)", cr, cb, r0, b0)
		}
	}
	if !colorMoved {
		t.Fatalf("color keyframe did not move from (%d,%d,%d)", r0, g0, b0)
	}
	if !gradMoved {
		t.Fatalf("gradient keyframe did not animate from (%d,%d,%d)", gr0, gg0, gb0)
	}
}

func TestMeasureTextAPI(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { Column, Text, measureText } from "@mygo-tsx/core";
export default function App() {
  const one = measureText("Hello world", { style: { fontFamily: "monospace", fontSize: 16 } });
  const wrap = measureText("Hello world this is a longer line to wrap", { style: { fontSize: 16 }, maxWidth: 80 });
  const trunc = measureText("Hello world this is a longer line to wrap", { style: { fontSize: 16, maxLines: 1 }, maxWidth: 80 });
  const getter = measureText("abc", { style: () => ({ fontSize: 20 }) });
  const lineInfo = measureText("ab\ncd", { style: { fontSize: 14 } });
  return <Column style={{ p: 10, gap: 4, bg: "#ffffff" }}>
    <Text>{() => "one:" + Math.round(one.width) + ":" + Math.round(one.height) + ":" + one.lineCount + ":" + one.lines.length}</Text>
    <Text>{() => "wrap:" + wrap.lineCount + ":" + Math.round(wrap.width) + ":" + Math.round(wrap.height) + ":" + wrap.lines.length}</Text>
    <Text>{() => "trunc:" + trunc.truncated + ":" + trunc.lineCount}</Text>
    <Text>{() => "getter:" + Math.round(getter.width) + ":" + getter.lineCount}</Text>
    <Text>{() => "lines:" + lineInfo.lineCount + ":" + lineInfo.lines.map((l) => l.start + "-" + l.end).join(",")}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		texts := tt.Texts()
		return containsText(texts, "one:") && containsText(texts, "wrap:") && containsText(texts, "getter:") && containsText(texts, "lines:")
	}, "measureText results")

	findPrefix := func(prefix string) string {
		for _, text := range tt.Texts() {
			if strings.HasPrefix(text, prefix) {
				return text
			}
		}
		t.Fatalf("missing text with prefix %q in %q", prefix, tt.Texts())
		return ""
	}
	one := findPrefix("one:")
	parts := strings.Split(one, ":")
	// "one:W:H:lineCount:lines.length"
	if len(parts) != 5 || parts[1] == "0" || parts[2] == "0" || parts[3] != "1" || parts[4] != "1" {
		t.Fatalf("single-line metrics = %q", one)
	}
	wrap := findPrefix("wrap:")
	// wrap:lineCount:width:height:lines.length
	wp := strings.Split(wrap, ":")
	if len(wp) != 5 {
		t.Fatalf("wrap metrics = %q", wrap)
	}
	var wLineCount, wWidth, wHeight, wLines int
	_, _ = fmt.Sscanf(wp[1], "%d", &wLineCount)
	_, _ = fmt.Sscanf(wp[2], "%d", &wWidth)
	_, _ = fmt.Sscanf(wp[3], "%d", &wHeight)
	_, _ = fmt.Sscanf(wp[4], "%d", &wLines)
	if wLineCount < 2 || wLines != wLineCount || wWidth > 82 || wHeight <= 0 {
		t.Fatalf("wrap metrics = %q", wrap)
	}
	if trunc := findPrefix("trunc:"); trunc != "trunc:true:1" {
		t.Fatalf("truncated metrics = %q", trunc)
	}
	if getter := findPrefix("getter:"); !strings.HasPrefix(getter, "getter:") || strings.HasSuffix(getter, ":0") || strings.Contains(getter, ":0:") {
		t.Fatalf("getter style metrics = %q", getter)
	}
	if lines := findPrefix("lines:"); lines != "lines:2:0-2,3-5" {
		t.Fatalf("line ranges = %q, want 2 lines [0-2, 3-5]", lines)
	}
}

func TestInputSelectionAndEditingAPI(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, createRef, Column, Row, Button, Input, Text } from "@mygo-tsx/core";
export default function App() {
  const val = signal("Hello");
  const status = signal("none");
  const ack = signal(0);
  const inputRef = createRef();
  const act = (fn: () => void) => {
    fn();
    ack.set(ack.get() + 1);
  };
  const read = () => {
    const h = inputRef.current;
    if (!h) { status.set("nohandle"); ack.set(ack.get() + 1); return; }
    const s = h.getSelection();
    status.set(s ? s.start + "-" + s.end : "none");
    ack.set(ack.get() + 1);
  };
  return <Column style={{ p: 10, gap: 6, bg: "#ffffff" }}>
    <Input label="Name" ref={inputRef} value={() => val.get()} onChange={(e: any) => val.set(String(e.value ?? ""))} />
    <Row style={{ gap: 4, wrap: true }}>
      <Button onClick={() => act(() => inputRef.current?.setSelection(0, 3))}>sel</Button>
      <Button onClick={() => act(() => inputRef.current?.setCaret(5))}>caret</Button>
      <Button onClick={() => act(() => inputRef.current?.selectAll())}>all</Button>
      <Button onClick={() => act(() => inputRef.current?.insertText("!"))}>insert</Button>
      <Button onClick={() => act(() => inputRef.current?.replaceText(0, 1, "Hi"))}>replace</Button>
      <Button onClick={read}>read</Button>
    </Row>
    <Text>{() => "val:" + val.get()}</Text>
    <Text>{() => "selState:" + status.get()}</Text>
    <Text>{() => "ack:" + ack.get()}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "sel", "caret", "all", "insert", "replace", "read", "val:Hello")

	ack := 0
	clickAndFrame := func(label string) {
		t.Helper()
		ack++
		if err := tt.Click(label); err != nil {
			t.Fatalf("Click %s: %v", label, err)
		}
		waitCond(t, tt, ins, func() bool {
			for _, text := range tt.Texts() {
				if text == fmt.Sprintf("ack:%d", ack) {
					return true
				}
			}
			return false
		}, fmt.Sprintf("%s handler ack %d", label, ack))
		// Let the posted host action run and the after-frame selection cache update.
		for i := 0; i < 3; i++ {
			tt.Frame()
		}
	}
	readSel := func(want string) {
		t.Helper()
		clickAndFrame("read")
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("selState:" + want) }, "selection "+want)
	}

	clickAndFrame("read")
	waitCond(t, tt, ins, func() bool { return containsText(tt.Texts(), "selState:") }, "initial selection")

	clickAndFrame("sel")
	readSel("0-3")
	clickAndFrame("caret")
	readSel("5-5")
	clickAndFrame("all")
	readSel("0-5")

	// Insert replaces the current selection (all text) with "!".
	clickAndFrame("insert")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("val:!") }, "insert text")
	clickAndFrame("read")
	readSel("1-1")

	// Replace range [0,1) with "Hi" and then collapse/insert at the caret.
	clickAndFrame("replace")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("val:Hi") }, "replace text")
	clickAndFrame("caret") // text is 2 runes; setCaret(5) clamps to 2
	clickAndFrame("insert")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("val:Hi!") }, "insert at clamped caret")
	clickAndFrame("read")
	readSel("3-3")
}

func TestHighlightTextProp(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 12, bg: "#ffffff" }}>
    <Text label="hl-text" style={{ fg: "#000000", bg: "#ffffff", fontSize: 18 }}
      highlightText={{ terms: ["world"], current: 0, color: "#ffff00", currentColor: "#ff8800" }}>
      hello world
    </Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "hello world")
	r, ok := tt.Find("hl-text")
	if !ok {
		t.Fatal("hl-text not found")
	}
	img := tt.Image()
	marked := 0
	for y := int(r.Y); y < int(r.Y+r.H); y++ {
		for x := int(r.X); x < int(r.X+r.W); x++ {
			c := img.RGBAAt(x, y)
			if c.R > 200 && c.G > 90 && c.B < 140 && c.R >= c.G {
				marked++
			}
		}
	}
	if marked < 10 {
		t.Fatalf("highlightText painted only %d marked pixels in %+v", marked, r)
	}
}

func TestPortalFocusScopeAndDismiss(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, createRef, Column, Row, Button, Portal, Text } from "@mygo-tsx/core";
export default function App() {
  const open = signal(false);
  const behindClicks = signal(0);
  const portalRef = createRef();
  return <Column style={{ p: 10, gap: 8, w: "fill", h: "fill", bg: "#ffffff" }}>
    <Button label="open-portal" onClick={() => open.set(true)}>open portal</Button>
    <Button label="behind-btn" onClick={() => behindClicks.set(behindClicks.get() + 1)}>behind</Button>
    <Text>{() => "behind:" + behindClicks.get()}</Text>
    <Portal ref={portalRef} open={() => open.get()} onChange={(e: any) => open.set(Boolean(e.value))}
      modal backdrop={() => "#00000060"} autoFocus
      style={{ w: 260, p: 16, gap: 8, radius: 12, bg: "#ffffff" }}>
      <Text>portal-content</Text>
      <Row style={{ gap: 6 }}>
        <Button label="inside-portal" onClick={() => open.set(false)}>inside</Button>
        <Button label="close-portal" onClick={() => portalRef.current?.close()}>close</Button>
      </Row>
    </Portal>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "open portal", "behind:0")

	if err := tt.Click("open-portal"); err != nil {
		t.Fatalf("Click open-portal: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("portal-content") }, "portal opens")

	// Focus is inside the modal scope and Tab cycles inside it.
	insideSeen := false
	for i := 0; i < 4; i++ {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tt.Focused("inside-portal") || tt.Focused("close-portal") {
			insideSeen = true
		}
		if tt.Focused("behind-btn") || tt.Focused("open-portal") {
			t.Fatalf("focus escaped the modal portal scope on Tab %d", i)
		}
	}
	if !insideSeen {
		t.Fatalf("focus never reached portal controls: texts=%q", tt.Texts())
	}

	// Pressing the backdrop outside the panel dismisses and does not click the
	// behind button beneath the modal layer.
	tt.ClickAt(ui.Point{X: 560, Y: 390})
	waitCond(t, tt, ins, func() bool { return !containsText(tt.Texts(), "portal-content") }, "portal dismisses on outside press")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("behind:0") }, "behind click blocked")

	// Reopen: Escape dismisses and focus returns to the opener.
	if err := tt.Click("open-portal"); err != nil {
		t.Fatalf("reopen portal: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("portal-content") }, "portal reopens")
	tt.Key(0, ui.KeyEscape)
	waitCond(t, tt, ins, func() bool { return !containsText(tt.Texts(), "portal-content") }, "portal dismisses on Escape")
	waitCond(t, tt, ins, func() bool { return tt.Focused("open-portal") }, "focus restored to opener")

	// Imperative handle close also works.
	if err := tt.Click("open-portal"); err != nil {
		t.Fatalf("open portal for handle: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("portal-content") }, "portal opens again")
	if err := tt.Click("close-portal"); err != nil {
		t.Fatalf("Click close-portal: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return !containsText(tt.Texts(), "portal-content") }, "portal handle close")
}

func containsText(texts []string, want string) bool {
	for _, text := range texts {
		if text == want || (len(text) > len(want) && strings.Contains(text, want)) {
			return true
		}
	}
	return false
}

func diffF(a, b float32) float32 {
	if a > b {
		return a - b
	}
	return b - a
}

func TestStateTransitionsInterpolateAndRetarget(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { Column, ButtonBase, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 16, bg: "#ffffff" }}>
    <ButtonBase label="hover-box" style={{
      w: 100, h: 40, p: 0, borderWidth: 0, bg: "#ff0000",
      hover: { bg: "#0000ff" },
      animate: { duration: 400, easing: "linear", colors: true },
    }}>
      <Text style={{ fg: "#ffffff" }}>hover</Text>
    </ButtonBase>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "hover")
	r, ok := tt.Find("hover-box")
	if !ok {
		t.Fatal("hover-box not found")
	}
	tt.Advance(50 * time.Millisecond)
	x, y := int(r.X+r.W-8), int(r.Center().Y)
	assertPixel(t, tt, x, y, 255, 0, 0, 12, "hover rest red")

	// Enter hover: at 200ms of 400ms linear the color is halfway red->blue.
	tt.MoveTo(ui.Point{X: r.Center().X, Y: r.Center().Y})
	tt.Advance(200 * time.Millisecond)
	mr, mg, mb := pixelRGB(tt, x, y)
	if mr < 95 || mr > 170 || mb < 95 || mb > 170 || mg > 30 {
		t.Fatalf("hover mid = (%d,%d,%d), want red/blue midpoint", mr, mg, mb)
	}

	// Interrupt mid-flight by leaving: retargets from the current color
	// toward red without snapping (red increases, blue decreases).
	tt.MoveTo(ui.Point{X: 500, Y: 350})
	tt.Advance(100 * time.Millisecond)
	ir, ig, ib := pixelRGB(tt, x, y)
	if ig > 30 || ir <= mr || ib >= mb {
		t.Fatalf("hover retarget = (%d,%d,%d) from (%d,%d,%d), want smooth return toward red", ir, ig, ib, mr, mg, mb)
	}
	tt.Advance(time.Second)
	assertPixel(t, tt, x, y, 255, 0, 0, 12, "hover settled red")
}
