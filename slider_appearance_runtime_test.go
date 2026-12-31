package mygotsx_test

import (
	"bytes"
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

func TestSliderValueSnapsWhileHoverLiftAnimates(t *testing.T) {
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
        hoverLift: 1, pressedLift: 1.35,
        ...(animate.get() ? { motion: { spring: { duration: 320, bounce: 0 } } } : { motion: undefined }),
      })} />
    <Button onClick={() => level.set(100)}>Jump</Button>
    <Button onClick={() => { level.set(100); animate.set(false); }}>Jump still</Button>
    <Button onClick={() => level.set(0)}>Reset</Button>
    <Text>{() => "level=" + level.get()}</Text>
  </Column>;
}`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=0") }, "motion initial")
	thumb, ok := tt.AccessByRole(ui.RoleSlider, "Motion level")
	if !ok {
		t.Fatal("missing slider")
	}
	b := thumb.Bounds
	right := ui.Point{X: b.X + b.W - 15, Y: b.Center().Y}
	left := ui.Point{X: b.X + 15, Y: b.Center().Y}
	isRed := func(p ui.Point) bool {
		px := tt.Image().RGBAAt(int(p.X), int(p.Y))
		return px.R == 0xff && px.G == 0 && px.B == 0
	}
	// Programmatic value jumps snap immediately; the spring never animates position.
	if err := tt.Click("Jump"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=100") }, "jump value")
	tt.Frame()
	if !isRed(right) {
		t.Fatal("value jump did not snap thumb to target on the trigger frame")
	}
	if tt.Animating() {
		t.Fatal("value jump started a position animation")
	}
	if err := tt.Click("Reset"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=0") }, "reset value")
	tt.Frame()
	if !isRed(left) {
		t.Fatal("value reset did not snap thumb back to start")
	}
	// Keyboard jump (Home/End) also snaps without a position tween.
	if err := tt.Focus("Motion level"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyEnd)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=100") }, "keyboard jump value")
	tt.Frame()
	if !isRed(right) {
		t.Fatal("End key jump did not snap thumb to max immediately")
	}
	if err := tt.Click("Reset"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=0") }, "reset after keyboard")
	tt.Frame()
	tt.MoveTo(ui.Point{X: 4, Y: 4})
	tt.Frame()
	tt.Frame()

	// Hover lift still springs: a mid frame differs from the settled frame.
	before := append([]byte(nil), tt.Image().Pix...)
	tt.MoveTo(b.Center())
	tt.Frame()
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("hover lift did not start an animation")
	}
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("hover lift still animating after 1200ms")
	}
	if bytes.Equal(before, tt.Image().Pix) {
		t.Fatal("hover lift produced no visual change")
	}

	// Reduced/disabled motion still snaps values and skips the lift animation.
	if err := tt.Click("Jump still"); err != nil {
		t.Fatal(err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("level=100") }, "still target value")
	tt.Frame()
	if !isRed(right) {
		t.Fatal("still appearance did not place the thumb at target immediately")
	}
	if tt.Animating() {
		t.Fatal("still appearance started an animation")
	}
}
