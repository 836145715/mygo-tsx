package mygotsx_test

import (
	"context"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
)

const afterFrameOrderingTSX = `
import { signal, Column, Box, Text, Button, afterNextFrame } from "@mygo-tsx/core";
export default function App() {
  const stage = signal(0);
  const log = signal("idle");
  const width = signal(40);
  const appendLog = (s: string) => log.update((v: string) => (v === "idle" ? s : v + s));
  return (
    <Column style={{ w: 320, h: 280, p: 8, gap: 8, align: "start" }}>
      <Button label="schedule" onClick={() => {
        afterNextFrame(() => {
          stage.update((n: number) => n + 1);
          width.set(140);
          appendLog("A");
        });
      }}>schedule</Button>
      <Button label="cancel" onClick={() => {
        const off = afterNextFrame(() => { appendLog("X"); });
        off();
      }}>cancel</Button>
      <Button label="multi" onClick={() => {
        afterNextFrame(() => { appendLog("1"); });
        afterNextFrame(() => { appendLog("2"); });
      }}>multi</Button>
      <Text label="stage-text">{() => "stage:" + stage.get()}</Text>
      <Text label="log-text">{() => "log:" + log.get()}</Text>
      <Box
        label="motion-box"
        style={() => ({
          w: width.get(),
          h: 12,
          bg: "#3366ff",
          animate: { duration: 400, easing: "linear", width: true },
        })}
      />
    </Column>
  );
}
`

// TestAfterNextFrameOneShotCancelAndCommitOrdering verifies the one-shot
// afterNextFrame contract end-to-end through the real adapter/MyGo
// ui.AfterFrame hook: the callback fires after the next presented frame, its
// signal/ops commit before the following frame's motion tick and layout, it
// fires once, cancel suppresses it, and multiple callbacks fire in order.
func TestAfterNextFrameOneShotCancelAndCommitOrdering(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, tt := loadTSX(t, eng, afterFrameOrderingTSX, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)

	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("stage:0") && tt.HasExactText("log:idle")
	}, "afterNextFrame initial state")
	initial, ok := tt.Find("motion-box")
	if !ok || initial.W < 39 || initial.W > 41 {
		t.Fatalf("initial motion-box = %+v ok=%v, want width 40", initial, ok)
	}

	// The click handler schedules afterNextFrame during the frame-sync click
	// event. The click frame presents old state, then the callback runs after
	// present: its state/ops are posted for the following frame, not mutated
	// into the click frame.
	if err := tt.Click("schedule"); err != nil {
		t.Fatalf("click schedule: %v", err)
	}
	if !tt.HasExactText("stage:0") || !tt.HasExactText("log:idle") {
		t.Fatalf("after-frame callback committed into the trigger frame; texts=%q", tt.Texts())
	}
	if r, ok := tt.Find("motion-box"); !ok || r.W < initial.W-0.1 || r.W > initial.W+0.1 {
		t.Fatalf("trigger frame motion-box = %+v ok=%v, want width %.2f", r, ok, initial.W)
	}
	if tt.Animating() {
		t.Fatal("after-frame motion started before its staged commit applied")
	}

	// Next Tester.Frame drains the staged after-frame ops before motion tick and
	// layout: JS state text commits and the width transition starts at t=0.
	tt.Frame()
	if !tt.HasExactText("stage:1") || !tt.HasExactText("log:A") {
		t.Fatalf("staged state did not commit before next frame layout; texts=%q", tt.Texts())
	}
	first, ok := tt.Find("motion-box")
	if !ok || first.W < initial.W-0.1 || first.W > initial.W+0.1 {
		t.Fatalf("staged commit frame motion t=0 = %+v ok=%v, want width %.2f", first, ok, initial.W)
	}
	if !tt.Animating() {
		t.Fatal("staged after-frame commit did not start motion before the next frame")
	}
	// The following frame advances the native transition; the one-shot
	// callback does not run again.
	tt.Frame()
	next, ok := tt.Find("motion-box")
	if !ok || next.W <= initial.W || next.W >= 140 {
		t.Fatalf("motion next frame = %+v ok=%v, want 40 < w < 140", next, ok)
	}
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	if !tt.HasExactText("stage:1") || !tt.HasExactText("log:A") {
		t.Fatalf("one-shot callback reran; texts=%q", tt.Texts())
	}
	tt.Advance(600 * time.Millisecond)
	if tt.Animating() {
		t.Fatal("motion did not settle after 600ms")
	}

	// A cancelled callback never fires even though the subscribe call wakes a
	// frame before the cancel.
	if err := tt.Click("cancel"); err != nil {
		t.Fatalf("click cancel: %v", err)
	}
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	if !tt.HasExactText("log:A") || strings.Contains(strings.Join(tt.Texts(), "|"), "X") {
		t.Fatalf("cancelled after-frame callback fired; texts=%q", tt.Texts())
	}

	// Multiple subscriptions all fire once after the same presented frame in
	// registration order.
	if err := tt.Click("multi"); err != nil {
		t.Fatalf("click multi: %v", err)
	}
	tt.Frame()
	if !tt.HasExactText("log:A12") {
		t.Fatalf("multiple after-frame callbacks did not commit in order; texts=%q", tt.Texts())
	}
	tt.Frame()
	tt.Frame()
	if !tt.HasExactText("log:A12") {
		t.Fatalf("multiple after-frame callbacks reran; texts=%q", tt.Texts())
	}
}

