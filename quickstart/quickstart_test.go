package quickstart

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

const qsTSX = `
import { signal, Column, Row, Text, Button } from "@mygo-tsx/core";

export default function App(props: any) {
  const n = signal(Number(props.start ?? 0));
  return (
    <Column style={{ p: 8, gap: 4 }}>
      <Text>{"QS: "}{props.label}{" "}{() => n.get()}</Text>
      <Button onClick={() => n.update((v) => v + 1)}>Add</Button>
    </Column>
  );
}
`

func compileQS(t *testing.T, source string) []byte {
	t.Helper()
	out, _, err := compiler.TransformTSX("ui.tsx", source)
	if err != nil {
		t.Fatalf("compile test TSX: %v", err)
	}
	return out
}

func waitQSRender(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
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

func TestPrepareBytesRendersAndCloses(t *testing.T) {
	out := compileQS(t, qsTSX)
	var readyInst *mygotsx.Instance
	readyCalls, engineCalls, closeCalls := 0, 0, 0
	app, err := PrepareBytes(out, Options{
		Title:  "QS Test",
		Width:  320,
		Height: 200,
		Mount: mygotsx.MountOptions{
			ID:    "qs-bytes",
			Props: map[string]any{"start": float64(3), "label": "bytes"},
		},
		OnEngine: func(engine *mygotsx.Engine) error {
			engineCalls++
			if engine == nil {
				t.Fatal("OnEngine got nil engine")
			}
			return nil
		},
		OnReady: func(inst *mygotsx.Instance) {
			readyCalls++
			readyInst = inst
		},
		OnClose: func() { closeCalls++ },
	})
	if err != nil {
		t.Fatalf("PrepareBytes: %v", err)
	}
	if app.Engine == nil || app.Instance == nil {
		t.Fatal("prepared app missing Engine or Instance")
	}
	if app.Instance.ID() != "qs-bytes" {
		t.Fatalf("Instance.ID() = %q, want qs-bytes", app.Instance.ID())
	}
	if engineCalls != 1 || readyCalls != 1 || readyInst != app.Instance {
		t.Fatalf("hooks: engine=%d ready=%d readyInst=%p want %p", engineCalls, readyCalls, readyInst, app.Instance)
	}
	if app.Instance.Content() == nil {
		t.Fatal("Instance.Content() is nil")
	}
	tt := ui.NewTester(func() { app.Instance.Render() }, 320, 200)
	defer tt.Close()
	waitQSRender(t, tt, app.Instance, func() bool { return tt.HasExactText("QS: bytes 3") }, "initial render")
	if err := tt.Click("Add"); err != nil {
		t.Fatal(err)
	}
	waitQSRender(t, tt, app.Instance, func() bool { return tt.HasExactText("QS: bytes 4") }, "click update")

	if err := app.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-app.Instance.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout after Close")
	}
	if closeCalls != 1 {
		t.Fatalf("OnClose calls = %d, want 1", closeCalls)
	}
	if err := app.Close(); err != nil {
		t.Fatalf("second Close: %v", err)
	}
	if closeCalls != 1 {
		t.Fatalf("OnClose called again on second Close: %d", closeCalls)
	}
	if state := app.Instance.Diagnostics().State; state != "closed" {
		t.Fatalf("instance state = %q, want closed", state)
	}
	if err := app.Run(); err == nil {
		t.Fatal("Run after Close unexpectedly started")
	}
}

