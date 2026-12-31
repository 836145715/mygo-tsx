package mygotsx_test

import (
	"image/color"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	"mygotsx"
)

func TestSliderAppearanceNativeInteraction(t *testing.T) {
	ins, tt := loadTSX(t, mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true}), `
import { Button, Column, Row, Slider, Text, signal } from "@mygo-tsx/core";
export default function App() {
  const level = signal(-5);
  const gain = signal(50);
  const square = { thumbSize: 30, thumbRadius: 0, thumbColor: "#ff0000", thumbBorderWidth: 0,
    trackSize: 4, trackColor: "#e0e0e0", fillColor: "#0000ff" };
  const look = signal(square);
  return <Column style={{ w: 360, p: 12, gap: 8, bg: "#ffffff" }}>
    <Row style={{ gap: 12 }}>
      <Slider label="Level" value={level} min={-10} max={10} step={1} sliderAppearance={look}
        onChange={e => level.set(Number(e.value))} style={{ w: 230, h: 36 }} />
      <Slider label="Gain" orientation="vertical" value={gain} step={10}
        onChange={e => gain.set(Number(e.value))} style={{ w: 42, h: 180 }}
        sliderAppearance={{ trackSize: 10, thumbSize: 16, thumbColor: "#008000", thumbBorderWidth: 0 }} />
    </Row>
    <Button onClick={() => look.set({ ...square, thumbColor: "#800080" })}>Recolor</Button>
    <Button onClick={() => look.set(undefined)}>Reset paint</Button>
    <Text>{() => "level=" + level.get() + ",gain=" + gain.get()}</Text>
  </Column>;
}`,
		mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitState := func(state string) {
		t.Helper()
		waitCond(t, tt, ins, func() bool { return tt.HasExactText(state) }, state)
	}
	get := func(label string) ui.AccessInfo {
		t.Helper()
		got, ok := tt.AccessByRole(ui.RoleSlider, label)
		if !ok {
			t.Fatalf("missing slider %q", label)
		}
		return got
	}
	waitState("level=-5,gain=50")
	horizontal := get("Level")
	vertical := get("Gain")
	if horizontal.Min != -10 || horizontal.Max != 10 || horizontal.Now != -5 || !vertical.Vertical || vertical.Now != 50 {
		t.Fatalf("unexpected native accessibility ranges: horizontal=%+v vertical=%+v", horizontal, vertical)
	}
	h, v := horizontal.Bounds, vertical.Bounds
	// A 30px thumb in a 230px box insets the native value axis by 15px.
	// At -5 on a -10..10 range the painted center is a quarter of the way in.
	thumb := ui.Point{X: h.X + 15 + (h.W-30)/4, Y: h.Center().Y}
	assertPixel := func(p ui.Point, want color.RGBA) {
		t.Helper()
		waitCond(t, tt, ins, func() bool { return tt.Image().RGBAAt(int(p.X), int(p.Y)) == want }, "slider paint")
	}
	assertPixel(ui.Point{X: thumb.X - 11, Y: thumb.Y - 11}, color.RGBA{R: 255, A: 255})
	assertPixel(v.Center(), color.RGBA{G: 128, A: 255})
	if err := tt.Click("Recolor"); err != nil {
		t.Fatal(err)
	}
	assertPixel(thumb, color.RGBA{R: 128, B: 128, A: 255})
	if err := tt.Click("Reset paint"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.Image().RGBAAt(int(thumb.X), int(thumb.Y)) != (color.RGBA{R: 128, B: 128, A: 255})
	}, "reset to theme paint")
	tt.ClickAt(ui.Point{X: v.Center().X, Y: v.Y + 9})
	waitState("level=-5,gain=100")
	if err := tt.Focus("Gain"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyDown)
	waitState("level=-5,gain=90")
	tt.Drag(thumb, ui.Point{X: h.X + h.W - 1, Y: thumb.Y})
	waitState("level=10,gain=90")
	tt.SetDirection(ui.RightToLeft)
	h = get("Level").Bounds
	tt.ClickAt(ui.Point{X: h.X + h.W - 1, Y: h.Center().Y})
	waitState("level=-10,gain=90")
}

func TestSliderThumbFollowsSpringMotion(t *testing.T) {
	ins, tt := loadTSX(t, mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true}), `
import { Button, Column, Slider, Text, signal } from "@mygo-tsx/core";
export default function App() {
  const level = signal(0);
  const animate = signal(true);
  return <Column style={{ w: 300, p: 12, gap: 10, bg: "#ffffff" }}>
    <Slider label="Motion level" value={level} min={0} max={100} step={1}
      onChange={e => level.set(Number(e.value))}
      style={{ w: 220, h: 36 }}
      sliderAppearance={() => ({
        thumbSize: 30, trackSize: 6, thumbColor: "#ff0000", thumbBorderWidth: 0,
        ...(animate.get() ? { motion: { spring: { duration: 320, bounce: 0 } } } : { motion: undefined }),
      })} />
    <Button onClick={() => level.set(100)}>Jump</Button>
    <Button onClick={() => animate.set(false)}>Still</Button>
    <Text>{() => "level=" + level.get()}</Text>
  </Column>;
}`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=0") }, "motion initial")
	thumb, ok := tt.AccessByRole(ui.RoleSlider, "Motion level")
	if !ok {
		t.Fatal("missing slider")
	}
	target := ui.Point{X: thumb.Bounds.X + thumb.Bounds.W - 15, Y: thumb.Bounds.Center().Y}
	isRed := func() bool {
		px := tt.Image().RGBAAt(int(target.X), int(target.Y))
		return px.R == 0xff && px.G == 0 && px.B == 0
	}
	if err := tt.Click("Jump"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=100") }, "motion target value")
	if isRed() {
		t.Fatal("animated thumb jumped directly to target; motion is not applied to position")
	}
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()
	if !isRed() {
		t.Fatal("animated thumb did not reach target after settling")
	}
	if err := tt.Click("Still"); err != nil {
		t.Fatal(err)
	}
	tt.Drag(target, ui.Point{X: thumb.Bounds.Center().X - thumb.Bounds.W/2 + 15, Y: target.Y})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=0") }, "drag to start")
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()
	if err := tt.Click("Jump"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=100") }, "still target value")
	if !isRed() {
		t.Fatal("motion disabled should place the thumb at its target immediately")
	}
}
