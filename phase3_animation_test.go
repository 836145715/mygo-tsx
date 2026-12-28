package mygotsx_test

import (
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

// TestAnimationEnterExitSettle covers declarative enter/exit via
// s.Enter/s.Exit + ui.Animate, checking Tester.Advance/Animating and that the
// node is gone after the exit settles.
func TestAnimationEnterExitSettle(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { signal, Show, Column, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const shown = signal(true);
  return <Column style={{ p: 8, gap: 6 }}>
    <Button onClick={() => shown.set(!shown.get())}>toggle</Button>
    <Show when={() => shown.get()}>
      <Text style={{
        opacity: 1,
        enter: { opacity: 0, y: 12, scale: 0.9 },
        exit: { opacity: 0, y: -8, scale: 0.9 },
        animate: { duration: 180, easing: "easeOut" },
      }}>animated-card</Text>
    </Show>
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("animated-card") }, "initial animated card")
	// Let any initial enter motion settle.
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("animation still running after settling the initial mount")
	}

	// Toggle off: the exit transition keeps animating for a while, then the
	// node is removed from the retained tree.
	if err := tt.Click("toggle"); err != nil {
		t.Fatalf("click toggle: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "exit animation starts")
	tt.Advance(40 * time.Millisecond)
	if !tt.Animating() {
		t.Fatal("exit animation ended too early (40ms into 180ms)")
	}
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("exit animation kept running after Advance")
	}
	if tt.HasExactText("animated-card") {
		t.Fatalf("exited card still present; texts=%q", tt.Texts())
	}

	// Toggle back on: enter animation runs and settles with the text present.
	if err := tt.Click("toggle"); err != nil {
		t.Fatalf("click toggle on: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("animated-card") }, "card re-enters")
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "enter animation starts")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("enter animation kept running after Advance")
	}
	if !tt.HasExactText("animated-card") {
		t.Fatalf("re-entered card missing; texts=%q", tt.Texts())
	}
}

// TestAnimationStyleChangeAndSpring covers animate changes from a signal
// (background/opacity) using spring configuration, plus reduced motion.
func TestAnimationStyleChangeAndSpring(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { signal, Column, Box, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const on = signal(false);
  return <Column style={{ p: 8, gap: 6 }}>
    <Button onClick={() => on.set(!on.get())}>switch-style</Button>
    <Text>{() => (on.get() ? "state:on" : "state:off")}</Text>
    <Box label="spring-box" style={() => ({
      w: 60, h: 40, radius: 6, bg: on.get() ? "accent" : "surface",
      opacity: on.get() ? 1 : 0.6,
      animate: { spring: { preset: "snappy", duration: 200, bounce: 0.2 }, colors: true, opacity: true },
    })} />
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("state:off") }, "initial state")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("idle before style toggle")
	}
	if err := tt.Click("switch-style"); err != nil {
		t.Fatalf("click switch-style: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("state:on") }, "state toggled")
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "spring style animation starts")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("spring animation did not settle")
	}

	// With reduced motion, pose changes snap but paint/opacity transitions
	// still settle; verify the tester exposes the control and the view does
	// not get stuck animating.
	tt.SetReduceMotion(true)
	if err := tt.Click("switch-style"); err != nil {
		t.Fatalf("click switch-style back: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("state:off") }, "state toggled back")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("reduced-motion transition did not settle")
	}
}

