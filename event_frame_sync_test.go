package mygotsx_test

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/visualaccept"
)

// TestFrameSyncClickAndPointerStateUpdateCommitsInSameFrame guards the
// platform timing contract: a click or pointer press handler's signal update
// must reach the reconciler/UI before the frame that follows the native input,
// so state text and the first animation frame (t=0) match a synchronous Go
// handler. Previously the async JS event loop delayed the batch by one frame.
func TestFrameSyncClickAndPointerStateUpdateCommitsInSameFrame(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column, Box, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const clicked = signal(false);
  const pressed = signal(false);
  return (
    <Column style={{ w: 320, h: 220, p: 8, gap: 8 }}>
      <Button label="go" onClick={() => clicked.set(true)}>go</Button>
      <Text label="click-state">{() => (clicked.get() ? "clicked" : "idle")}</Text>
      <Box
        label="pointer-target"
        style={{ w: 140, h: 32 }}
        onPointer={(e) => {
          if (e.kind === "press") pressed.set(true);
          if (e.kind === "release") pressed.set(false);
        }}
      />
      <Text label="pointer-state">{() => (pressed.get() ? "pressed" : "idle-pointer")}</Text>
      <Box
        label="motion-box"
        style={() => ({
          w: clicked.get() ? 140 : 40,
          h: 12,
          animate: { duration: 400, easing: "linear", width: true },
        })}
      />
    </Column>
  );
}
`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("idle") && tt.HasExactText("idle-pointer")
	}, "initial state")
	before, ok := tt.Find("motion-box")
	if !ok || before.W < 39 || before.W > 41 {
		t.Fatalf("initial motion-box = %+v ok=%v, want width 40", before, ok)
	}

	// tt.Click sends down/up and then one Frame. The click state must already
	// be visible in that frame (no polling/extra frames) and the native width
	// animation must have advanced by exactly that frame's clock step.
	goButton, ok := tt.Find("go")
	if !ok {
		t.Fatal("go button missing")
	}
	tt.ClickCount(goButton.Center(), 1)
	if !tt.HasExactText("clicked") {
		t.Fatalf("click state did not commit in click frame; texts=%q", tt.Texts())
	}
	first, ok := tt.Find("motion-box")
	if !ok || first.W < before.W-0.1 || first.W > before.W+0.1 {
		t.Fatalf("click motion t=0 frame = %+v ok=%v, want width %.2f (animation first frame)", first, ok, before.W)
	}
	if !tt.Animating() {
		t.Fatal("click motion did not start in the click frame")
	}
	// The next frame advances the native spring/eased target.
	tt.Frame()
	next, ok := tt.Find("motion-box")
	if !ok || next.W <= before.W || next.W >= 140 {
		t.Fatalf("click motion next frame = %+v ok=%v, want 40 < w < 140", next, ok)
	}

	// Pointer press is also frame-synchronous; release returns the state in
	// its own frame.
	target, ok := tt.Find("pointer-target")
	if !ok {
		t.Fatal("pointer-target missing")
	}
	tt.Press(target.Center(), 0)
	if !tt.HasExactText("pressed") || tt.HasExactText("idle-pointer") {
		t.Fatalf("pointer press state did not commit in press frame; texts=%q", tt.Texts())
	}
	tt.Release(target.Center())
	if !tt.HasExactText("idle-pointer") || tt.HasExactText("pressed") {
		t.Fatalf("pointer release state did not commit in release frame; texts=%q", tt.Texts())
	}
	tt.Advance(600 * time.Millisecond)
	if tt.Animating() {
		t.Fatal("motion did not settle after 600ms")
	}
}

// TestConfirmMorphArmMotionTiming covers the Wave 4D ConfirmMorph arm-0/50/100
// sequence that exposed the one-frame click->state delay. It mirrors the L3
// acceptance trigger sequence (ClickAt, wait for armed, MoveTo, Frame, then
// capture frames) and checks the normalized animation progress against the
// mygoui v0.6.0 reference timing (reference pill widths: idle 164.90, arm
// 176.62/197.74/207.33 at 0/50/100ms, end 212.04). Normalizing against the
// local idle/end widths isolates timing from unrelated component geometry
// differences; a one-frame delay shifts progress by ~0.08 at 0ms.
func TestConfirmMorphArmMotionTiming(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	tsx := `
import { signal, Column } from "@mygo-tsx/core";
import { ThemeProvider, createAppearance, UIArcConfirmMorph } from "mygoui-tsx";
export default function App() {
  const app = createAppearance({ dark: false, accent: "Neutral" });
  return (
    <ThemeProvider appearance={app}>
      <Column
        label="accept-root"
        style={() => ({
          w: 420, h: 160, p: 24, gap: 12, align: "start",
          bg: app.dark.get() ? "#000000" : "#ffffff",
        })}
      >
        <UIArcConfirmMorph
          label="Delete workspace"
          icon="Trash2"
          prompt="Delete?"
          confirmLabel="Delete"
          doneLabel="Deleted"
          destructive
        />
      </Column>
    </ThemeProvider>
  );
}
`
	ins, tt := loadMygouiTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	// settleAccept equivalent.
	tt.Frame()
	tt.Advance(1200 * time.Millisecond)
	tt.Frame()
	tt.Frame()
	trigger, ok := tt.AccessByRole(ui.RoleButton, "Delete workspace")
	if !ok {
		t.Fatalf("confirm trigger missing; access=%+v", tt.AccessAll())
	}
	groupWidth := func() float32 {
		info, ok := tt.AccessByRole(ui.RoleGroup, "Delete workspace")
		if !ok {
			t.Fatalf("confirm pill group missing; access=%+v", tt.AccessAll())
		}
		return info.Bounds.W
	}
	initial := groupWidth()
	center := trigger.Bounds.Center()
	tt.ClickAt(center)
	waitCond(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleButton, "Delete")
		return ok
	}, "confirm-morph armed")
	tt.MoveTo(ui.Point{X: 4, Y: 4})
	tt.Frame()

	prev := time.Duration(0)
	widths := map[string]float32{}
	for i, tick := range visualaccept.MotionTicks {
		if i > 0 {
			visualaccept.Step(tt, tick.After-prev)
		}
		prev = tick.After
		tt.Frame() // acceptance capture() renders one frame before snapshotting.
		widths[tick.Label] = groupWidth()
		if tick.Label == "end" && tt.Animating() {
			t.Fatal("confirm-morph arm still animating at end frame")
		}
	}
	end := widths["end"]
	if end <= initial {
		t.Fatalf("confirm-morph arm did not change width: idle=%.2f end=%.2f", initial, end)
	}
	// Reference progress fractions at 0/50/100ms computed from mygoui v0.6.0
	// reference bounds (idle 164.90, arm 176.62/197.74/207.33, end 212.04).
	const (
		refInitial float32 = 164.90
		refEnd     float32 = 212.04
	)
	wantWidth := map[string]float32{
		"0ms":   176.62,
		"50ms":  197.74,
		"100ms": 207.33,
	}
	for _, label := range []string{"0ms", "50ms", "100ms"} {
		wantProgress := (wantWidth[label] - refInitial) / (refEnd - refInitial)
		gotProgress := (widths[label] - initial) / (end - initial)
		if diff := gotProgress - wantProgress; diff < -0.01 || diff > 0.01 {
			t.Fatalf("confirm-morph arm-%s progress = %.4f, want %.4f ±0.01 (width %.2f idle %.2f end %.2f)",
				label, gotProgress, wantProgress, widths[label], initial, end)
		}
	}
}
