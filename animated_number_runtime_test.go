package mygotsx_test

import (
	"math"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func parseMoneyText(t *testing.T, texts []string) (string, float64, bool) {
	t.Helper()
	for _, s := range texts {
		if !strings.HasPrefix(s, "$") {
			continue
		}
		body := strings.ReplaceAll(strings.TrimPrefix(s, "$"), ",", "")
		f, err := strconv.ParseFloat(body, 64)
		if err == nil {
			return s, f, true
		}
	}
	return "", 0, false
}

func parseMsText(t *testing.T, texts []string) (string, float64, bool) {
	t.Helper()
	for _, s := range texts {
		if !strings.HasSuffix(s, " ms") {
			continue
		}
		f, err := strconv.ParseFloat(strings.TrimSuffix(s, " ms"), 64)
		if err == nil {
			return s, f, true
		}
	}
	return "", 0, false
}

func TestAnimatedNumericContentTransitionRuntime(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tsx := `
import { signal, Show, Column, Text, Button } from "@mygo-tsx/core";
const money = (n: number) => "$" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const ms = (n: number) => n.toFixed(1) + " ms";
export default function App() {
  const revenue = signal(49585);
  const latency = signal(17.9);
  const show = signal(true);
  return <Column style={{ p: 12, gap: 8 }}>
    <Button onClick={() => revenue.set(51420)}>bump-revenue</Button>
    <Button onClick={() => revenue.set(60000)}>reset-revenue</Button>
    <Button onClick={() => latency.set(16.7)}>set-latency</Button>
    <Button onClick={() => show.set(!show.get())}>toggle-metrics</Button>
    <Show when={() => show.get()}>
      <Text contentTransition={{ numeric: true }}>{() => money(revenue.get())}</Text>
    </Show>
    <Text contentTransition={{ numeric: true, animation: { duration: 200, easing: "easeOut" } }}>{() => ms(latency.get())}</Text>
  </Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "$49,585", "17.9 ms")
	if _, ok := tt.AccessByRole(ui.RoleText, "$49,585"); !ok {
		t.Fatalf("initial accessible revenue text missing: %+v", tt.AccessAll())
	}

	if err := tt.Click("bump-revenue"); err != nil {
		t.Fatalf("Click bump-revenue: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "revenue interpolation starts")
	revenueText, revenueVal, ok := parseMoneyText(t, tt.Texts())
	if !ok || !(revenueVal > 49585 && revenueVal < 51420) {
		t.Fatalf("intermediate revenue = %q (%v), texts=%q", revenueText, revenueVal, tt.Texts())
	}
	if _, ok := tt.AccessByRole(ui.RoleText, revenueText); !ok {
		t.Fatalf("accessible name does not follow intermediate %q: %+v", revenueText, tt.AccessAll())
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("$51,420") && !tt.Animating() }, "revenue settles")
	if _, ok := tt.AccessByRole(ui.RoleText, "$51,420"); !ok {
		t.Fatalf("settled accessible revenue text missing: %+v", tt.AccessAll())
	}

	if err := tt.Click("set-latency"); err != nil {
		t.Fatalf("Click set-latency: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "latency timed interpolation starts")
	latencyText, latencyVal, ok := parseMsText(t, tt.Texts())
	if !ok || !(latencyVal > 16.7 && latencyVal < 17.9) || math.IsNaN(latencyVal) {
		t.Fatalf("intermediate latency = %q (%v), texts=%q", latencyText, latencyVal, tt.Texts())
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("16.7 ms") && !tt.Animating() }, "latency settles")

	// Reduced motion snaps to the new target without animating.
	tt.SetReduceMotion(true)
	if err := tt.Click("reset-revenue"); err != nil {
		t.Fatalf("Click reset-revenue: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("$60,000") }, "reduced motion snaps")
	if tt.Animating() {
		t.Fatal("reduced motion left numeric animation running")
	}

	// Unmounting during an animation stops the native frame loop.
	tt.SetReduceMotion(false)
	if err := tt.Click("bump-revenue"); err != nil {
		t.Fatalf("Click bump-revenue before hide: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.Animating() }, "revenue interpolation restarts")
	if err := tt.Click("toggle-metrics"); err != nil {
		t.Fatalf("Click toggle-metrics: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		_, _, ok := parseMoneyText(t, tt.Texts())
		return !ok && !tt.Animating()
	}, "unmount stops numeric animation")
	if err := tt.Click("toggle-metrics"); err != nil {
		t.Fatalf("Click toggle-metrics show: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("$51,420") }, "remounted target text")
	if tt.Animating() {
		t.Fatal("remounted numeric text started a stale animation")
	}
}
