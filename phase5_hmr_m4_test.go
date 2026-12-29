package mygotsx_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	stdruntime "runtime"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/internal/testcli"
	"mygotsx/protocol"
)

const cliHMRDevV1 = `
import { Button, Column, Text, signal } from "@mygo-tsx/core";
const count = signal(0);
export default function App() {
  return (
    <Column>
      <Button onClick={() => count.update((n: number) => n + 1)}>Inc</Button>
      <Text>{() => "cli-dev-hmr-v1 count=" + count.get()}</Text>
    </Column>
  );
}
`

func writeCLIHMRDevFile(t *testing.T, dir, name, content string) {
	t.Helper()
	full := filepath.Join(dir, filepath.FromSlash(name))
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func killCLIProcess(cmd *exec.Cmd) {
	if cmd == nil || cmd.Process == nil {
		return
	}
	_ = cmd.Process.Kill()
	done := make(chan struct{})
	go func() {
		_ = cmd.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		if stdruntime.GOOS == "windows" {
			_ = exec.Command("taskkill", "/F", "/T", "/PID", fmt.Sprint(cmd.Process.Pid)).Run()
		}
		<-done
	}
}

func nextDevEvent(t *testing.T, ch <-chan devbridge.Event, what string, pred func(devbridge.Event) bool) devbridge.Event {
	t.Helper()
	deadline := time.After(30 * time.Second)
	for {
		select {
		case ev := <-ch:
			if pred(ev) {
				return ev
			}
		case <-deadline:
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

func TestCLIDevHMRIncrementalManifestUpdateAndRollback(t *testing.T) {
	dir := t.TempDir()
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", cliHMRDevV1)
	outfile := filepath.Join(dir, "dist", "ui.js")
	manifestPath := filepath.Join(dir, "manifest.json")

	cmd := exec.Command(testcli.CLI(t), "dev", "src/ui.tsx", "--hmr", "--outfile", outfile, "--manifest", manifestPath)
	cmd.Dir = dir
	cmd.WaitDelay = 2 * time.Second
	logPath := filepath.Join(t.TempDir(), "cli-dev-hmr.log")
	logFile, _ := os.Create(logPath)
	if logFile != nil {
		cmd.Stdout = logFile
		cmd.Stderr = logFile
	}
	if err := cmd.Start(); err != nil {
		t.Fatalf("start CLI dev --hmr: %v", err)
	}
	t.Cleanup(func() {
		killCLIProcess(cmd)
		if logFile != nil {
			_ = logFile.Close()
		}
	})
	readManifest := func() (*devbridge.Event, error) {
		data, err := os.ReadFile(manifestPath)
		if err != nil {
			return nil, err
		}
		ev, err := devbridge.Decode(data)
		if err != nil {
			return nil, err
		}
		return &ev, nil
	}
	waitManifest := func(what string, pred func(devbridge.Event) bool) devbridge.Event {
		t.Helper()
		deadline := time.Now().Add(30 * time.Second)
		for {
			ev, err := readManifest()
			if err == nil && pred(*ev) {
				return *ev
			}
			if time.Now().After(deadline) {
				if logFile != nil {
					_ = logFile.Sync()
				}
				t.Fatalf("timed out waiting for %s; cli.log=%s", what, readFileOrEmpty(logPath))
			}
			time.Sleep(20 * time.Millisecond)
		}
	}

	initial := waitManifest("initial dev --hmr manifest", func(ev devbridge.Event) bool {
		return ev.OK && ev.Schema == 1 && ev.Mode == "hmr" && ev.Generation >= 1 && ev.UpdateFile == "" && ev.Outfile == outfile
	})
	if initial.Entry != "src/ui.tsx" || len(initial.SourceMaps) == 0 {
		t.Fatalf("initial event metadata = %+v", initial)
	}
	if _, err := os.Stat(initial.SourceMaps[0].MapFile); err != nil {
		t.Fatalf("initial source map file missing: %v", err)
	}
	artifact, err := os.ReadFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	meta, found, err := protocol.ParseMeta(artifact)
	if err != nil || !found || meta.Format != protocol.FormatHMR || meta.EntryID != "src/ui.tsx" {
		t.Fatalf("initial dev --hmr artifact meta = %+v found=%v err=%v", meta, found, err)
	}

	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	src, err := mygotsx.FromFile(outfile)
	if err != nil {
		t.Fatal(err)
	}
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "cli-dev-hmr"})
	if err != nil {
		t.Fatalf("Load HMR bootstrap: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 640, 400)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "cli-dev-hmr-v1 count=0", "initial cli dev hmr UI")

	ctx, cancel := context.WithCancel(context.Background())
	events := make(chan devbridge.Event, 64)
	watcherDone := make(chan struct{})
	go func() {
		defer close(watcherDone)
		_ = (&devbridge.FileWatcher{
			Path:     manifestPath,
			Interval: 15 * time.Millisecond,
			OnEvent:  func(ev devbridge.Event) { events <- ev },
		}).Run(ctx)
	}()
	t.Cleanup(func() {
		cancel()
		select {
		case <-watcherDone:
		case <-time.After(2 * time.Second):
		}
	})
	host := &devbridge.Host{Instance: ins}
	first := nextDevEvent(t, events, "initial watcher event", func(ev devbridge.Event) bool { return ev.Schema == 1 && ev.OK && ev.UpdateFile == "" })
	firstRes := host.Apply(context.Background(), first)
	if firstRes.Err != nil || !firstRes.Reloaded || firstRes.HotUpdated {
		t.Fatalf("initial event apply = %+v", firstRes)
	}
	waitHMRContains(t, tt, ins, "cli-dev-hmr-v1 count=0", "initial event reload")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "cli-dev-hmr-v1 count=1") }, "count=1 before HMR")

	// Successful incremental update: v2 changes only the component body.
	v2 := strings.Replace(cliHMRDevV1, "cli-dev-hmr-v1", "cli-dev-hmr-v2", 1)
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", v2)
	ev2 := nextDevEvent(t, events, "incremental HMR event", func(ev devbridge.Event) bool {
		return ev.OK && ev.UpdateFile != "" && ev.HMRGeneration >= 1
	})
	if ev2.UpdateManifest == nil || len(ev2.SourceMaps) == 0 {
		t.Fatalf("HMR event missing update manifest/source maps: %+v", ev2)
	}
	var uMan compiler.HMRManifest
	if err := json.Unmarshal(ev2.UpdateManifest, &uMan); err != nil {
		t.Fatalf("decode updateManifest: %v", err)
	}
	if uMan.HMRSchema != 1 || uMan.Generation != ev2.HMRGeneration || uMan.Entry != "src/ui.tsx" {
		t.Fatalf("updateManifest = %+v", uMan)
	}
	if uMan.BaseGeneration != ev2.HMRGeneration-1 || uMan.PrevHashes == nil || len(uMan.PrevHashes) == 0 {
		t.Fatalf("updateManifest baseline = %+v (event hmrGeneration=%d)", uMan, ev2.HMRGeneration)
	}
	if _, err := os.Stat(ev2.UpdateFile); err != nil {
		t.Fatalf("update payload missing: %v", err)
	}
	mapData, err := os.ReadFile(ev2.SourceMaps[0].MapFile)
	if err != nil || !strings.Contains(string(mapData), "sourcesContent") {
		t.Fatalf("source map sidecar = len %d err=%v", len(mapData), err)
	}
	res2 := host.Apply(context.Background(), ev2)
	if res2.Err != nil || !res2.HotUpdated || res2.Reloaded || res2.Fallback {
		t.Fatalf("incremental apply = %+v", res2)
	}
	waitHMRContains(t, tt, ins, "cli-dev-hmr-v2 count=1", "cli HMR v2 state preserved")
	if ins.HotUpdateStatus().Successes != 1 || ins.HotUpdateStatus().Generation != ev2.HMRGeneration {
		t.Fatalf("HotUpdateStatus after CLI event = %+v (event gen %d)", ins.HotUpdateStatus(), ev2.HMRGeneration)
	}

	// Compile error event: ok=false, UI unchanged, no Instance.Reload/HotUpdate.
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", `export default function App( {`)
	errEv := nextDevEvent(t, events, "compile failure event", func(ev devbridge.Event) bool { return !ev.OK })
	if errEv.Mode != "hmr" || errEv.Error == "" {
		t.Fatalf("failed HMR event = %+v", errEv)
	}
	errRes := host.Apply(context.Background(), errEv)
	var ce *protocol.CompileError
	if !errors.As(errRes.Err, &ce) || errRes.HotUpdated || errRes.Reloaded {
		t.Fatalf("compile failure apply = %+v", errRes)
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "cli-dev-hmr-v2 count=1") {
		t.Fatalf("compile failure changed UI: %q", hmrTexts(tt))
	}

	// Fix after compile error: next successful build is another HMR update and
	// keeps state from the last good generation.
	v3 := strings.Replace(cliHMRDevV1, "cli-dev-hmr-v1", "cli-dev-hmr-v3", 1)
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", v3)
	ev3 := nextDevEvent(t, events, "recovered HMR event", func(ev devbridge.Event) bool {
		return ev.OK && ev.UpdateFile != "" && ev.HMRGeneration > ev2.HMRGeneration
	})
	res3 := host.Apply(context.Background(), ev3)
	if res3.Err != nil || !res3.HotUpdated {
		t.Fatalf("recovered apply = %+v", res3)
	}
	waitHMRContains(t, tt, ins, "cli-dev-hmr-v3 count=1", "cli HMR v3 state preserved")

	// Valid-build runtime failure: HotUpdate factory throws and rolls back;
	// the host falls back to Reload, whose bootstrap also throws, so the old UI
	// and Session stay intact.
	broken := `throw new Error("cli-dev-hmr-top-level-boom");
` + cliHMRDevV1
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", broken)
	evBroken := nextDevEvent(t, events, "broken runtime HMR event", func(ev devbridge.Event) bool {
		return ev.OK && ev.UpdateFile != "" && ev.HMRGeneration > ev3.HMRGeneration
	})
	brokenRes := host.Apply(context.Background(), evBroken)
	if brokenRes.Err == nil || !brokenRes.Fallback || brokenRes.HotUpdateErr == nil || brokenRes.HotUpdated {
		t.Fatalf("broken runtime apply = %+v", brokenRes)
	}
	tt.Frame()
	if !strings.Contains(hmrTexts(tt), "cli-dev-hmr-v3 count=1") || ins.Err() != nil {
		t.Fatalf("failed HMR rollback UI state: %q err=%v", hmrTexts(tt), ins.Err())
	}

	// Fix after failed update: the failed runtime update never committed HMR
	// generation 3 on the Session, while the next CLI build advanced to
	// hmrGeneration 4 from the broken build. The stale baseline delta must be
	// rejected and the host must fall back to a full Reload of the v4 bootstrap
	// instead of executing modules against an outdated baseline.
	v4 := strings.Replace(cliHMRDevV1, "cli-dev-hmr-v1", "cli-dev-hmr-v4", 1)
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", v4)
	ev4 := nextDevEvent(t, events, "post-rollback HMR event", func(ev devbridge.Event) bool {
		return ev.OK && ev.UpdateFile != "" && ev.HMRGeneration > evBroken.HMRGeneration
	})
	res4 := host.Apply(context.Background(), ev4)
	if res4.Err != nil || res4.HotUpdated || !res4.Reloaded || !res4.Fallback || res4.HotUpdateErr == nil {
		t.Fatalf("post-rollback apply = %+v", res4)
	}
	waitHMRContains(t, tt, ins, "cli-dev-hmr-v4 count=0", "cli HMR v4 full reload fallback")
}

func readFileOrEmpty(path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return string(b)
}

func TestCLIReleaseBuildStripsHMRAndSourceMaps(t *testing.T) {
	dir := t.TempDir()
	writeCLIHMRDevFile(t, dir, "src/ui.tsx", `
import { Column, Text } from "@mygo-tsx/core";
export default function App() { return <Column><Text>release-strip</Text></Column>; }
`)
	runBuild := func(extra ...string) (string, string, error) {
		outfile := filepath.Join(dir, "dist", "ui-"+strings.Join(extra, "_")+".js")
		args := append([]string{"build", "src/ui.tsx", "--outfile", outfile}, extra...)
		cmd := exec.Command(testcli.CLI(t), args...)
		cmd.Dir = dir
		cmd.WaitDelay = 3 * time.Second
		out, err := cmd.CombinedOutput()
		if err != nil {
			return "", string(out), err
		}
		data, err := os.ReadFile(outfile)
		if err != nil {
			return "", string(out), err
		}
		return string(data), string(out), nil
	}
	releaseArtifact, out, err := runBuild("--release")
	if err != nil {
		t.Fatalf("build --release: %v\n%s", err, out)
	}
	if !strings.Contains(out, "release") {
		t.Fatalf("build --release output missing mode marker: %q", out)
	}
	for _, marker := range []string{
		"mygo-tsx-hmr",
		"__createHMRKernel",
		"globalThis.__mygo_hmr",
		"__mygo_devtools_set_enabled",
		"__mygo_devtools_snapshot",
		"sourceMappingURL",
		"sourcesContent",
	} {
		if strings.Contains(releaseArtifact, marker) {
			t.Fatalf("release artifact leaked %q", marker)
		}
	}
	// Default build is also a release-compatible ESM artifact: no HMR
	// bootstrap/kernel or source maps (optional devtools hooks remain for
	// backward compatibility with the unchanged default dev flow).
	defaultArtifact, out, err := runBuild()
	if err != nil {
		t.Fatalf("default build: %v\n%s", err, out)
	}
	for _, marker := range []string{"mygo-tsx-hmr", "__createHMRKernel", "globalThis.__mygo_hmr", "sourceMappingURL", "sourcesContent"} {
		if strings.Contains(defaultArtifact, marker) {
			t.Fatalf("default artifact leaked %q", marker)
		}
	}
	// --hmr is the dev-only artifact and does carry the bootstrap/maps.
	hmrArtifact, out, err := runBuild("--hmr")
	if err != nil {
		t.Fatalf("build --hmr: %v\n%s", err, out)
	}
	for _, marker := range []string{"mygo-tsx-hmr", "__createHMRKernel", "sourcesContent"} {
		if !strings.Contains(hmrArtifact, marker) {
			t.Fatalf("HMR artifact missing %q", marker)
		}
	}
	// Modes are mutually exclusive.
	if _, out, err := runBuild("--hmr", "--release"); err == nil || !strings.Contains(out, "mutually exclusive") {
		t.Fatalf("--hmr --release error = %v output=%q", err, out)
	}
}

func TestHMRM4LongRunMetricsOptIn(t *testing.T) {
	if os.Getenv("MYGO_TSX_PHASE5_M4_METRICS") != "1" {
		t.Skip("set MYGO_TSX_PHASE5_M4_METRICS=1 to run the opt-in HMR long-run/memory metrics")
	}
	sources := map[string]string{"src/ui.tsx": cliHMRDevV1}
	prev := hmrBuild(t, sources, "src/ui.tsx")
	_, ins, tt := newHMRInstance(t, mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second}, prev, nil)
	defer closeAndDone(t, ins, tt)
	waitHMRContains(t, tt, ins, "cli-dev-hmr-v1 count=0", "metrics initial UI")
	clickAndWait(t, tt, ins, "Inc", func() bool { return strings.Contains(hmrTexts(tt), "count=1") }, "metrics count=1")
	baseNodes := ins.Stats().Nodes
	baseCallbacks := ins.Stats().Callbacks
	baseGoroutines := stdruntime.NumGoroutine()

	const rounds = 100
	var buildDur, applyDur time.Duration
	for i := 1; i <= rounds; i++ {
		text := "cli-dev-hmr-v1"
		if i%2 == 1 {
			text = "cli-dev-hmr-long-" + time.Now().Format("150405.000")
		}
		nextSources := map[string]string{"src/ui.tsx": strings.Replace(cliHMRDevV1, "cli-dev-hmr-v1", text, 1)}
		bStart := time.Now()
		next := hmrBuild(t, nextSources, "src/ui.tsx")
		upd, err := hmrUpdate(prev, next, uint64(i))
		if err != nil {
			t.Fatalf("round %d payload: %v", i, err)
		}
		buildDur += time.Since(bStart)
		aStart := time.Now()
		if _, err := ins.HotUpdate(context.Background(), upd); err != nil {
			t.Fatalf("round %d HotUpdate: %v", i, err)
		}
		tt.Frame()
		applyDur += time.Since(aStart)
		prev = next
	}
	stats := ins.Stats()
	if stats.Nodes != baseNodes || stats.Callbacks != baseCallbacks {
		t.Fatalf("long-run HMR leaked nodes/callbacks: nodes %d->%d callbacks %d->%d", baseNodes, stats.Nodes, baseCallbacks, stats.Callbacks)
	}
	goroutines := stdruntime.NumGoroutine()
	if goroutines > baseGoroutines+2 {
		t.Fatalf("long-run HMR goroutines grew %d -> %d", baseGoroutines, goroutines)
	}
	if !strings.Contains(hmrTexts(tt), "count=1") {
		t.Fatalf("long-run HMR lost state: %q", hmrTexts(tt))
	}
	stdruntime.GC()
	var ms stdruntime.MemStats
	stdruntime.ReadMemStats(&ms)
	t.Logf("HMR M4 long-run: rounds=%d build=%s/round apply=%s/round nodes=%d callbacks=%d goroutines=%d->%d heapAlloc=%d KiB",
		rounds, buildDur/rounds, applyDur/rounds, stats.Nodes, stats.Callbacks, baseGoroutines, goroutines, ms.HeapAlloc/1024)
}