const afterFrameProbeApp = `
import { record } from "host:probe";
import { Column, Button, afterNextFrame } from "@mygo-tsx/core";
export default function App() {
  return (
    <Column style={{ w: 320, h: 200, p: 8, gap: 8, align: "start" }}>
      <Button label="chain" onClick={() => {
        afterNextFrame(() => {
          record("first");
          afterNextFrame(() => record("second"));
        });
      }}>chain</Button>
    </Column>
  );
}
`

type afterFrameProbe struct {
	mu      sync.Mutex
	records []string
}

func (p *afterFrameProbe) add(s string) {
	p.mu.Lock()
	p.records = append(p.records, s)
	p.mu.Unlock()
}

func (p *afterFrameProbe) snapshot() []string {
	p.mu.Lock()
	defer p.mu.Unlock()
	return append([]string(nil), p.records...)
}

func registerAfterFrameProbe(t *testing.T, eng *mygotsx.Engine) *afterFrameProbe {
	t.Helper()
	probe := &afterFrameProbe{}
	if err := eng.RegisterModule("host:probe", func(mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		return map[string]mygotsx.HostFunc{
			"record": func(args []any) (any, error) {
				name, _ := args[0].(string)
				probe.add(name)
				return nil, nil
			},
		}, nil
	}); err != nil {
		t.Fatalf("RegisterModule host:probe: %v", err)
	}
	return probe
}

// TestAfterNextFrameCloseClearsPending verifies Close drops a pending
// one-shot callback scheduled from a callback (before the next frame) and
// leaves no error behind.
func TestAfterNextFrameCloseClearsPending(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	probe := registerAfterFrameProbe(t, eng)
	ins, tt := loadTSX(t, eng, afterFrameProbeApp, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("chain") }, "close probe mount")

	if err := tt.Click("chain"); err != nil {
		t.Fatalf("click chain: %v", err)
	}
	if got := probe.snapshot(); len(got) != 1 || got[0] != "first" {
		t.Fatalf("records after trigger frame = %v, want [first] (second pending)", got)
	}
	// The second afterNextFrame was scheduled from the first callback and is
	// pending for the next frame; Close before that frame must drop it.
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if got := probe.snapshot(); len(got) != 1 || got[0] != "first" {
		t.Fatalf("pending callback fired after Close: records=%v", got)
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error after Close: %v", ins.Err())
	}
	tt.Close()
}

// TestAfterNextFrameReloadClearsPending verifies a pending callback from the
// old Session is dropped on Reload while the new Session's own afterNextFrame
// callback still fires once after its first presented frame.
func TestAfterNextFrameReloadClearsPending(t *testing.T) {
	ctx := context.Background()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	probe := registerAfterFrameProbe(t, eng)
	ins, tt := loadTSX(t, eng, afterFrameProbeApp, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("chain") }, "reload probe mount")

	if err := tt.Click("chain"); err != nil {
		t.Fatalf("click chain: %v", err)
	}
	if got := probe.snapshot(); len(got) != 1 || got[0] != "first" {
		t.Fatalf("records after trigger frame = %v, want [first]", got)
	}

	const nextTSX = `
import { record } from "host:probe";
import { Column, Text, afterNextFrame } from "@mygo-tsx/core";
export default function App() {
  afterNextFrame(() => record("v2-frame"));
  return (
    <Column style={{ w: 320, h: 200, p: 8, gap: 8, align: "start" }}>
      <Text>{"reload-v2"}</Text>
    </Column>
  );
}
`
	nextSrc, _, err := compiler.TransformTSX("ui.tsx", nextTSX)
	if err != nil {
		t.Fatalf("TransformTSX v2: %v", err)
	}
	if err := ins.Reload(ctx, mygotsx.FromBytesNamed("ui.js", nextSrc)); err != nil {
		t.Fatalf("Reload: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("reload-v2") && len(probe.snapshot()) == 2 && probe.snapshot()[1] == "v2-frame"
	}, "reloaded session afterNextFrame")
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	got := probe.snapshot()
	if len(got) != 2 || got[0] != "first" || got[1] != "v2-frame" {
		t.Fatalf("records after Reload = %v, want [first v2-frame] (old pending dropped, new one-shot)", got)
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error after Reload: %v", ins.Err())
	}
}

