package mygotsx_test

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/devbridge"
	"mygotsx/internal/testutil"
	"mygotsx/protocol"
)

func devBridgeArtifact(label string) string {
	return fixtureMeta + fmt.Sprintf(`
import { registerStyles, createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  registerStyles({ 1: { p: 8, gap: 4 } });
  const root = createNode("Column", { style: 1 });
  const t = createNode("Text", { text: "%s" });
  insertChild(root, t, 0);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`, label)
}

func TestCLIDevGenericBuildNotificationsAndManifestSchema(t *testing.T) {
	root, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	dir := t.TempDir()
	entry := filepath.Join(dir, "ui.tsx")
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	marker := filepath.Join(dir, "notify.txt")
	callback := filepath.Join(dir, "notify.mjs")
	if err := os.WriteFile(entry, []byte(`import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>cli-bridge-v1</Text></Column>; }`), 0o644); err != nil {
		t.Fatal(err)
	}
	cb := fmt.Sprintf(`import fs from "node:fs";
const err = (process.env.MYGO_TSX_RELOAD_ERROR || "").replace(/\s+/g, " ").trim();
fs.appendFileSync(%q, [process.env.MYGO_TSX_RELOAD_SCHEMA, process.env.MYGO_TSX_RELOAD_OK, process.env.MYGO_TSX_RELOAD_GENERATION, err].join("|") + "\n");
`, marker)
	if err := os.WriteFile(callback, []byte(cb), 0o644); err != nil {
		t.Fatal(err)
	}
	onBuild := fmt.Sprintf(`node "%s"`, callback)
	cmd := exec.Command("node", cli, "dev", entry, "--outfile", outfile, "--manifest", manifest, "--on-build", onBuild)
	cmd.Dir = root
	cmd.WaitDelay = 2 * time.Second
	logPath := filepath.Join(os.TempDir(), fmt.Sprintf("mygotsx-cli-bridge-%d.log", time.Now().UnixNano()))
	logFile, _ := os.Create(logPath)
	if logFile != nil {
		cmd.Stdout = logFile
		cmd.Stderr = logFile
	}
	if err := cmd.Start(); err != nil {
		t.Fatalf("start CLI dev: %v", err)
	}
	defer func() {
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
		if logFile != nil {
			_ = logFile.Close()
		}
		_ = os.Remove(logPath)
	}()
	waitCondFile := func(what string, timeout time.Duration, cond func() bool) {
		t.Helper()
		deadline := time.Now().Add(timeout)
		for !cond() {
			if time.Now().After(deadline) {
				if logFile != nil {
					_ = logFile.Sync()
				}
				t.Fatalf("timed out waiting for %s; manifest=%q marker=%q log=%s", what, testutil.ReadFileMaybe(manifest), testutil.ReadFileMaybe(marker), testutil.ReadFileMaybe(logPath))
			}
			time.Sleep(20 * time.Millisecond)
		}
	}
	readManifest := func() map[string]any {
		b, err := os.ReadFile(manifest)
		if err != nil {
			return nil
		}
		var m map[string]any
		if json.Unmarshal(b, &m) != nil {
			return nil
		}
		return m
	}
	markerHas := func(wantOK string, minGen int) bool {
		for _, line := range strings.Split(testutil.ReadFileMaybe(marker), "\n") {
			parts := strings.SplitN(line, "|", 4)
			if len(parts) < 3 || parts[0] != "1" || parts[1] != wantOK {
				continue
			}
			var gen int
			if _, err := fmt.Sscanf(parts[2], "%d", &gen); err == nil && gen >= minGen {
				return true
			}
		}
		return false
	}
	// The build/completion marker is written by a separate Node callback
	// process; under parallel `go test ./...` load its startup can be delayed,
	// so allow the same 30s budget as TestCLIDevWatchRebuildNotifyManifest.
	waitCondFile("initial build + on-build", 30*time.Second, func() bool {
		m := readManifest()
		if m == nil {
			return false
		}
		gen, _ := m["generation"].(float64)
		ok, _ := m["ok"].(bool)
		schema, _ := m["schema"].(float64)
		return ok && schema == 1 && gen >= 1 && markerHas("1", 1)
	})
	// Introduce a compile error: manifest records ok=false with full fields,
	// last good artifact stays, and --on-build forwards OK=0 + error.
	bad := `import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>broken`
	if err := os.WriteFile(entry, []byte(bad), 0o644); err != nil {
		t.Fatal(err)
	}
	waitCondFile("failed build notification", 30*time.Second, func() bool {
		m := readManifest()
		if m == nil {
			return false
		}
		ok, _ := m["ok"].(bool)
		gen, _ := m["generation"].(float64)
		errText, _ := m["error"].(string)
		_, hasOutfile := m["outfile"]
		_, hasEntry := m["entry"]
		return !ok && gen >= 1 && errText != "" && hasOutfile && hasEntry && markerHas("0", 1)
	})
	goodArtifact, _ := os.ReadFile(outfile)
	if !strings.Contains(string(goodArtifact), "cli-bridge-v1") {
		t.Fatalf("failed rebuild replaced last good artifact: %q", goodArtifact)
	}
	// Fix the source: generation increments and the successful notification
	// carries new content.
	v2 := `import { Column, Text } from "@mygo-tsx/core"; export default function App(){ return <Column><Text>cli-bridge-v2</Text></Column>; }`
	if err := os.WriteFile(entry, []byte(v2), 0o644); err != nil {
		t.Fatal(err)
	}
	waitCondFile("fixed build notification", 30*time.Second, func() bool {
		m := readManifest()
		if m == nil {
			return false
		}
		ok, _ := m["ok"].(bool)
		gen, _ := m["generation"].(float64)
		b, _ := os.ReadFile(outfile)
		// Wait for generation >= 2 and the first successful fixed-build
		// notification. The watcher plus content-poll fallback can emit a
		// duplicate rebuild (gen 3) before the poller observes gen 2, so do
		// not require the manifest to still show exactly gen 2 (same race
		// class as TestCLIDevWatchRebuildNotifyManifest).
		return ok && gen >= 2 && strings.Contains(string(b), "cli-bridge-v2") && markerHas("1", 2)
	})
	_ = cmd.Process.Kill()
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		if runtime.GOOS == "windows" {
			_ = exec.Command("taskkill", "/F", "/T", "/PID", fmt.Sprint(cmd.Process.Pid)).Run()
		}
		select {
		case <-done:
		case <-time.After(2 * time.Second):
		}
	}
}