// TestSharedElementMatchTransition covers matchId -> Transition.Match with
// Position/Size/Fly across a Show branch swap.
func TestSharedElementMatchTransition(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, tt := loadTSX(t, eng, `
import { signal, Show, Column, Box, Text, Button } from "@mygo-tsx/core";
export default function App() {
  const detail = signal(false);
  const anim = { duration: 240, easing: "easeInOut", position: true, size: true, fly: true };
  return <Column style={{ p: 12, gap: 8 }}>
    <Button onClick={() => detail.set(!detail.get())}>toggle-detail</Button>
    <Show
      when={() => detail.get()}
      fallback={
        <Box label="hero-card" matchId="hero" animate={anim} style={{ w: 48, h: 36, bg: "accent", radius: 4 }}>
          <Text style={{ fg: "accentText" }}>thumb</Text>
        </Box>
      }
    >
      <Box label="hero-card" matchId="hero" animate={anim} style={{ w: 180, h: 110, bg: "accent", radius: 10 }}>
        <Text style={{ fg: "accentText" }}>detail</Text>
      </Box>
    </Show>
  </Column>;
}
`, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool { return tt.HasExactText("thumb") }, "initial thumb")
	tt.Advance(2 * time.Second)
	start, ok := tt.Find("hero-card")
	if !ok || start.W < 40 {
		t.Fatalf("initial thumb = %+v (%v), want width ~48", start, ok)
	}

	if err := tt.Click("toggle-detail"); err != nil {
		t.Fatalf("click toggle-detail: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("detail") }, "detail branch")
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "match transition starts")

	// Mid-flight the new card is flying from the thumbnail box: width is not
	// yet the final 180.
	tt.Advance(32 * time.Millisecond)
	mid, ok := tt.Find("hero-card")
	if !ok || mid.W <= 0 || mid.W >= 179 {
		t.Fatalf("mid-flight match box = %+v (%v), want width between 48 and 180", mid, ok)
	}
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("match transition did not settle")
	}
	end, ok := tt.Find("hero-card")
	if !ok || end.W < 175 {
		t.Fatalf("settled detail = %+v (%v), want width ~180", end, ok)
	}
	if !tt.HasExactText("detail") || tt.HasExactText("thumb") {
		t.Fatalf("branch swap texts wrong: %q", tt.Texts())
	}

	// Swap back and settle at the thumbnail size.
	if err := tt.Click("toggle-detail"); err != nil {
		t.Fatalf("click toggle-detail back: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("thumb") }, "thumb branch back")
	tt.Advance(2 * time.Second)
	if tt.Animating() {
		t.Fatal("match transition back did not settle")
	}
	back, ok := tt.Find("hero-card")
	if !ok || back.W > 55 {
		t.Fatalf("settled thumb = %+v (%v), want width ~48", back, ok)
	}
}

// TestAnimationConfigDiagnostics covers invalid animation specs reporting
// structured RenderError in DevMode and deterministic rejections without
// panicking in the UI thread.
func TestAnimationConfigDiagnostics(t *testing.T) {
	badCases := []struct {
		name string
		anim string
		want string
	}{
		{"both_duration_and_spring", `{ duration: 100, spring: "snappy" }`, "either duration or spring"},
		{"bad_easing", `{ duration: 100, easing: "wobble" }`, "unknown easing"},
		{"bad_bounce", `{ spring: { bounce: 1.5 } }`, "between -1 and 1"},
		{"mixed_physical_perceptual", `{ spring: { preset: "snappy", stiffness: 200 } }`, "cannot be combined"},
		{"unknown_option", `{ duration: 100, wobble: true }`, "unknown animation option"},
	}
	for _, tc := range badCases {
		t.Run(tc.name, func(t *testing.T) {
			eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: time.Second})
			tsx := `
import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column><Text style={{ animate: ` + tc.anim + ` }}>x</Text></Column>;
}`
			ins, err := compiler.LoadTSX(context.Background(), eng, "ui.tsx", tsx, mygotsx.MountOptions{})
			if err != nil {
				t.Fatalf("LoadTSX compile: %v", err)
			}
			tt := ui.NewTester(func() { ins.Render() }, 240, 160)
			defer tt.Close()
			deadline := time.Now().Add(2 * time.Second)
			for {
				tt.Frame()
				ierr := ins.Err()
				if ierr != nil {
					var re *protocol.RenderError
					if !errors.As(ierr, &re) {
						t.Fatalf("err = %T (%v), want *RenderError", ierr, ierr)
					}
					if !strings.Contains(re.Message, tc.want) {
						t.Fatalf("RenderError.Message = %q, want %q", re.Message, tc.want)
					}
					break
				}
				if time.Now().After(deadline) {
					t.Fatalf("timed out waiting for RenderError %q", tc.want)
				}
				time.Sleep(5 * time.Millisecond)
			}
			_ = ins.Close()
			tt.Frame()
			<-ins.Done()
		})
	}
}