func afterFrameHMRApp(version string) string {
	return `
import { record } from "host:probe";
import { Column, Button, Text, afterNextFrame } from "@mygo-tsx/core";
export default function App() {
  return (
    <Column style={{ w: 320, h: 200, p: 8, gap: 8, align: "start" }}>
      <Button label="chain" onClick={() => {
        afterNextFrame(() => {
          record("first");
          afterNextFrame(() => record("second"));
        });
      }}>chain</Button>
      <Text>{"` + version + `"}</Text>
    </Column>
  );
}
`
}

// TestAfterNextFrameHMRSafeAcrossUpdate verifies a pending one-shot callback
// survives a same-Session HMR component update without leaking or firing more
// than once, and the updated component renders.
func TestAfterNextFrameHMRSafeAcrossUpdate(t *testing.T) {
	ctx := context.Background()
	sources := map[string]string{
		"src/ui.tsx": afterFrameHMRApp("hmr-v1"),
	}
	build := hmrBuild(t, sources, "src/ui.tsx")
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	probe := registerAfterFrameProbe(t, eng)
	ins, err := eng.Load(ctx, mygotsx.FromBytesNamed(build.EntryID, build.Bootstrap), mygotsx.MountOptions{ID: "after-frame-hmr"})
	if err != nil {
		t.Fatalf("Load HMR artifact: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 600, 360)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("hmr-v1") }, "HMR initial")

	if err := tt.Click("chain"); err != nil {
		t.Fatalf("click chain: %v", err)
	}
	if got := probe.snapshot(); len(got) != 1 || got[0] != "first" {
		t.Fatalf("records after trigger frame = %v, want [first]", got)
	}
	sources["src/ui.tsx"] = afterFrameHMRApp("hmr-v2")
	next := hmrBuild(t, sources, "src/ui.tsx")
	upd, err := hmrUpdate(build, next, 1)
	if err != nil {
		t.Fatalf("hmr update payload: %v", err)
	}
	if _, err := ins.HotUpdate(ctx, upd); err != nil {
		t.Fatalf("HotUpdate: %v", err)
	}
	tt.Frame()
	tt.Frame()
	waitCond(t, tt, ins, func() bool {
		got := probe.snapshot()
		return tt.HasExactText("hmr-v2") && len(got) == 2 && got[1] == "second"
	}, "HMR update with pending after-frame callback")
	for i := 0; i < 3; i++ {
		tt.Frame()
	}
	got := probe.snapshot()
	if len(got) != 2 || got[0] != "first" || got[1] != "second" {
		t.Fatalf("records after HMR = %v, want [first second] (one-shot across HMR)", got)
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error after HMR: %v", ins.Err())
	}
}

// TestAfterNextFrameReleaseDevModeParity verifies afterNextFrame works the
// same in Release and DevMode engines (no DevMode-only gating).
func TestAfterNextFrameReleaseDevModeParity(t *testing.T) {
	const tsx = `
import { signal, Column, Button, Text, afterNextFrame } from "@mygo-tsx/core";
export default function App() {
  const value = signal("idle");
  return (
    <Column style={{ w: 240, h: 160, p: 8, gap: 8, align: "start" }}>
      <Button label="go" onClick={() => afterNextFrame(() => value.set("done"))}>go</Button>
      <Text>{() => "value:" + value.get()}</Text>
    </Column>
  );
}
`
	for _, dev := range []bool{false, true} {
		name := "release"
		if dev {
			name = "dev"
		}
		t.Run(name, func(t *testing.T) {
			eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: dev})
			ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
			defer closeAndDone(t, ins, tt)
			waitCond(t, tt, ins, func() bool { return tt.HasExactText("value:idle") }, "parity mount")
			if err := tt.Click("go"); err != nil {
				t.Fatalf("click go: %v", err)
			}
			if !tt.HasExactText("value:idle") {
				t.Fatalf("dev=%v after-frame committed into trigger frame; texts=%q", dev, tt.Texts())
			}
			tt.Frame()
			if !tt.HasExactText("value:done") {
				t.Fatalf("dev=%v after-frame state did not commit next frame; texts=%q", dev, tt.Texts())
			}
			if ins.Err() != nil {
				t.Fatalf("dev=%v unexpected error: %v", dev, ins.Err())
			}
		})
	}
}