func TestDevBridgeCustomBuilderWithoutCLI(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	dir := t.TempDir()
	outfile := filepath.Join(dir, "ui.js")
	manifest := filepath.Join(dir, "manifest.json")
	if err := os.WriteFile(outfile, []byte(devBridgeArtifact("custom-v1")), 0o644); err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(ctx, mygotsx.FromBytes([]byte(devBridgeArtifact("custom-v1"))), mygotsx.MountOptions{ID: "custom-builder"})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer closeAndDone(t, ins, tt)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("custom-v1") }, "initial custom view")

	results := make(chan devbridge.Result, 8)
	host := &devbridge.Host{Instance: ins, ReloadTimeout: 5 * time.Second}
	bus := devbridge.NewBus()
	unsub := bus.OnBuild(func(ev devbridge.Event) {
		results <- host.Apply(ctx, ev)
	})
	defer unsub()
	watcher := &devbridge.FileWatcher{
		Path:     manifest,
		Interval: 10 * time.Millisecond,
		OnEvent:  func(ev devbridge.Event) { _ = bus.Publish(ev) },
	}
	watchDone := make(chan error, 1)
	go func() { watchDone <- watcher.Run(ctx) }()

	nextResult := func(what string, timeout time.Duration, cond func(devbridge.Result) bool) devbridge.Result {
		t.Helper()
		deadline := time.Now().Add(timeout)
		for {
			select {
			case res := <-results:
				if cond(res) {
					return res
				}
				t.Fatalf("unexpected result while waiting for %s: %+v", what, res)
			case <-time.After(10 * time.Millisecond):
			}
			if time.Now().After(deadline) {
				t.Fatalf("timed out waiting for %s", what)
			}
		}
	}
	waitView := func(label string) {
		t.Helper()
		deadline := time.Now().Add(3 * time.Second)
		for {
			tt.Frame()
			if tt.HasExactText(label) {
				return
			}
			if time.Now().After(deadline) {
				t.Fatalf("timed out waiting for view %q; texts=%q err=%v", label, tt.Texts(), ins.Err())
			}
			time.Sleep(5 * time.Millisecond)
		}
	}

	// Second builder path (no CLI): write artifact + manifest, watcher -> bus
	// -> Host.Apply -> Instance.Reload.
	if err := os.WriteFile(outfile, []byte(devBridgeArtifact("custom-v2")), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := devbridge.WriteManifest(manifest, devbridge.Event{
		Schema: devbridge.SchemaVersion, Generation: 1, OK: true, Outfile: outfile, Entry: "custom.tsx", ModuleID: "custom", BuiltAt: time.Now(),
	}); err != nil {
		t.Fatal(err)
	}
	res1 := nextResult("custom v2 reload", 5*time.Second, func(r devbridge.Result) bool { return r.Event.Generation == 1 && r.Event.OK })
	if res1.Err != nil || !res1.Reloaded {
		t.Fatalf("custom v2 result = %+v", res1)
	}
	waitView("custom-v2")
	if st := ins.ReloadStatus(); st.Generation != 2 || st.Attempts != 1 || st.Successes != 1 {
		t.Fatalf("reload status after custom v2 = %+v", st)
	}

	// Failed build artifact notification: Host distinguishes failure, skips
	// Reload, returns a structured CompileError, and the old UI stays intact.
	if err := devbridge.WriteManifest(manifest, devbridge.Event{
		Schema: devbridge.SchemaVersion, Generation: 1, OK: false, Entry: "custom.tsx", Outfile: outfile, Error: "custom builder syntax error", BuiltAt: time.Now(),
	}); err != nil {
		t.Fatal(err)
	}
	res2 := nextResult("failed build notification", 5*time.Second, func(r devbridge.Result) bool { return !r.Event.OK && r.Event.Generation == 1 })
	if res2.Reloaded || res2.Err == nil || protocol.CodeOf(res2.Err) != protocol.CodeCompile {
		t.Fatalf("failed build result = %+v", res2)
	}
	tt.Frame()
	if !tt.HasExactText("custom-v2") {
		t.Fatalf("failed build changed UI: %q", tt.Texts())
	}
	if st := ins.ReloadStatus(); st.Generation != 2 || st.Attempts != 1 || st.Failures != 0 {
		t.Fatalf("failed build event should not call Reload: %+v", st)
	}

	// Next successful custom build reloads again.
	if err := os.WriteFile(outfile, []byte(devBridgeArtifact("custom-v3")), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := devbridge.WriteManifest(manifest, devbridge.Event{
		Schema: devbridge.SchemaVersion, Generation: 2, OK: true, Outfile: outfile, Entry: "custom.tsx", ModuleID: "custom", BuiltAt: time.Now(),
	}); err != nil {
		t.Fatal(err)
	}
	res3 := nextResult("custom v3 reload", 5*time.Second, func(r devbridge.Result) bool { return r.Event.Generation == 2 && r.Event.OK })
	if res3.Err != nil || !res3.Reloaded {
		t.Fatalf("custom v3 result = %+v", res3)
	}
	waitView("custom-v3")
	if st := ins.ReloadStatus(); st.Generation != 3 || st.Attempts != 2 || st.Failures != 0 {
		t.Fatalf("reload status after custom v3 = %+v", st)
	}
	if host.LastGoodGeneration() != 2 || host.LastFailedGeneration() != 1 || host.Attempts() != 3 {
		t.Fatalf("host counters good=%d failed=%d attempts=%d", host.LastGoodGeneration(), host.LastFailedGeneration(), host.Attempts())
	}

	cancel()
	select {
	case err := <-watchDone:
		if err != nil {
			t.Fatalf("watcher stopped with error: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("watcher did not stop")
	}
}
