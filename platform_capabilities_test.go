package mygotsx_test

import (
	"context"
	"image"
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
