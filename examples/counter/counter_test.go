package main

import (
	"context"
	"os"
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

func buildExampleUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "counter", "src", "ui.tsx")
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
	deadline := time.Now().Add(3 * time.Second)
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

func TestCounterHeadless(t *testing.T) {
	uiPath := buildExampleUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatalf("FromFile: %v", err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "counter-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 520, 480)
	defer tt.Close()

	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("mygo-tsx Counter") && tt.HasExactText("Count: 0")
	}, "initial render")
	if !tt.HasExactText("还没有点击") {
		t.Fatalf("Show fallback not shown initially: %q", tt.Texts())
	}

	// Click increments count; Show switches to the positive branch.
	if err := tt.Click("Increment"); err != nil {
		t.Fatalf("Click Increment: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Count: 1") && !tt.HasExactText("还没有点击")
	}, "count 1 + Show branch")

	// Input value hosting + OnChange event back into JS signal.
	if err := tt.Focus("输入名字"); err != nil {
		t.Fatalf("Focus input: %v (texts=%q)", err, tt.Texts())
	}
	tt.Type("Ada")
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Hello, Ada")
	}, "input name echo")

	// Reset returns to count 0 and the fallback branch.
	if err := tt.Click("Reset"); err != nil {
		t.Fatalf("Click Reset: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Count: 0") && tt.HasExactText("还没有点击")
	}, "reset to 0")

	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done did not close after Tester.Frame")
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error: %v", ins.Err())
	}
	// Repeated Load/Close cycle for this example (leak sanity).
	for i := 0; i < 2; i++ {
		ins2, err := eng.Load(context.Background(), src, mygotsx.MountOptions{})
		if err != nil {
			t.Fatalf("reload cycle %d Load: %v", i, err)
		}
		tt2 := ui.NewTester(func() { ins2.Render() }, 320, 240)
		tt2.Frame()
		if err := ins2.Close(); err != nil {
			t.Fatalf("reload cycle %d Close: %v", i, err)
		}
		tt2.Frame()
		select {
		case <-ins2.Done():
		case <-time.After(2 * time.Second):
			t.Fatal("cycle Done timeout")
		}
		tt2.Close()
	}
}

func TestDoubleInstanceStateIsolation(t *testing.T) {
	uiPath := buildExampleUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins1, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "ins-1"})
	if err != nil {
		t.Fatalf("Load ins1: %v", err)
	}
	ins2, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "ins-2"})
	if err != nil {
		t.Fatalf("Load ins2: %v", err)
	}
	tt1 := ui.NewTester(func() { ins1.Render() }, 520, 480)
	defer tt1.Close()
	tt2 := ui.NewTester(func() { ins2.Render() }, 520, 480)
	defer tt2.Close()
	waitFor(t, tt1, ins1, func() bool { return tt1.HasExactText("Count: 0") }, "instance 1 initial")
	waitFor(t, tt2, ins2, func() bool { return tt2.HasExactText("Count: 0") }, "instance 2 initial")

	if err := tt1.Click("Increment"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, tt1, ins1, func() bool { return tt1.HasExactText("Count: 1") }, "instance 1 increment")
	// Instance 2 must remain at 0 and not see instance 1's state.
	tt2.Frame()
	if !tt2.HasExactText("Count: 0") || tt2.HasExactText("Count: 1") {
		t.Fatalf("instance 2 state leaked: %q", tt2.Texts())
	}
	if err := tt2.Click("Increment"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, tt2, ins2, func() bool { return tt2.HasExactText("Count: 1") }, "instance 2 increment")
	// Instance 1 stays at 1 as well (both independently at 1).
	tt1.Frame()
	if !tt1.HasExactText("Count: 1") {
		t.Fatalf("instance 1 changed unexpectedly: %q", tt1.Texts())
	}

	// Input state is also independent.
	if err := tt1.Focus("输入名字"); err != nil {
		t.Fatal(err)
	}
	tt1.Type("Ada")
	waitFor(t, tt1, ins1, func() bool { return tt1.HasExactText("Hello, Ada") }, "instance 1 input")
	tt2.Frame()
	if !tt2.HasExactText("Hello, world") {
		t.Fatalf("instance 2 input leaked: %q", tt2.Texts())
	}

	for _, ins := range []*mygotsx.Instance{ins1, ins2} {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
	}
	tt1.Frame()
	tt2.Frame()
	for i, ins := range []*mygotsx.Instance{ins1, ins2} {
		select {
		case <-ins.Done():
		case <-time.After(2 * time.Second):
			t.Fatalf("instance %d Done timeout", i+1)
		}
	}
}

func TestExampleDistExistsOptional(t *testing.T) {
	root := repoRoot(t)
	p := filepath.Join(root, "examples", "counter", "dist", "ui.js")
	if _, err := os.Stat(p); err != nil {
		t.Skip("dist/ui.js not built; run `npm run build:example` to build it")
	}
	src, err := mygotsx.FromFile(p)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("load dist/ui.js: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 480, 400)
	defer tt.Close()
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("mygo-tsx Counter") }, "dist initial render")
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	if err := ins.Wait(ctx); err != nil {
		t.Fatal(err)
	}
}
