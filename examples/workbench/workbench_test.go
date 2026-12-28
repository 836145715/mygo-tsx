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

func buildWorkbenchUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "workbench", "src", "ui.tsx")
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

// TestWorkbenchHeadless is the Phase 2 exit-criteria workbench demo test: it
// mounts Sidebar, Tabs, List, Dialog and a custom Go widget from real TSX
// compiled by @mygo-tsx/cli and drives interactions through ui.NewTester.
func TestWorkbenchHeadless(t *testing.T) {
	uiPath := buildWorkbenchUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	engine := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	if err := registerStatusBadge(engine); err != nil {
		t.Fatal(err)
	}
	ins, err := engine.Load(context.Background(), src, mygotsx.MountOptions{ID: "workbench-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 860, 560)
	defer tt.Close()

	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Workbench") &&
			tt.HasExactText("Page: inbox") &&
			tt.HasExactText("user:inbox") &&
			tt.HasExactText("Panel A") &&
			tt.HasExactText("Alpha") &&
			tt.HasExactText("Selected: a")
	}, "workbench initial render")

	// Sidebar selection -> controlled value -> status badge prop update.
	if err := tt.Click("Settings"); err != nil {
		t.Fatalf("Click Settings: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Page: settings") && tt.HasExactText("user:settings")
	}, "sidebar selection")

	// Tabs -> native selection change -> controlled index -> panel switch.
	if err := tt.Click("Activity"); err != nil {
		t.Fatalf("Click Activity tab: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Panel B") && !tt.HasExactText("Panel A")
	}, "tab panel switch")

	// List selection -> controlled key back to JS.
	if err := tt.Click("Beta"); err != nil {
		t.Fatalf("Click Beta row: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Selected: b")
	}, "list selection")

	// Dialog open/close with controlled open signal.
	if err := tt.Click("Open dialog"); err != nil {
		t.Fatalf("Click Open dialog: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return tt.HasExactText("Dialog content")
	}, "dialog open")
	if err := tt.Click("Close dialog"); err != nil {
		t.Fatalf("Click Close dialog: %v", err)
	}
	waitFor(t, tt, ins, func() bool {
		return !tt.HasExactText("Dialog content")
	}, "dialog close")

	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if ins.Err() != nil {
		t.Fatalf("unexpected instance error: %v", ins.Err())
	}
}
