package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/testwait"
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
	entry := filepath.Join(root, "examples", "dev-state", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitFor(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	testwait.Wait(t, tt, ins, 3*time.Second, cond, what)
}

func TestDevStateExampleRestoresAndResets(t *testing.T) {
	uiPath := buildExampleUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "dev-state-example",
		Props: map[string]any{"note": "example"},
	})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 520, 360)
	defer tt.Close()
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("mygo-tsx Dev State") &&
			tt.HasExactText("Count: 0") &&
			tt.HasExactText("Note: example")
	}, "initial render")

	if err := tt.Click("Increment"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("Count: 1") }, "increment")

	var mu sync.Mutex
	host := map[string]any{"theme": "dark"}
	exports, imports := 0, 0
	ins.EnableDevState(mygotsx.DevStateHooks{
		ExportHost: func() (map[string]any, error) {
			mu.Lock()
			defer mu.Unlock()
			exports++
			cp := make(map[string]any, len(host))
			for k, v := range host {
				cp[k] = v
			}
			return cp, nil
		},
		ImportHost: func(state map[string]any) error {
			mu.Lock()
			defer mu.Unlock()
			imports++
			host = state
			return nil
		},
	})
	if err := ins.Reload(context.Background(), src); err != nil {
		t.Fatalf("Reload with dev state: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Count: 1") && tt.HasExactText("Note: example")
	}, "state restored across reload")
	mu.Lock()
	if exports == 0 || imports == 0 || host["theme"] != "dark" {
		t.Fatalf("host state hooks: exports=%d imports=%d host=%v", exports, imports, host)
	}
	mu.Unlock()

	// Manual export/restore round trip on the active Session.
	host["theme"] = "light"
	snap, err := ins.ExportDevState(context.Background())
	if err != nil {
		t.Fatalf("ExportDevState: %v", err)
	}
	if snap.Host["theme"] != "light" {
		t.Fatalf("snapshot host = %v", snap.Host)
	}
	if err := tt.Click("Increment"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("Count: 2") }, "increment before restore")
	host["theme"] = "other"
	if err := ins.RestoreDevState(context.Background(), snap); err != nil {
		t.Fatalf("RestoreDevState: %v", err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("Count: 1") }, "manual restore")
	mu.Lock()
	if host["theme"] != "light" {
		t.Fatalf("ImportHost not applied by RestoreDevState: %v", host)
	}
	mu.Unlock()

	// Opt-out resets JS state on the next Reload.
	ins.DisableDevState()
	if err := tt.Click("Increment"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, tt, ins, func() bool { return tt.HasExactText("Count: 2") }, "increment before reset reload")
	if err := ins.Reload(context.Background(), src); err != nil {
		t.Fatalf("Reload after DisableDevState: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Count: 0") && tt.HasExactText("Note: example")
	}, "opt-out reset")

	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	// Keep an optional dist artifact check similar to other examples.
	if _, err := os.Stat(filepath.Join(repoRoot(t), "examples", "dev-state", "dist", "ui.js")); err != nil {
		t.Logf("note: examples/dev-state/dist/ui.js not built (optional)")
	}
}