func TestPrepareFSAndFileAndMountProps(t *testing.T) {
	out := compileQS(t, qsTSX)
	artFS := fstest.MapFS{"dist/ui.js": {Data: out}}
	propsCalls := 0
	app, err := PrepareFS(artFS, "dist/ui.js", Options{
		Title: "QS FS",
		Mount: mygotsx.MountOptions{ID: "qs-fs"},
		MountProps: func(engine *mygotsx.Engine) map[string]any {
			propsCalls++
			if engine == nil {
				t.Fatal("MountProps got nil engine")
			}
			return map[string]any{"start": float64(5), "label": "fs"}
		},
	})
	if err != nil {
		t.Fatalf("PrepareFS: %v", err)
	}
	if propsCalls != 1 {
		t.Fatalf("MountProps calls = %d, want 1", propsCalls)
	}
	tt := ui.NewTester(func() { app.Instance.Render() }, 320, 200)
	waitQSRender(t, tt, app.Instance, func() bool { return tt.HasExactText("QS: fs 5") }, "fs initial render")

	p := filepath.Join(t.TempDir(), "ui.js")
	if err := os.WriteFile(p, out, 0o644); err != nil {
		t.Fatal(err)
	}
	appFile, err := PrepareFile(p, Options{
		Mount: mygotsx.MountOptions{
			ID:    "qs-file",
			Props: map[string]any{"start": float64(1), "label": "file"},
		},
	})
	if err != nil {
		t.Fatalf("PrepareFile: %v", err)
	}
	ttFile := ui.NewTester(func() { appFile.Instance.Render() }, 320, 200)
	waitQSRender(t, ttFile, appFile.Instance, func() bool { return ttFile.HasExactText("QS: file 1") }, "file initial render")

	_ = app.Close()
	tt.Frame()
	_ = appFile.Close()
	ttFile.Frame()
	tt.Close()
	ttFile.Close()
}

func TestPrepareSourceRelativeImportsAndPackages(t *testing.T) {
	srcFS := fstest.MapFS{
		"src/ui.tsx": {Data: []byte(`
import { signal, Column, Text, Button } from "@mygo-tsx/core";
import { greet } from "./greet";
import { Tag } from "mygoui-tsx";

export default function App(props: any) {
  const n = signal(Number(props.start ?? 0));
  return (
    <Column style={{ p: 8, gap: 4 }}>
      <Text>{greet(String(props.name))}{" "}{() => n.get()}</Text>
      <Tag label="hello" />
      <Button onClick={() => n.update((v) => v + 1)}>Add</Button>
    </Column>
  );
}
`)},
		"src/greet.ts": {Data: []byte(`export function greet(name: string) { return "Hi " + name; }`)},
	}
	pkgFS := fstest.MapFS{
		"src/index.tsx": {Data: []byte(`
import { Text } from "@mygo-tsx/core";
export function Tag(props: { label: string }) { return <Text>{"Tag: " + props.label}</Text>; }
`)},
	}
	app, err := PrepareSource(srcFS, "src/ui.tsx", Options{
		Title: "QS Source",
		Mount: mygotsx.MountOptions{
			ID:    "qs-source",
			Props: map[string]any{"name": "source", "start": float64(2)},
		},
		Packages: map[string]fs.FS{"mygoui-tsx": pkgFS},
	})
	if err != nil {
		t.Fatalf("PrepareSource: %v", err)
	}
	tt := ui.NewTester(func() { app.Instance.Render() }, 360, 220)
	defer tt.Close()
	waitQSRender(t, tt, app.Instance, func() bool {
		return tt.HasExactText("Hi source 2") && tt.HasExactText("Tag: hello")
	}, "source initial render")
	if err := tt.Click("Add"); err != nil {
		t.Fatal(err)
	}
	waitQSRender(t, tt, app.Instance, func() bool { return tt.HasExactText("Hi source 3") }, "source click")

	// ReloadSource recompiles the same embedded entry and reloads the instance.
	updatedFS := fstest.MapFS{
		"src/ui.tsx": {Data: []byte(`
import { Text } from "@mygo-tsx/core";
export default function App() { return <Text>{"Reloaded"}</Text>; }
`)},
	}
	if err := ReloadSource(context.Background(), app.Instance, updatedFS, "src/ui.tsx"); err != nil {
		t.Fatalf("ReloadSource: %v", err)
	}
	waitQSRender(t, tt, app.Instance, func() bool { return tt.HasExactText("Reloaded") }, "source reload")

	_ = app.Close()
	tt.Frame()
}

