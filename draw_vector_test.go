package mygotsx_test

import (
	"context"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

func nearColor(px [4]uint8, r, g, b uint8, tol int) bool {
	d := func(a, b uint8) int {
		if a > b {
			return int(a - b)
		}
		return int(b - a)
	}
	return d(px[0], r) <= tol && d(px[1], g) <= tol && d(px[2], b) <= tol && px[3] >= 200
}

func TestDrawVectorShapesPaintsAndNormalization(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 3 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { Column, Row, Draw } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 0, gap: 0, bg: "#ffffff" }}>
    <Row style={{ gap: 0 }}>
      <Draw label="d-grad" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", x: 0.25, y: 0.25, w: 0.5, h: 0.5, radius: 8,
          fill: { type: "linear", from: "#ff0000", to: "#0000ff", angle: 90 } },
      ]} />
      <Draw label="d-circle" style={{ w: 64, h: 64 }} layers={[
        { shape: "circle", cx: 0.5, cy: 0.5, r: 0.4, fill: "#00ff00" },
      ]} />
      <Draw label="d-ellipse" style={{ w: 64, h: 64 }} layers={[
        { shape: "ellipse", cx: 0.5, cy: 0.5, rx: 0.4, ry: 0.2, fill: "#ff00ff" },
      ]} />
      <Draw label="d-checker" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", fill: { type: "checker", cell: 8, colorA: "#ffffff", colorB: "#000000" } },
      ]} />
      <Draw label="d-arc" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", fill: "#ffffff" },
        { shape: "arc", cx: 0.5, cy: 0.5, r: 0.35, startAngle: -90, endAngle: 90,
          stroke: "#ff0000", strokeWidth: 4 },
      ]} />
      <Draw label="d-ring" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", fill: "#ffffff" },
        { shape: "ring", cx: 0.5, cy: 0.5, r: 0.45, thickness: 0.2, fill: "#00ff00" },
      ]} />
      <Draw label="d-path" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", fill: "#ffffff" },
        { shape: "path", commands: [["M", 0.2, 0.8], ["L", 0.5, 0.2], ["L", 0.8, 0.8], ["Z"]], fill: "#0000ff" },
      ]} />
      <Draw label="d-line" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", fill: "#ffffff" },
        { shape: "line", x1: 0.1, y1: 0.5, x2: 0.9, y2: 0.5, stroke: "#008000", strokeWidth: 6 },
      ]} />
    </Row>
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	for _, label := range []string{"d-grad", "d-circle", "d-ellipse", "d-checker", "d-arc", "d-ring", "d-path", "d-line"} {
		waitFind(t, tt, ins, label)
	}
	tt.Frame()

	// Linear gradient spans the rect bounds (left red -> right blue).
	left, _ := rectPixel(tt, "d-grad", 19, 32)
	right, _ := rectPixel(tt, "d-grad", 45, 32)
	if !(left[0] > 170 && left[2] < 90) || !(right[2] > 170 && right[0] < 90) {
		t.Fatalf("gradient pixels left=%v right=%v, want red -> blue", left, right)
	}
	// Rounded corner outside the rect stays background white.
	corner, _ := rectPixel(tt, "d-grad", 17, 17)
	if !nearColor(corner, 255, 255, 255, 6) {
		t.Fatalf("gradient rounded corner pixel=%v, want white background", corner)
	}

	// Circle and ellipse normalized to node size.
	circle, _ := rectPixel(tt, "d-circle", 32, 32)
	if !nearColor(circle, 0, 255, 0, 12) {
		t.Fatalf("circle center pixel=%v, want green", circle)
	}
	circleCorner, _ := rectPixel(tt, "d-circle", 3, 3)
	if !nearColor(circleCorner, 255, 255, 255, 6) {
		t.Fatalf("circle corner pixel=%v, want white background", circleCorner)
	}
	ellipse, _ := rectPixel(tt, "d-ellipse", 32, 32)
	if !nearColor(ellipse, 255, 0, 255, 12) {
		t.Fatalf("ellipse center pixel=%v, want magenta", ellipse)
	}
	ellipseTop, _ := rectPixel(tt, "d-ellipse", 32, 8)
	if !nearColor(ellipseTop, 255, 255, 255, 6) {
		t.Fatalf("ellipse top pixel=%v, want white outside ry", ellipseTop)
	}

	// Checker pattern: base colorA, colorB on even row+col cells.
	checkerA, _ := rectPixel(tt, "d-checker", 4, 4)
	checkerB, _ := rectPixel(tt, "d-checker", 12, 4)
	checkerC, _ := rectPixel(tt, "d-checker", 4, 12)
	checkerD, _ := rectPixel(tt, "d-checker", 12, 12)
	if !nearColor(checkerA, 0, 0, 0, 8) || !nearColor(checkerB, 255, 255, 255, 8) ||
		!nearColor(checkerC, 255, 255, 255, 8) || !nearColor(checkerD, 0, 0, 0, 8) {
		t.Fatalf("checker pixels = %v %v %v %v, want alternating black/white", checkerA, checkerB, checkerC, checkerD)
	}

	// Arc: top half stroked red, bottom half left white.
	arcTop, _ := rectPixel(tt, "d-arc", 32, 10)
	arcBottom, _ := rectPixel(tt, "d-arc", 32, 54)
	if !(arcTop[0] > 180 && arcTop[1] < 90 && arcTop[2] < 90) {
		t.Fatalf("arc top pixel=%v, want red stroke", arcTop)
	}
	if !nearColor(arcBottom, 255, 255, 255, 8) {
		t.Fatalf("arc bottom pixel=%v, want white (not stroked)", arcBottom)
	}

	// Ring: annulus green, hole white.
	ringBand, _ := rectPixel(tt, "d-ring", 32, 10)
	ringHole, _ := rectPixel(tt, "d-ring", 32, 32)
	if !nearColor(ringBand, 0, 255, 0, 12) {
		t.Fatalf("ring band pixel=%v, want green", ringBand)
	}
	if !nearColor(ringHole, 255, 255, 255, 8) {
		t.Fatalf("ring hole pixel=%v, want white", ringHole)
	}

	// Path commands filled triangle blue.
	pathIn, _ := rectPixel(tt, "d-path", 32, 40)
	pathOut, _ := rectPixel(tt, "d-path", 4, 4)
	if !nearColor(pathIn, 0, 0, 255, 12) {
		t.Fatalf("path inside pixel=%v, want blue", pathIn)
	}
	if !nearColor(pathOut, 255, 255, 255, 8) {
		t.Fatalf("path outside pixel=%v, want white", pathOut)
	}

	// Line stroke centered at y=0.5.
	linePx, _ := rectPixel(tt, "d-line", 32, 32)
	lineOff, _ := rectPixel(tt, "d-line", 32, 10)
	if !nearColor(linePx, 0, 128, 0, 12) {
		t.Fatalf("line pixel=%v, want green", linePx)
	}
	if !nearColor(lineOff, 255, 255, 255, 8) {
		t.Fatalf("line off pixel=%v, want white", lineOff)
	}
}

