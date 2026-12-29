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

func buildTypedBindingsUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "typed-bindings", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitTypedBindings(t *testing.T, tt *ui.Tester, cond func() bool, what string, instances ...*mygotsx.Instance) {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		for _, ins := range instances {
			if err := ins.Err(); err != nil {
				t.Fatalf("waiting for %s: instance %s error: %v", what, ins.ID(), err)
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestTypedBindingsHeadless(t *testing.T) {
	uiPath := buildTypedBindingsUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tracker := newCleanupTracker()
	if err := registerServices(engine, tracker); err != nil {
		t.Fatal(err)
	}
	ins, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "tb-one",
		Props: map[string]any{"name": "A"},
	})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 720, 760)
	defer tt.Close()

	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("Typed Bindings: A") &&
			tt.HasExactText("calc: Add(2,3)=5, Sum=6.5, Format=4.50 USD, Session=tb-one") &&
			tt.HasExactText("items: 0 []") &&
			tt.HasExactText("tags: -") &&
			tt.HasExactText("status: ready") &&
			tt.HasExactText("error: -") &&
			tt.HasExactText("No stored items")
	}, "initial typed bindings render", ins)

	// Struct/slice/options return path and state update.
	if err := tt.Click("Describe A"); err != nil {
		t.Fatalf("click Describe A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("status: describe=sum(3 args) demo:12") && tt.HasExactText("error: -")
	}, "Describe success", ins)

	// Store struct param/return, slice return, map return and keyed row update.
	if err := tt.Click("Put A"); err != nil {
		t.Fatalf("click Put A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("items: 1 [A item]") &&
			tt.HasExactText("tags: demo=1,typed=1") &&
			tt.HasExactText("status: put=item-a") &&
			tt.HasExactText("item: item-a - A item [demo,typed]") &&
			tt.HasExactText("error: -")
	}, "Put success", ins)

	// Go error return becomes a catchable JS exception with service/method context.
	if err := tt.Click("Divide A"); err != nil {
		t.Fatalf("click Divide A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText(`error: service "host:calculator": method "Divide": division by zero`)
	}, "Divide error propagation", ins)

	// Invalid argument validation also surfaces as a catchable JS error.
	if err := tt.Click("Bad A"); err != nil {
		t.Fatalf("click Bad A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText(`error: arg:service "host:calculator": method "Add": argument 1: expected number, got string`)
	}, "argument validation error", ins)

	// Bool return path + empty list fallback + map/slice reset.
	if err := tt.Click("Remove A"); err != nil {
		t.Fatalf("click Remove A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("items: 0 []") &&
			tt.HasExactText("tags: -") &&
			tt.HasExactText("status: remove=true") &&
			tt.HasExactText("error: -") &&
			tt.HasExactText("No stored items")
	}, "Remove bool return", ins)

	// Clear (void return) after re-adding an item.
	if err := tt.Click("Put A"); err != nil {
		t.Fatalf("click Put A again: %v", err)
	}
	waitTypedBindings(t, tt, func() bool { return tt.HasExactText("items: 1 [A item]") }, "Put before Clear", ins)
	if err := tt.Click("Clear A"); err != nil {
		t.Fatalf("click Clear A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("items: 0 []") && tt.HasExactText("status: cleared")
	}, "Clear void return", ins)

	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error: %v", err)
	}
	if got := tracker.count("calculator", "tb-one"); got != 1 {
		t.Fatalf("calculator cleanup count = %d, want 1", got)
	}
	if got := tracker.count("store", "tb-one"); got != 1 {
		t.Fatalf("store OnCleanup count = %d, want 1", got)
	}
}

func waitTracker(t *testing.T, tt *ui.Tester, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestTypedBindingsAsyncPromiseLifecycle(t *testing.T) {
	uiPath := buildTypedBindingsUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tracker := newCleanupTracker()
	if err := registerServices(engine, tracker); err != nil {
		t.Fatal(err)
	}
	ins, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "tb-async",
		Props: map[string]any{"name": "A"},
	})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 720, 960)
	defer tt.Close()

	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("Typed Bindings: A") &&
			tt.HasExactText("status: ready") &&
			tt.HasExactText("error: -") &&
			tt.HasExactText("greeting: idle") &&
			tt.HasExactText("greeting error: -")
	}, "initial async greeting render", ins)

	// Promise success resolves to a converted Go string and updates UI.
	if err := tt.Click("Greet A"); err != nil {
		t.Fatalf("click Greet A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("greeting: Hello, A!") &&
			tt.HasExactText("greeting error: -") &&
			tt.HasExactText("status: ready") &&
			tt.HasExactText("error: -")
	}, "FetchGreeting success", ins)

	// Go error rejects the Promise as a catchable Error with service/method context.
	if err := tt.Click("Greet Error"); err != nil {
		t.Fatalf("click Greet Error: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText(`greeting error: service "host:calculator": method "FetchGreeting": fetch greeting: name must not be "error"`) &&
			tt.HasExactText("greeting: idle")
	}, "FetchGreeting error rejection", ins)

	// Reload cancels the in-flight async context and resets the fresh service.
	if err := tt.Click("Slow Greet A"); err != nil {
		t.Fatalf("click Slow Greet A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("greeting: slow:loading")
	}, "SlowGreeting pending", ins)
	if err := ins.Reload(context.Background(), src); err != nil {
		t.Fatalf("Reload: %v", err)
	}
	waitTracker(t, tt, func() bool { return tracker.count("cancel", "tb-async") == 1 }, "Reload cancellation signal")
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("greeting: idle") &&
			tt.HasExactText("greeting error: -") &&
			tt.HasExactText("status: ready") &&
			tt.HasExactText("error: -")
	}, "reload resets async UI", ins)

	// Close cancels another in-flight async call without panicking or leaking
	// into the destroyed runtime.
	if err := tt.Click("Slow Greet A"); err != nil {
		t.Fatalf("click Slow Greet A after reload: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("greeting: slow:loading")
	}, "SlowGreeting pending after reload", ins)
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	waitTracker(t, tt, func() bool { return tracker.count("cancel", "tb-async") == 2 }, "Close cancellation signal")
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error: %v", err)
	}
	if got := tracker.count("calculator", "tb-async"); got != 2 {
		t.Fatalf("calculator cleanup count = %d, want 2 (reload + close)", got)
	}
	if got := tracker.count("store", "tb-async"); got != 2 {
		t.Fatalf("store OnCleanup count = %d, want 2 (reload + close)", got)
	}
}

