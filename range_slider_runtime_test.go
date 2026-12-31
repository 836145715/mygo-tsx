package mygotsx_test

import (
	"image/color"
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx"
)

func TestRangeSliderNativeInteraction(t *testing.T) {
	ins, tt := loadTSX(t, mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true}), `
import { Button, Column, RangeSlider, Text, signal } from "@mygo-tsx/core";
export default function App() {
  const range = signal([20, 80]);
  const accept = signal(true);
  return <Column style={{ w: 380, p: 12, gap: 8, bg: "#ffffff" }}>
    <RangeSlider label="Price" value={range} step={1} style={{ w: 220, h: 28 }}
      sliderAppearance={{ trackSize: 6, thumbSize: 20, trackColor: "#dddddd",
        fillColor: "#0000ff", thumbColor: "#ff0000", thumbBorderWidth: 0 }}
      onChange={e => { if (accept.get()) range.set(e.value); }} />
    <Button onClick={() => range.set([50, 50])}>Join thumbs</Button>
    <Button onClick={() => accept.set(false)}>Reject edits</Button>
    <Text>{() => "range=" + range.get().join(":")}</Text>
  </Column>;
}`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitRange := func(want string) {
		t.Helper()
		waitCond(t, tt, ins, func() bool { return tt.HasExactText("range=" + want) }, want)
	}
	thumb := func(name string) ui.AccessInfo {
		t.Helper()
		n, ok := tt.AccessByRole(ui.RoleSlider, "Price "+name)
		if !ok {
			t.Fatalf("missing %s thumb; accessibility: %+v", name, tt.AccessAll())
		}
		return n
	}
	waitRange("20:80")
	lo, hi := thumb("minimum"), thumb("maximum")
	if !lo.Focusable || !hi.Focusable || lo.Max != 80 || hi.Min != 20 || lo.Step != 1 || hi.Step != 1 {
		t.Fatalf("unexpected endpoint metadata: %+v, %+v", lo, hi)
	}
	image := tt.Image()
	a, b := lo.Bounds.Center(), hi.Bounds.Center()
	if got := image.RGBAAt(int(a.X), int(a.Y)); got != (color.RGBA{R: 255, A: 255}) {
		t.Fatalf("thumb paint center = %v at %v", got, a)
	}
	if got := image.RGBAAt(int((a.X+b.X)/2), int(a.Y)); got != (color.RGBA{B: 255, A: 255}) {
		t.Fatalf("interval fill center = %v", got)
	}
	if err := tt.Focus("Price minimum"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitRange("21:80")
	tt.Key(0, ui.KeyTab)
	if !thumb("maximum").Focused {
		t.Fatal("Tab did not focus the other endpoint")
	}
	tt.Key(0, ui.KeyLeft)
	waitRange("21:79")
	joinThumbs := func() {
		t.Helper()
		if err := tt.Click("Join thumbs"); err != nil {
			t.Fatal(err)
		}
		waitRange("50:50")
		waitCond(t, tt, ins, func() bool {
			return thumb("minimum").Now == 50 && thumb("maximum").Now == 50
		}, "two thumbs overlap")
	}
	joinThumbs()
	p := thumb("maximum").Bounds.Center()
	tt.Drag(p, ui.Point{X: p.X - 40, Y: p.Y})
	waitRange("30:50")
	joinThumbs()
	p = thumb("maximum").Bounds.Center()
	tt.Drag(p, ui.Point{X: p.X + 40, Y: p.Y})
	waitRange("50:70")
	tt.SetDirection(ui.RightToLeft)
	if err := tt.Focus("Price maximum"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyLeft)
	waitRange("50:71")
	if err := tt.Click("Reject edits"); err != nil {
		t.Fatal(err)
	}
	if err := tt.Focus("Price maximum"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyEnd)
	waitCond(t, tt, ins, func() bool { return thumb("maximum").Now == 71 }, "rejected edit restores endpoint")
	waitRange("50:71")
}