func TestDrawBoundsInsetClipShadowAndOverChildren(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 3 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { Column, Row, Box, Draw, DrawOver } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 0, gap: 0, bg: "#ffffff" }}>
    <Row style={{ gap: 0 }}>
      <Draw label="d-clip" style={{ w: 64, h: 64 }} clip={true} layers={[
        { shape: "rect", x: 0, y: 0, w: 0.5, h: 1, fill: "#ff0000" },
        { shape: "rect", x: 0.5, y: 0, w: 0.5, h: 1, fill: "#00ff00" },
      ]} />
      <Draw label="d-bounds" style={{ w: 80, h: 80 }} bounds={{ x: 0, y: 0, w: 0.5, h: 1 }} inset={4} layers={[
        { shape: "rect", fill: "#ff0000" },
      ]} />
      <Draw label="d-layer-clip" style={{ w: 64, h: 64 }} layers={[
        { shape: "rect", fill: "#ffffff" },
        { shape: "rect", clip: { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, fill: "#0000ff" },
      ]} />
      <Draw label="d-shadow" style={{ w: 80, h: 80 }} layers={[
        { shape: "rect", fill: "#ffffff" },
        { shape: "rect", x: 0.25, y: 0.25, w: 0.5, h: 0.5, fill: "#ff0000",
          shadow: { x: 0, y: 8, blur: 8, spread: 0, color: "#00000080" } },
      ]} />
      <Draw label="d-under" style={{ w: 32, h: 32 }} layers={[
        { shape: "rect", fill: "#ff0000" },
      ]}>
        <Box style={{ w: 32, h: 32, bg: "#0000ff" }} />
      </Draw>
      <DrawOver label="d-over" style={{ w: 32, h: 32 }} layers={[
        { shape: "rect", fill: "#ff0000" },
      ]}>
        <Box style={{ w: 32, h: 32, bg: "#0000ff" }} />
      </DrawOver>
    </Row>
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	for _, label := range []string{"d-clip", "d-bounds", "d-layer-clip", "d-shadow", "d-under", "d-over"} {
		waitFind(t, tt, ins, label)
	}
	tt.Frame()

	left, _ := rectPixel(tt, "d-clip", 16, 32)
	right, _ := rectPixel(tt, "d-clip", 48, 32)
	if !nearColor(left, 255, 0, 0, 12) || !nearColor(right, 0, 255, 0, 12) {
		t.Fatalf("clip pixels left=%v right=%v, want red/green halves", left, right)
	}

	// bounds half width + inset 4 => drawing area x=4..40.
	inside, _ := rectPixel(tt, "d-bounds", 20, 40)
	before, _ := rectPixel(tt, "d-bounds", 2, 40)
	after, _ := rectPixel(tt, "d-bounds", 60, 40)
	if !nearColor(inside, 255, 0, 0, 12) {
		t.Fatalf("bounds/inset inside pixel=%v, want red", inside)
	}
	if !nearColor(before, 255, 255, 255, 8) || !nearColor(after, 255, 255, 255, 8) {
		t.Fatalf("bounds/inset outside pixels=%v/%v, want white", before, after)
	}

	// Layer clip cuts the blue rect to the middle quarter.
	clipIn, _ := rectPixel(tt, "d-layer-clip", 32, 32)
	clipOut, _ := rectPixel(tt, "d-layer-clip", 8, 32)
	if !nearColor(clipIn, 0, 0, 255, 12) || !nearColor(clipOut, 255, 255, 255, 8) {
		t.Fatalf("layer clip in=%v out=%v, want blue inside / white outside", clipIn, clipOut)
	}

	// Shadow darkens the white area below the red rect.
	shadowPx, _ := rectPixel(tt, "d-shadow", 40, 64)
	if !(shadowPx[0] < 230 && shadowPx[1] < 230 && shadowPx[2] < 230) {
		t.Fatalf("shadow pixel=%v, want darkened white", shadowPx)
	}

	under, _ := rectPixel(tt, "d-under", 16, 16)
	over, _ := rectPixel(tt, "d-over", 16, 16)
	if !nearColor(under, 0, 0, 255, 12) {
		t.Fatalf("Draw under children pixel=%v, want child blue", under)
	}
	if !nearColor(over, 255, 0, 0, 12) {
		t.Fatalf("DrawOver over children pixel=%v, want draw red", over)
	}
}