func TestTypedBindingsMultiInstanceReloadIsolation(t *testing.T) {
	uiPath := buildTypedBindingsUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	tracker := newCleanupTracker()
	if err := registerServices(engine, tracker); err != nil {
		t.Fatal(err)
	}
	insA, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "tb-a",
		Props: map[string]any{"name": "A"},
	})
	if err != nil {
		t.Fatalf("Load A: %v", err)
	}
	insB, err := engine.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "tb-b",
		Props: map[string]any{"name": "B"},
	})
	if err != nil {
		t.Fatalf("Load B: %v", err)
	}
	tt := ui.NewTester(func() {
		ui.Row().Children(func() {
			insA.Render()
			insB.Render()
		})
	}, 1360, 760)
	defer tt.Close()

	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("Typed Bindings: A") &&
			tt.HasExactText("Typed Bindings: B") &&
			tt.HasExactText("calc: Add(2,3)=5, Sum=6.5, Format=4.50 USD, Session=tb-a") &&
			tt.HasExactText("calc: Add(2,3)=5, Sum=6.5, Format=4.50 USD, Session=tb-b")
	}, "two instances initial", insA, insB)

	if err := tt.Click("Put A"); err != nil {
		t.Fatalf("click Put A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("items: 1 [A item]") &&
			tt.HasExactText("item: item-a - A item [demo,typed]") &&
			tt.HasExactText("status: put=item-a")
	}, "A put", insA, insB)
	if !tt.HasExactText("items: 0 []") || !tt.HasExactText("status: ready") {
		t.Fatalf("A put leaked into B; texts=%q", tt.Texts())
	}

	if err := tt.Click("Put B"); err != nil {
		t.Fatalf("click Put B: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("items: 1 [B item]") &&
			tt.HasExactText("item: item-b - B item [demo,typed]") &&
			tt.HasExactText("item: item-a - A item [demo,typed]") &&
			tt.HasExactText("status: put=item-b")
	}, "B put isolated", insA, insB)

	// Reload A: old Calculator.Close + Store OnCleanup run, A state resets,
	// B keeps its items and cleanups are still untouched.
	if err := insA.Reload(context.Background(), src); err != nil {
		t.Fatalf("Reload A: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("status: ready") &&
			tt.HasExactText("items: 0 []") &&
			tt.HasExactText("tags: -") &&
			tt.HasExactText("No stored items")
	}, "A reload reset", insA, insB)
	if !tt.HasExactText("items: 1 [B item]") || !tt.HasExactText("status: put=item-b") {
		t.Fatalf("B state lost after A reload; texts=%q", tt.Texts())
	}
	if tracker.count("calculator", "tb-a") != 1 || tracker.count("store", "tb-a") != 1 {
		t.Fatalf("A cleanup counts after reload: calculator=%d store=%d, want 1/1",
			tracker.count("calculator", "tb-a"), tracker.count("store", "tb-a"))
	}
	if tracker.count("calculator", "tb-b") != 0 || tracker.count("store", "tb-b") != 0 {
		t.Fatalf("B cleaned up on A reload: calculator=%d store=%d",
			tracker.count("calculator", "tb-b"), tracker.count("store", "tb-b"))
	}

	// The reloaded Session gets a fresh service instance (session id persists).
	if err := tt.Click("Put A"); err != nil {
		t.Fatalf("click Put A after reload: %v", err)
	}
	waitTypedBindings(t, tt, func() bool {
		return tt.HasExactText("items: 1 [A item]") &&
			tt.HasExactText("item: item-a - A item [demo,typed]") &&
			tt.HasExactText("items: 1 [B item]") &&
			tt.HasExactText("item: item-b - B item [demo,typed]")
	}, "A fresh service after reload", insA, insB)

	if err := insA.Close(); err != nil {
		t.Fatalf("Close A: %v", err)
	}
	if err := insB.Close(); err != nil {
		t.Fatalf("Close B: %v", err)
	}
	tt.Frame()
	for _, ins := range []*mygotsx.Instance{insA, insB} {
		select {
		case <-ins.Done():
		case <-time.After(2 * time.Second):
			t.Fatalf("%s Done timeout", ins.ID())
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("%s error: %v", ins.ID(), err)
		}
	}
	if tracker.count("calculator", "tb-a") != 2 || tracker.count("store", "tb-a") != 2 {
		t.Fatalf("A cleanup counts after Close: calculator=%d store=%d, want 2/2",
			tracker.count("calculator", "tb-a"), tracker.count("store", "tb-a"))
	}
	if tracker.count("calculator", "tb-b") != 1 || tracker.count("store", "tb-b") != 1 {
		t.Fatalf("B cleanup counts after Close: calculator=%d store=%d, want 1/1",
			tracker.count("calculator", "tb-b"), tracker.count("store", "tb-b"))
	}
}