func TestPrepareErrorsAndOptionValidation(t *testing.T) {
	// Option validation.
	if _, err := PrepareBytes([]byte("x"), Options{Width: -1}); err == nil || !strings.Contains(err.Error(), "Width") {
		t.Fatalf("negative Width err = %v", err)
	}
	if _, err := PrepareBytes([]byte("x"), Options{MinWidth: 500, MaxWidth: 400}); err == nil || !strings.Contains(err.Error(), "MinWidth") {
		t.Fatalf("min > max err = %v", err)
	}
	if _, err := PrepareBytes([]byte("x"), Options{Dev: &DevOptions{}}); err == nil || !strings.Contains(err.Error(), "Dev.Manifest") {
		t.Fatalf("empty Dev.Manifest err = %v", err)
	}
	// Empty/missing sources.
	if _, err := PrepareBytes(nil, Options{}); err == nil || !strings.Contains(err.Error(), "empty") {
		t.Fatalf("empty bytes err = %v", err)
	}
	if _, err := PrepareFile("", Options{}); err == nil || !strings.Contains(err.Error(), "empty") {
		t.Fatalf("empty file path err = %v", err)
	}
	if _, err := PrepareFS(fstest.MapFS{}, "missing.js", Options{}); err == nil {
		t.Fatal("missing fs artifact unexpectedly loaded")
	}
	// Compile errors keep the structured *protocol.CompileError.
	var ce *protocol.CompileError
	brokenFS := fstest.MapFS{
		"src/ui.tsx": {Data: []byte(`import { X } from "./missing"; export default function App() { return <X />; }`)},
	}
	_, err := PrepareSource(brokenFS, "src/ui.tsx", Options{})
	if !errors.As(err, &ce) || protocol.CodeOf(err) != protocol.CodeCompile {
		t.Fatalf("broken source err = %T (%v), want CompileError", err, err)
	}
	if _, err := PrepareSource(fstest.MapFS{}, "src/ui.tsx", Options{}); !errors.As(err, &ce) {
		t.Fatalf("missing entry err = %T (%v), want CompileError", err, err)
	}
	// Package nil error.
	if _, err := PrepareSource(brokenFS, "src/ui.tsx", Options{Packages: map[string]fs.FS{"bad": nil}}); err == nil {
		t.Fatal("nil package fs unexpectedly accepted")
	}
	// Load failure after OnEngine closes resources through OnClose.
	closes := 0
	badMeta := []byte(`export default function App() { return null; }`)
	_, err = PrepareBytes(badMeta, Options{
		OnEngine: func(*mygotsx.Engine) error { return nil },
		OnClose:  func() { closes++ },
	})
	if err == nil {
		t.Fatal("artifact without protocol meta unexpectedly loaded")
	}
	if closes != 1 {
		t.Fatalf("OnClose after load failure = %d, want 1", closes)
	}
	// OnEngine failure reports the error and also runs OnClose.
	closes = 0
	boom := errors.New("engine boom")
	_, err = PrepareBytes(compileQS(t, qsTSX), Options{
		OnEngine: func(*mygotsx.Engine) error { return boom },
		OnClose:  func() { closes++ },
	})
	if !errors.Is(err, boom) || closes != 1 {
		t.Fatalf("OnEngine failure err=%v closes=%d", err, closes)
	}
	// Canceled context is rejected before load.
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := PrepareBytes(compileQS(t, qsTSX), Options{Context: ctx}); err == nil || !errors.Is(err, context.Canceled) {
		t.Fatalf("canceled context err = %v", err)
	}
}

