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

func colorEffectGlyphHas(tt *ui.Tester, pred func(r, g, b uint8) bool) bool {
	img := tt.Image()
	for y := img.Rect.Min.Y; y < img.Rect.Max.Y; y++ {
		for x := img.Rect.Min.X; x < img.Rect.Max.X; x++ {
			c := img.RGBAAt(x, y)
			if pred(c.R, c.G, c.B) {
				return true
			}
		}
	}
	return false
}

func colorEffectShimmerPixels(tt *ui.Tester) bool {
	// Base red/highlight green over #202020: active effect pixels have blue 0
	// (below the background blue floor 32) and a strong red or green channel.
	return colorEffectGlyphHas(tt, func(r, g, b uint8) bool {
		return b < 26 && (r > 70 || g > 70)
	})
}

func colorEffectCyanPixels(tt *ui.Tester) bool {
	return colorEffectGlyphHas(tt, func(r, g, b uint8) bool {
		return r < 80 && g > 160 && b > 160
	})
}

func colorEffectClone(img *image.RGBA) *image.RGBA {
	cp := image.NewRGBA(img.Rect)
	copy(cp.Pix, img.Pix)
	return cp
}

func colorEffectChanged(a, b *image.RGBA) int {
	changed := 0
	for y := a.Rect.Min.Y; y < a.Rect.Max.Y; y++ {
		for x := a.Rect.Min.X; x < a.Rect.Max.X; x++ {
			if a.RGBAAt(x, y) != b.RGBAAt(x, y) {
				changed++
			}
		}
	}
	return changed
}

func TestColorEffectStyleRuntimeActiveReduceMotionAndThemeTokens(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const active = signal(true);
  return <Column style={{ w: "fill", h: "fill", p: 8, gap: 8, bg: "#202020" }}>
    <Text label="shimmer-style" style={() => ({
      fontSize: 30, fontWeight: "bold", fg: "#ffffff", noWrap: true,
      colorEffect: active.get() ? {
        kind: "shimmer",
        base: "#ff0000",
        highlight: "#00ff00",
        reducedColor: "#00ffff",
        inactiveColor: "#ffffff",
        duration: 600,
      } : undefined,
    })}>Shimmer</Text>
    <Button label="toggle-shimmer" onClick={() => active.set(!active.get())}>toggle</Button>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("shimmer-style")
		return ok && tt.Animating()
	}, "colorEffect style mount and animation")
	if !colorEffectShimmerPixels(tt) {
		t.Fatal("active colorEffect style did not paint shimmer colors")
	}
	before := colorEffectClone(tt.Image())
	tt.Advance(150 * time.Millisecond)
	if colorEffectChanged(before, tt.Image()) == 0 {
		t.Fatal("style colorEffect did not advance frames")
	}

	// Reduced motion removes the effect and paints the static reducedColor.
	tt.SetReduceMotion(true)
	tt.Frame()
	waitCond(t, tt, ins, func() bool { return !tt.Animating() }, "reduced motion stops shimmer loop")
	if !colorEffectCyanPixels(tt) {
		t.Fatal("reduced motion did not paint static reducedColor glyphs")
	}
	if colorEffectShimmerPixels(tt) {
		t.Fatal("reduced motion kept the shimmer ColorEffect painted")
	}
	tt.SetReduceMotion(false)
	tt.Frame()
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "shimmer resumes after reduced motion")

	// Active=false removes the effect and returns to static foreground; active
	// true restarts it.
	if err := tt.Click("toggle-shimmer"); err != nil {
		t.Fatalf("Click toggle-shimmer: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return !tt.Animating() }, "inactive colorEffect stops loop")
	if colorEffectShimmerPixels(tt) {
		t.Fatal("inactive colorEffect still painted shimmer colors")
	}
	if !colorEffectGlyphHas(tt, func(r, g, b uint8) bool { return r > 180 && g > 180 && b > 180 }) {
		t.Fatal("inactive colorEffect did not restore static foreground glyphs")
	}
	if err := tt.Click("toggle-shimmer"); err != nil {
		t.Fatalf("Click toggle-shimmer again: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "re-activating colorEffect resumes loop")
}

func TestColorEffectShorthandUnmountCleanupAndInvalidKind(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Show, Column, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const show = signal(true);
  return <Column style={{ w: "fill", h: "fill", p: 8, gap: 8, bg: "#202020" }}>
    <Show when={() => show.get()}>
      <Text label="shimmer-prop" colorEffect={{
        kind: "shimmer", base: "#ff0000", highlight: "#00ff00", duration: 500,
      }} style={{ fontSize: 30, fontWeight: "bold", fg: "#ffffff", noWrap: true }}>Shorthand</Text>
    </Show>
    <Button label="toggle-shimmer-prop" onClick={() => show.set(!show.get())}>toggle</Button>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("shimmer-prop")
		return ok && tt.Animating()
	}, "colorEffect shorthand mount")
	if !colorEffectShimmerPixels(tt) {
		t.Fatal("colorEffect shorthand prop did not paint shimmer colors")
	}
	if err := tt.Click("toggle-shimmer-prop"); err != nil {
		t.Fatalf("Click toggle-shimmer-prop: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("shimmer-prop")
		return !ok && !tt.Animating()
	}, "colorEffect unmount cleanup")
	if err := tt.Click("toggle-shimmer-prop"); err != nil {
		t.Fatalf("Click toggle-shimmer-prop again: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("shimmer-prop")
		return ok && tt.Animating()
	}, "colorEffect remount animation")

	// Builtin whitelist rejects custom kinds without needing Kage trust.
	badEng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: time.Second, DevMode: true})
	badTSX := `import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column><Text colorEffect={{ kind: "kage" }}>bad</Text></Column>;
}`
	badIns, err := compiler.LoadTSX(context.Background(), badEng, "ui.tsx", badTSX, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("LoadTSX bad kind compile: %v", err)
	}
	badTT := ui.NewTester(func() { badIns.Render() }, 240, 120)
	waitRenderError(t, badTT, badIns, "unknown colorEffect kind")
	_ = badIns.Close()
	badTT.Frame()
	<-badIns.Done()
	badTT.Close()
}