func TestDrawNativeAnimationFrames(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 3 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { signal, Column, Button, Draw } from "@mygo-tsx/core";
export default function App() {
  const layers = signal<any[]>([
    { shape: "rect", x: 0, y: 0, w: 1, h: 1, fill: "#ffffff" },
    { shape: "rect", x: 0, y: 0, w: 0.2, h: 1, fill: "#ff0000" },
  ]);
  return <Column style={{ p: 0, gap: 0, bg: "#ffffff" }}>
    <Button label="animate-draw" onClick={() => layers.set([
      { shape: "rect", x: 0, y: 0, w: 1, h: 1, fill: "#ffffff" },
      { shape: "rect", x: 0, y: 0, w: 1, h: 1, fill: "#0000ff" },
    ])}>animate</Button>
    <Draw label="draw-anim" layers={() => layers.get()}
      motion={{ duration: 200, easing: "linear" }}
      style={{ w: 100, h: 20 }} />
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitFind(t, tt, ins, "draw-anim")
	tt.Frame()
	// Initial: 20% wide red bar, white elsewhere.
	initBar, _ := rectPixel(tt, "draw-anim", 10, 10)
	initRest, _ := rectPixel(tt, "draw-anim", 80, 10)
	if !(initBar[0] > 200 && initBar[2] < 80) || !nearColor(initRest, 255, 255, 255, 8) {
		t.Fatalf("initial bar=%v rest=%v, want red 20%% bar on white", initBar, initRest)
	}

	if err := tt.Click("animate-draw"); err != nil {
		t.Fatalf("click animate-draw: %v", err)
	}
	// Wait until the target prop is applied and the first animation frame
	// has visibly started changing the color at x=5.
	waitCond(t, tt, ins, func() bool {
		px, ok := rectPixel(tt, "draw-anim", 5, 10)
		return ok && px[2] > 30
	}, "draw color animation started")
	// Width has not jumped to its target: far right is still white.
	midRest, _ := rectPixel(tt, "draw-anim", 85, 10)
	if !nearColor(midRest, 255, 255, 255, 8) {
		t.Fatalf("right pixel during animation=%v, want white before width reaches it", midRest)
	}

	tt.Advance(80 * time.Millisecond)
	midBar, _ := rectPixel(tt, "draw-anim", 50, 10)
	lateRest, _ := rectPixel(tt, "draw-anim", 90, 10)
	if midBar[0] < 30 && midBar[2] < 30 {
		t.Fatalf("mid-animation bar pixel=%v, want visible mixed fill", midBar)
	}
	if !nearColor(lateRest, 255, 255, 255, 8) {
		t.Fatalf("late right pixel=%v, want white while width animates", lateRest)
	}

	// Advance past the 200ms duration: width reaches 100% and color settles blue.
	tt.Advance(300 * time.Millisecond)
	finalBar, _ := rectPixel(tt, "draw-anim", 90, 10)
	if !nearColor(finalBar, 0, 0, 255, 12) {
		t.Fatalf("final bar pixel=%v, want settled blue at x=90", finalBar)
	}
}

func TestDrawInvalidSpecDevModeDiagnostics(t *testing.T) {
	cases := []struct {
		name  string
		layer string
		want  string
		prop  string
	}{
		{
			name:  "unknown_shape",
			layer: `<Draw layers={[{ shape: "triangle" }]} />`,
			want:  "is not rect",
			prop:  "layers",
		},
		{
			name:  "unknown_field",
			layer: `<Draw layers={[{ shape: "rect", bogus: 1 }]} />`,
			want:  "unknown field",
			prop:  "layers",
		},
		{
			name:  "radial_stroke",
			layer: `<Draw layers={[{ shape: "circle", stroke: { type: "radial", from: "#ff0000", to: "#0000ff" } }]} />`,
			want:  "radial gradient stroke",
			prop:  "layers",
		},
		{
			name:  "shadow_on_path",
			layer: `<Draw layers={[{ shape: "path", commands: [["M", 0, 0], ["L", 1, 1]], stroke: "#ff0000", shadow: { color: "#000000" } }]} />`,
			want:  "shadow is only supported",
			prop:  "layers",
		},
		{
			name:  "motion_without_curve",
			layer: `<Draw layers={[{ shape: "rect", fill: "#ff0000" }]} motion={{ easing: "linear" }} />`,
			want:  "requires duration or spring",
			prop:  "motion",
		},
		{
			name:  "unsupported_path_command",
			layer: `<Draw layers={[{ shape: "path", commands: [["A", 1, 1, 0, 0, 1, 1, 1]], fill: "#ff0000" }]} />`,
			want:  "unsupported path command",
			prop:  "layers",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
			tsx := `
import { Column, Draw } from "@mygo-tsx/core";
export default function App() {
  return <Column>` + tc.layer + `</Column>;
}`
			ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
			if err != nil {
				t.Fatalf("LoadTSX: %v", err)
			}
			tt := ui.NewTester(func() { ins.Render() }, 240, 160)
			defer tt.Close()
			re := waitRenderError(t, tt, ins, tc.want)
			if re.Prop != tc.prop {
				t.Fatalf("RenderError.Prop = %q, want %q", re.Prop, tc.prop)
			}
			_ = ins.Close()
			tt.Frame()
			<-ins.Done()
		})
	}
}