func TestAppRunFakeLoopClosesAndReportsError(t *testing.T) {
	out := compileQS(t, qsTSX)
	closes := 0
	app, err := PrepareBytes(out, Options{
		Mount:   mygotsx.MountOptions{Props: map[string]any{"start": float64(0), "label": "run"}},
		OnClose: func() { closes++ },
	})
	if err != nil {
		t.Fatalf("PrepareBytes: %v", err)
	}
	app.runLoop = func(createWindow func()) error {
		if createWindow == nil {
			t.Fatal("nil createWindow callback")
		}
		return nil
	}
	if err := app.Run(); err != nil {
		t.Fatalf("App.Run: %v", err)
	}
	if closes != 1 || app.Instance.Diagnostics().State != "closed" {
		t.Fatalf("after Run: closes=%d state=%s", closes, app.Instance.Diagnostics().State)
	}
	if err := app.Run(); err == nil {
		t.Fatal("second App.Run unexpectedly succeeded")
	}

	closes = 0
	app2, err := PrepareBytes(out, Options{
		Mount:   mygotsx.MountOptions{Props: map[string]any{"start": float64(0), "label": "run2"}},
		OnClose: func() { closes++ },
	})
	if err != nil {
		t.Fatal(err)
	}
	runBoom := errors.New("run boom")
	app2.runLoop = func(func()) error { return runBoom }
	if err := app2.Run(); !errors.Is(err, runBoom) {
		t.Fatalf("App.Run err = %v, want run boom", err)
	}
	if closes != 1 || app2.Instance.Diagnostics().State != "closed" {
		t.Fatalf("after failing Run: closes=%d state=%s", closes, app2.Instance.Diagnostics().State)
	}
}

func TestAppDevWatcherReloadsAndReportsFailures(t *testing.T) {
	out := compileQS(t, qsTSX)
	dir := t.TempDir()
	outPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(outPath, out, 0o644); err != nil {
		t.Fatal(err)
	}
	manifest := filepath.Join(dir, "manifest.json")
	results := make(chan devbridge.Result, 4)
	onErrors := make(chan error, 4)
	app, err := PrepareBytes(out, Options{
		Mount: mygotsx.MountOptions{Props: map[string]any{"start": float64(0), "label": "dev"}},
		Dev: &DevOptions{
			Manifest: manifest,
			Interval: 5 * time.Millisecond,
			OnResult: func(res devbridge.Result) { results <- res },
		},
		OnError: func(err error) { onErrors <- err },
	})
	if err != nil {
		t.Fatalf("PrepareBytes: %v", err)
	}
	app.runLoop = func(createWindow func()) error {
		if err := devbridge.WriteManifest(manifest, devbridge.Event{
			Generation: 1, OK: true, Outfile: outPath, Entry: "src/ui.tsx",
		}); err != nil {
			t.Fatalf("write ok manifest: %v", err)
		}
		select {
		case res := <-results:
			if !res.Reloaded || res.Err != nil || res.Event.Generation != 1 {
				t.Fatalf("ok event result = %+v", res)
			}
		case <-time.After(3 * time.Second):
			t.Fatal("timed out waiting for dev ok event")
		}
		if err := devbridge.WriteManifest(manifest, devbridge.Event{
			Generation: 2, OK: false, Outfile: outPath, Entry: "src/ui.tsx", Error: "syntax boom",
		}); err != nil {
			t.Fatalf("write failed manifest: %v", err)
		}
		select {
		case res := <-results:
			if res.Reloaded || res.Err == nil || res.Event.Generation != 2 {
				t.Fatalf("failed event result = %+v", res)
			}
		case <-time.After(3 * time.Second):
			t.Fatal("timed out waiting for dev failure event")
		}
		select {
		case err := <-onErrors:
			if err == nil || !strings.Contains(err.Error(), "syntax boom") {
				t.Fatalf("OnError = %v", err)
			}
		case <-time.After(time.Second):
			t.Fatal("OnError not called for failed dev event")
		}
		return nil
	}
	if err := app.Run(); err != nil {
		t.Fatalf("App.Run with dev watcher: %v", err)
	}
}

