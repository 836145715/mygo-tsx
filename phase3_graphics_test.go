package mygotsx_test

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/protocol"
)

func pixel4(tt *ui.Tester, x, y int) [4]uint8 {
	img := tt.Image()
	if img == nil || x < 0 || y < 0 || x >= img.Bounds().Dx() || y >= img.Bounds().Dy() {
		return [4]uint8{}
	}
	c := img.RGBAAt(x, y)
	return [4]uint8{c.R, c.G, c.B, c.A}
}

func rectPixel(tt *ui.Tester, label string, dx, dy float64) ([4]uint8, bool) {
	r, ok := tt.Find(label)
	if !ok {
		return [4]uint8{}, false
	}
	return pixel4(tt, int(r.X+float32(dx)), int(r.Y+float32(dy))), true
}

func TestSvgRendersWithTesterPixels(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { Column, Svg } from "@mygo-tsx/core";
const red = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#ff0000"/></svg>';
export default function App() {
  return <Column style={{ p: 12, gap: 8, bg: "background" }}>
    <Svg label="red-svg" svg={red} style={{ w: 32, h: 32 }} />
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	_, ok := waitFind(t, tt, ins, "red-svg")
	if !ok {
		t.Fatal("red-svg not found")
	}
	// Let layout/paint settle.
	tt.Frame()
	px, ok := rectPixel(tt, "red-svg", 16, 16)
	if !ok {
		t.Fatal("red-svg not found")
	}
	if px[0] < 200 || px[1] > 40 || px[2] > 40 || px[3] < 200 {
		t.Fatalf("svg center pixel = %v, want opaque red", px)
	}
}

func TestCanvasCommandsOffscreenCacheAndCleanup(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { signal, Show, Column, Button, Canvas } from "@mygo-tsx/core";
export default function App() {
  const shown = signal(true);
  const cmds = signal<any[]>([
    ["rect", 0, 0, 16, 16, "#ff0000"],
    ["circle", 24, 8, 7, "#00ff00"],
  ]);
  return <Column style={{ p: 12, gap: 8, bg: "background" }}>
    <Button onClick={() => cmds.set([["rect", 0, 0, 32, 32, "#0000ff"]])}>update-canvas</Button>
    <Button onClick={() => shown.set(!shown.get())}>toggle-canvas</Button>
    <Show when={() => shown.get()}>
      <Canvas label="paint-canvas" commands={() => cmds.get()} width={32} height={32} style={{ w: 32, h: 32 }} />
    </Show>
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("paint-canvas")
		return ok && ins.Stats().CanvasDraws >= 1
	}, "canvas mounted and drawn")
	tt.Frame()
	red, ok := rectPixel(tt, "paint-canvas", 4, 4)
	if !ok || red[0] < 200 || red[1] > 60 || red[2] > 60 {
		t.Fatalf("canvas left pixel = %v (%v), want red", red, ok)
	}
	green, ok := rectPixel(tt, "paint-canvas", 24, 8)
	if !ok || green[1] < 150 || green[0] > 100 {
		t.Fatalf("canvas circle pixel = %v (%v), want green", green, ok)
	}
	draws := ins.Stats().CanvasDraws
	if live := ins.Stats().LiveCanvases; live != 1 {
		t.Fatalf("LiveCanvases = %d, want 1", live)
	}
	// Unchanged commands: frames must reuse the offscreen cache.
	for i := 0; i < 4; i++ {
		tt.Frame()
	}
	if got := ins.Stats().CanvasDraws; got != draws {
		t.Fatalf("CanvasDraws changed without command updates: %d -> %d", draws, got)
	}

	if err := tt.Click("update-canvas"); err != nil {
		t.Fatalf("click update-canvas: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return ins.Stats().CanvasDraws > draws }, "canvas redraw after commands change")
	blue, ok := rectPixel(tt, "paint-canvas", 20, 20)
	if !ok || blue[2] < 200 || blue[0] > 60 {
		t.Fatalf("canvas updated pixel = %v (%v), want blue", blue, ok)
	}

	// Removing the node releases the offscreen canvas.
	if err := tt.Click("toggle-canvas"); err != nil {
		t.Fatalf("click toggle-canvas: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return ins.Stats().LiveCanvases == 0 }, "canvas cleanup on unmount")
	if _, ok := tt.Find("paint-canvas"); ok {
		t.Fatal("canvas still present after unmount")
	}
}

func TestShaderBoxPresetsAnimationAndCustomTrust(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 3 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { Column, Row, ShaderBox, Svg } from "@mygo-tsx/core";
export default function App() {
  return <Column style={{ p: 12, gap: 8, bg: "background" }}>
    <Row style={{ gap: 8 }}>
      <ShaderBox label="shader-wave" preset="wave" fps={30}
        uniforms={{ speed: 1, colorA: "#ff0000", colorB: "#0000ff", amplitude: 6, frequency: 16 }}
        style={{ w: 48, h: 32 }} />
      <ShaderBox label="shader-mesh" preset="meshGradient"
        uniforms={{ speed: 0.5, colorA: "accent", colorB: "accent", colorC: "accent" }}
        style={{ w: 32, h: 32 }} />
      <ShaderBox label="shader-blur" preset="blur"
        uniforms={{ tint: "#336699", blur: 8 }}
        style={{ w: 32, h: 32 }} />
    </Row>
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find("shader-wave")
		return ok
	}, "shader boxes mounted")
	tt.Frame()
	tt.Frame()
	px, ok := rectPixel(tt, "shader-blur", 16, 16)
	if !ok || px[3] == 0 {
		t.Fatalf("blur fallback pixel = %v (%v), want visible tint", px, ok)
	}
	waveBefore, ok := rectPixel(tt, "shader-wave", 12, 16)
	if !ok || waveBefore[3] < 200 {
		t.Fatalf("wave pixel = %v (%v), want opaque shader paint", waveBefore, ok)
	}
	before := tt.Image()
	// Advance past the pacing timer (30 fps) so the animated preset repaints.
	tt.Advance(120 * time.Millisecond)
	after := tt.Image()
	if before == nil || after == nil || bytes.Equal(before.Pix, after.Pix) {
		t.Fatal("ShaderBox animation did not change pixels after Advance")
	}
	// Under reduced motion the shader stops requesting frames and holds a
	// static frame.
	tt.SetReduceMotion(true)
	tt.Advance(32 * time.Millisecond)
	static := tt.Image()
	tt.Advance(120 * time.Millisecond)
	afterReduce := tt.Image()
	if static == nil || afterReduce == nil || !bytes.Equal(static.Pix, afterReduce.Pix) {
		t.Fatal("ShaderBox kept animating under reduce motion")
	}
	if tt.Animating() {
		t.Fatal("shader animation marked animating under reduce motion")
	}
}

func TestGraphicsDiagnosticsAndShaderTrustBoundary(t *testing.T) {
	t.Run("svg_invalid_markup_devmode", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
		tsx := `
import { Column, Svg } from "@mygo-tsx/core";
export default function App() {
  return <Column><Svg svg={"<svg><not-closed>"} /></Column>;
}`
		ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
		if err != nil {
			t.Fatalf("LoadTSX: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 240, 160)
		defer tt.Close()
		re := waitRenderError(t, tt, ins, "invalid svg")
		if re.Prop != "svg" && re.Prop != "src" {
			t.Fatalf("RenderError.Prop = %q, want svg or src", re.Prop)
		}
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
	})

	t.Run("canvas_invalid_commands_devmode", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
		tsx := `
import { Column, Canvas } from "@mygo-tsx/core";
export default function App() {
  return <Column><Canvas commands={[["bogus"]]} width={16} height={16} /></Column>;
}`
		ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
		if err != nil {
			t.Fatalf("LoadTSX: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 240, 160)
		defer tt.Close()
		re := waitRenderError(t, tt, ins, "unknown canvas command")
		if re.Prop != "commands" {
			t.Fatalf("RenderError.Prop = %q, want commands", re.Prop)
		}
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
	})

	t.Run("shader_unknown_uniform_and_preset_devmode", func(t *testing.T) {
		for _, tc := range []struct{ name, tsx, want string }{
			{"unknown_preset", `<ShaderBox preset="nope" />`, "unknown shader preset"},
			{"unknown_uniform", `<ShaderBox preset="wave" uniforms={{ evil: 1 }} />`, "not allowed"},
			{"uniform_out_of_range", `<ShaderBox preset="wave" uniforms={{ amplitude: 999 }} />`, "0..200"},
		} {
			t.Run(tc.name, func(t *testing.T) {
				eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
				tsx := `
import { Column, ShaderBox } from "@mygo-tsx/core";
export default function App() {
  return <Column>` + tc.tsx + `</Column>;
}`
				ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
				if err != nil {
					t.Fatalf("LoadTSX: %v", err)
				}
				tt := ui.NewTester(func() { ins.Render() }, 240, 160)
				defer tt.Close()
				waitRenderError(t, tt, ins, tc.want)
				_ = ins.Close()
				tt.Frame()
				<-ins.Done()
			})
		}
	})

	t.Run("custom_shader_rejected_without_trust", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
		tsx := `
import { Column, ShaderBox } from "@mygo-tsx/core";
const src = "package main\nfunc Fragment() vec4 { return vec4(0,1,0,1) }\n";
export default function App() {
  return <Column><ShaderBox shader={src} style={{ w: 16, h: 16 }} /></Column>;
}`
		ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
		if err != nil {
			t.Fatalf("LoadTSX: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 240, 160)
		defer tt.Close()
		waitRenderError(t, tt, ins, "trusted shader mode")
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
	})

	t.Run("custom_shader_allowed_with_trust", func(t *testing.T) {
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, TrustCustomShaders: true, ExecTimeout: time.Second})
		ins, tt := loadTSX(t, eng, `
import { Column, ShaderBox } from "@mygo-tsx/core";
const src = "package main\nfunc Fragment() vec4 { return vec4(0,1,0,1) }\n";
export default function App() {
  return <Column style={{ p: 8, bg: "background" }}>
    <ShaderBox label="custom-shader" shader={src} style={{ w: 24, h: 24 }} />
  </Column>;
}
`, mygotsx.MountOptions{})
		defer closeAndDone(t, ins, tt)
		waitCond(t, tt, ins, func() bool {
			_, ok := tt.Find("custom-shader")
			return ok
		}, "custom shader mounted")
		tt.Frame()
		px, ok := rectPixel(tt, "custom-shader", 12, 12)
		if !ok || px[1] < 200 || px[0] > 40 || px[3] < 200 {
			t.Fatalf("custom shader pixel = %v (%v), want opaque green", px, ok)
		}
	})
}

func waitRenderError(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, want string) *protocol.RenderError {
	t.Helper()
	deadline := time.Now().Add(2 * time.Second)
	for {
		tt.Frame()
		err := ins.Err()
		if err != nil {
			var re *protocol.RenderError
			if !errors.As(err, &re) {
				t.Fatalf("err = %T (%v), want *RenderError", err, err)
			}
			if !strings.Contains(re.Message, want) {
				t.Fatalf("RenderError.Message = %q, want substring %q", re.Message, want)
			}
			return re
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for RenderError %q; texts=%q", want, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func waitFind(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, label string) (ui.Rect, bool) {
	t.Helper()
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.Find(label)
		return ok
	}, "find "+label)
	r, ok := tt.Find(label)
	return r, ok
}

// keep protocol used in helper signature
var _ *protocol.RenderError
