package main

import (
	"context"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildVisualsUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "visuals", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitFor(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestVisualsHeadless(t *testing.T) {
	uiPath := buildVisualsUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "visuals-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 880, 640)
	defer tt.Close()

	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("mygo-tsx Visuals") &&
			tt.HasExactText("Motion panel") &&
			tt.HasExactText("thumb") &&
			tt.HasExactText("anim: on") &&
			tt.HasExactText("detail: off")
	}, "visuals initial render")
	waitFor(t, tt, ins, func() bool { return ins.Stats().CanvasDraws >= 1 }, "canvas first draw")

	// Declarative animation toggle: exit animates then settles; re-enter works.
	if err := tt.Click("Toggle animation"); err != nil {
		t.Fatalf("click Toggle animation: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("anim: off") }, "animation state off")
	waitFor(t, tt, ins, func() bool { return tt.Animating() }, "panel exit animation starts")
	tt.Advance(2 * time.Second)
	waitFor(t, tt, ins, func() bool { return !tt.HasExactText("Motion panel") && !tt.Animating() }, "panel exit settled")
	if err := tt.Click("Toggle animation"); err != nil {
		t.Fatalf("click Toggle animation back: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("anim: on") && tt.HasExactText("Motion panel") }, "panel re-entered")
	tt.Advance(2 * time.Second)
	waitFor(t, tt, ins, func() bool { return !tt.Animating() }, "panel enter settled")

	// Shared element matchId transition.
	if err := tt.Click("Toggle shared element"); err != nil {
		t.Fatalf("click Toggle shared element: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("detail: on") && tt.HasExactText("Shared detail") }, "shared detail branch")
	waitFor(t, tt, ins, func() bool { return tt.Animating() }, "shared element transition starts")
	tt.Advance(2 * time.Second)
	waitFor(t, tt, ins, func() bool { return !tt.Animating() }, "shared element transition settled")
	if r, ok := tt.Find("shared-card"); !ok || r.W < 250 {
		t.Fatalf("shared-card settled rect = %+v (%v), want wide detail card", r, ok)
	}

	// Canvas commands update redraws the offscreen cache once.
	draws := ins.Stats().CanvasDraws
	if live := ins.Stats().LiveCanvases; live != 1 {
		t.Fatalf("LiveCanvases = %d, want 1", live)
	}
	if err := tt.Click("Update canvas"); err != nil {
		t.Fatalf("click Update canvas: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return ins.Stats().CanvasDraws > draws }, "canvas redrawn after command change")

	// ShaderBox presets run and request animation frames without errors.
	waitFor(t, tt, ins, func() bool {
		_, ok := tt.Find("shader-wave")
		return ok
	}, "shader box present")
	tt.Advance(120 * time.Millisecond)
	if ins.Err() != nil {
		t.Fatalf("unexpected error after shader frames: %v", ins.Err())
	}
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	waitForCloseDone(t, ins)
	if ins.Stats().LiveCanvases != 0 {
		t.Fatalf("LiveCanvases after Close = %d, want 0", ins.Stats().LiveCanvases)
	}
}

func waitForCloseDone(t *testing.T, ins *mygotsx.Instance) {
	t.Helper()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}