func TestAppDevWatcherAppliesHMRUpdate(t *testing.T) {
	fsys := func(text string) fstest.MapFS {
		return fstest.MapFS{"src/ui.tsx": &fstest.MapFile{Data: []byte(`
import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>` + text + `</Text></Column>; }
`)}}
	}
	prev, err := compiler.TransformFSHMR(context.Background(), fsys("qs-hmr-v1"), "src/ui.tsx")
	if err != nil {
		t.Fatal(err)
	}
	next, err := compiler.TransformFSHMR(context.Background(), fsys("qs-hmr-v2"), "src/ui.tsx")
	if err != nil {
		t.Fatal(err)
	}
	script, manifestJSON, err := compiler.BuildHMRUpdate(prev, next, 1)
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	updatePath := filepath.Join(dir, "ui.update.1.js")
	if err := os.WriteFile(updatePath, script, 0o644); err != nil {
		t.Fatal(err)
	}
	outPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(outPath, next.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	manifest := filepath.Join(dir, "manifest.json")
	results := make(chan devbridge.Result, 4)
	app, err := PrepareBytes(prev.Bootstrap, Options{
		Mount: mygotsx.MountOptions{ID: "qs-dev-hmr"},
		Dev: &DevOptions{
			Manifest: manifest,
			Interval: 5 * time.Millisecond,
			OnResult: func(res devbridge.Result) { results <- res },
		},
	})
	if err != nil {
		t.Fatalf("PrepareBytes HMR: %v", err)
	}
	tt := ui.NewTester(func() { app.Instance.Render() }, 320, 200)
	defer func() {
		_ = app.Close()
		tt.Frame()
		tt.Close()
	}()
	waitQSRender(t, tt, app.Instance, func() bool {
		return strings.Contains(strings.Join(tt.Texts(), "|"), "qs-hmr-v1")
	}, "quickstart initial HMR UI")
	app.runLoop = func(createWindow func()) error {
		if err := devbridge.WriteManifest(manifest, devbridge.Event{
			Schema:         1,
			Mode:           "hmr",
			Generation:     2,
			HMRGeneration:  1,
			OK:             true,
			Outfile:        outPath,
			Entry:          "src/ui.tsx",
			UpdateFile:     updatePath,
			UpdateManifest: manifestJSON,
		}); err != nil {
			t.Fatalf("write HMR manifest: %v", err)
		}
		select {
		case res := <-results:
			if res.Err != nil || !res.HotUpdated || res.Reloaded {
				t.Fatalf("HMR dev result = %+v", res)
			}
		case <-time.After(3 * time.Second):
			t.Fatal("timed out waiting for HMR dev event")
		}
		waitQSRender(t, tt, app.Instance, func() bool {
			return strings.Contains(strings.Join(tt.Texts(), "|"), "qs-hmr-v2")
		}, "quickstart HMR updated UI")
		if app.Instance.HotUpdateStatus().Successes != 1 {
			t.Fatalf("HotUpdateStatus = %+v", app.Instance.HotUpdateStatus())
		}
		return nil
	}
	if err := app.Run(); err != nil {
		t.Fatalf("App.Run with HMR dev watcher: %v", err)
	}
}

func TestExampleSourcesCompileFromDisk(t *testing.T) {
	rootFS := os.DirFS("..")
	entries := []string{
		"examples/counter/src/ui.tsx",
		"examples/workbench/src/ui.tsx",
		"examples/custom-widget/src/ui.tsx",
		"examples/visuals/src/ui.tsx",
		"examples/dev-state/src/ui.tsx",
		"examples/typed-bindings/src/ui.tsx",
	}
	for _, entry := range entries {
		out, _, err := compiler.TransformFS(context.Background(), rootFS, entry)
		if err != nil {
			t.Errorf("embedded example %s does not compile: %v", entry, err)
			continue
		}
		if len(out) == 0 {
			t.Errorf("embedded example %s compiled to empty output", entry)
		}
	}
}

func TestRunBytesExitsNonZeroOnError(t *testing.T) {
	if os.Getenv("MYGO_TSX_QUICKSTART_EXIT_HELPER") == "1" {
		RunBytes(nil, Options{OnError: func(err error) {
			os.Stderr.WriteString("handled: " + err.Error() + "\n")
		}})
		return
	}
	cmd := exec.Command(os.Args[0], "-test.run=^TestRunBytesExitsNonZeroOnError$")
	cmd.Env = append(os.Environ(), "MYGO_TSX_QUICKSTART_EXIT_HELPER=1")
	out, err := cmd.CombinedOutput()
	var exitErr *exec.ExitError
	if !errors.As(err, &exitErr) || exitErr.ExitCode() != 1 {
		t.Fatalf("RunBytes error exit: err=%v output=%q", err, out)
	}
	if !strings.Contains(string(out), "handled:") || !strings.Contains(string(out), "empty") {
		t.Fatalf("RunBytes error output = %q, want handled message", out)
	}
}
