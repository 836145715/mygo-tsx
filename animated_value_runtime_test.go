package mygotsx_test

import (
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func parseDecimalRuntimeText(texts []string) (string, float64, bool) {
	for _, s := range texts {
		if !strings.Contains(s, ".") {
			continue
		}
		if f, err := strconv.ParseFloat(s, 64); err == nil {
			return s, f, true
		}
	}
	return "", 0, false
}

func budgetPixelClass(tt *ui.Tester, label string) (int, bool) {
	r, ok := tt.Find(label)
	if !ok {
		return 0, false
	}
	c := tt.Image().RGBAAt(int(r.Center().X), int(r.Center().Y))
	switch {
	case c.R > 200 && c.G < 60 && c.B < 60:
		return 2, true // red
	case c.G > 200 && c.R < 60 && c.B < 60:
		return 1, true // green
	default:
		return 0, true
	}
}

func TestAnimatedNumberValueRuntime(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Show, Box, Column, Draw, Text, Button, animatedNumber } from "@mygo-tsx/core";
export default function App() {
  const value = signal(67);
  const visible = signal(true);
  function Metric() {
    const sweep = animatedNumber(() => value.get());
    const thresholdColor = () => (sweep.get() >= 75 ? "#ff0000" : "#00ff00");
    return <Column style={{ gap: 4 }}>
      <Text>{() => sweep.get().toFixed(2)}</Text>
      <Text>{() => (sweep.get() >= 75 ? "Elevated" : "Healthy")}</Text>
      <Box label="threshold-box" style={() => ({
        w: 40, h: 40,
        bg: thresholdColor(),
      })} />
      <Draw label="threshold-draw" style={{ w: 40, h: 40 }}
        layers={() => [{ shape: "rect", fill: thresholdColor() }]} />
    </Column>;
  }
  return <Column style={{ p: 12, gap: 8, bg: "#ffffff" }}>
    <Button onClick={() => value.set(76)}>bump</Button>
    <Button onClick={() => value.set(67)}>reset</Button>
    <Button onClick={() => visible.set(!visible.get())}>toggle-metric</Button>
    <Show when={() => visible.get()}>
      <Metric />
    </Show>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "67.00", "Healthy")

	for _, label := range []string{"threshold-box", "threshold-draw"} {
		if cls, ok := budgetPixelClass(tt, label); !ok || cls != 1 {
			t.Fatalf("initial %s class = %d ok=%v, want green", label, cls, ok)
		}
	}
	if _, ok := tt.AccessByRole(ui.RoleText, "67.00"); !ok {
		t.Fatalf("accessible initial value missing: %+v", tt.AccessAll())
	}
	if _, ok := tt.AccessByRole(ui.RoleText, "Healthy"); !ok {
		t.Fatalf("accessible initial status missing: %+v", tt.AccessAll())
	}

	if err := tt.Click("bump"); err != nil {
		t.Fatalf("Click bump: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "animated number starts")
	sawIntermediate := false
	sawThresholdSwitch := false
	for i := 0; i < 120 && tt.Animating(); i++ {
		text, val, ok := parseDecimalRuntimeText(tt.Texts())
		if !ok {
			t.Fatalf("value text missing, texts=%q", tt.Texts())
		}
		cls, boxOK := budgetPixelClass(tt, "threshold-box")
		if !boxOK || cls == 0 {
			t.Fatalf("threshold-box color class = %d ok=%v", cls, boxOK)
		}
		drawCls, drawOK := budgetPixelClass(tt, "threshold-draw")
		if !drawOK || drawCls == 0 || drawCls != cls {
			t.Fatalf("threshold-draw color class = %d (box %d) ok=%v", drawCls, cls, drawOK)
		}
		status := "Healthy"
		if val >= 75 {
			status = "Elevated"
		}
		if _, ok := tt.AccessByRole(ui.RoleText, text); !ok {
			t.Fatalf("accessible value %q missing: %+v", text, tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleText, status); !ok {
			t.Fatalf("accessible status %q missing at %s: %+v", status, text, tt.AccessAll())
		}
		// Avoid checking the exact 75.00 rounding boundary where rounded text
		// and unrounded threshold can legitimately differ by one frame step.
		if val < 74.99 {
			if cls != 1 {
				t.Fatalf("box not green below threshold at %s (class %d)", text, cls)
			}
		} else if val > 75.01 {
			if cls != 2 {
				t.Fatalf("box not red above threshold at %s (class %d)", text, cls)
			}
			sawThresholdSwitch = true
		}
		if val > 67.01 && val < 75.5 {
			sawIntermediate = true
		}
		tt.Frame()
	}
	if !sawIntermediate || !sawThresholdSwitch {
		t.Fatalf("animation did not interpolate/cross threshold: intermediate=%v switch=%v texts=%q", sawIntermediate, sawThresholdSwitch, tt.Texts())
	}
	if !tt.HasExactText("76.00") || !tt.HasExactText("Elevated") || tt.Animating() {
		t.Fatalf("settle failed texts=%q animating=%v", tt.Texts(), tt.Animating())
	}
	for _, label := range []string{"threshold-box", "threshold-draw"} {
		if cls, ok := budgetPixelClass(tt, label); !ok || cls != 2 {
			t.Fatalf("settled %s class = %d ok=%v, want red", label, cls, ok)
		}
	}

	// Reduced motion snaps the target on the next frame and stops the loop.
	tt.SetReduceMotion(true)
	if err := tt.Click("reset"); err != nil {
		t.Fatalf("Click reset: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("67.00") && tt.HasExactText("Healthy") }, "reduced motion snap")
	if tt.Animating() {
		t.Fatal("reduced motion left native animated value loop running")
	}
	for _, label := range []string{"threshold-box", "threshold-draw"} {
		if cls, ok := budgetPixelClass(tt, label); !ok || cls != 1 {
			t.Fatalf("reduced motion %s class = %d ok=%v, want green", label, cls, ok)
		}
	}

	// Unmounting the consumer component destroys its native animated binding.
	tt.SetReduceMotion(false)
	if err := tt.Click("bump"); err != nil {
		t.Fatalf("Click bump before hide: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "animated number restarts")
	if err := tt.Click("toggle-metric"); err != nil {
		t.Fatalf("Click toggle-metric: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		_, _, ok := parseDecimalRuntimeText(tt.Texts())
		return !ok && !tt.Animating()
	}, "unmount stops animated number")
	if err := tt.Click("toggle-metric"); err != nil {
		t.Fatalf("Click toggle-metric show: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("76.00") }, "remounted animated number value")
	if tt.Animating() {
		t.Fatal("remounted animated number started a stale animation")
	}
}
