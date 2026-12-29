package devbridge_test

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

const hmrDevFixtureV1 = `
import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column><Text>dev-hmr-v1</Text></Column>;
}
`

const hmrDevFixtureV2 = `
import { Column, Text } from "@mygo-tsx/core";
export default function App() {
  return <Column><Text>dev-hmr-v2</Text></Column>;
}
`

func buildDevHMR(t *testing.T, source string) *compiler.HMRBuild {
	t.Helper()
	fsys := fstest.MapFS{"src/ui.tsx": &fstest.MapFile{Data: []byte(source)}}
	build, err := compiler.TransformFSHMR(context.Background(), fsys, "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR: %v", err)
	}
	return build
}

func writeDevHMRUpdate(t *testing.T, dir string, prev, next *compiler.HMRBuild, gen uint64) devbridge.Event {
	t.Helper()
	script, manifest, err := compiler.BuildHMRUpdate(prev, next, gen)
	if err != nil {
		t.Fatalf("BuildHMRUpdate: %v", err)
	}
	updatePath := filepath.Join(dir, "ui.js.update."+strconv.FormatUint(gen, 10)+".js")
	if err := os.WriteFile(updatePath, script, 0o644); err != nil {
		t.Fatal(err)
	}
	outPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(outPath, next.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	return devbridge.Event{
		Schema:         2,
		Mode:           "hmr",
		Generation:     gen + 1,
		HMRGeneration:  gen,
		OK:             true,
		Outfile:        outPath,
		Entry:          next.EntryID,
		UpdateFile:     updatePath,
		UpdateManifest: json.RawMessage(manifest),
	}
}

func loadDevHMRInstance(t *testing.T, id string, bootstrap []byte) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{DevMode: true, ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytesNamed("ui.js", bootstrap), mygotsx.MountOptions{ID: id})
	if err != nil {
		t.Fatalf("Load HMR bootstrap: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	t.Cleanup(func() {
		_ = ins.Close()
		tt.Frame()
		select {
		case <-ins.Done():
		case <-time.After(2 * time.Second):
		}
		tt.Close()
	})
	return ins, tt
}

func waitDevText(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, want string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for {
		tt.Frame()
		for _, s := range tt.Texts() {
			if strings.Contains(s, want) {
				return
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %q; texts=%v err=%v", want, tt.Texts(), ins.Err())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestHostApplyPrefersHotUpdateAndFallsBackToReload(t *testing.T) {
	dir := t.TempDir()
	prev := buildDevHMR(t, hmrDevFixtureV1)
	next := buildDevHMR(t, hmrDevFixtureV2)

	// 1) Supported HMR artifact: Apply uses Instance.HotUpdate (no Reload).
	outPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(outPath, prev.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	ins, tt := loadDevHMRInstance(t, "dev-hmr-prefer", prev.Bootstrap)
	waitDevText(t, tt, ins, "dev-hmr-v1")
	reloadGenBefore := ins.ReloadStatus().Generation
	host := &devbridge.Host{Instance: ins}
	ev := writeDevHMRUpdate(t, dir, prev, next, 1)
	res := host.Apply(context.Background(), ev)
	if res.Err != nil || !res.HotUpdated || res.Reloaded || res.Fallback {
		t.Fatalf("hot update result = %+v", res)
	}
	if res.HotUpdateResult.Generation != 1 || len(res.HotUpdateResult.UpdatedModules) != 1 {
		t.Fatalf("hot update payload result = %+v", res.HotUpdateResult)
	}
	waitDevText(t, tt, ins, "dev-hmr-v2")
	st := ins.HotUpdateStatus()
	if st.Successes != 1 || st.Generation != 1 || st.Failures != 0 {
		t.Fatalf("HotUpdateStatus = %+v", st)
	}
	if ins.ReloadStatus().Generation != reloadGenBefore || host.LastGoodGeneration() != 2 {
		t.Fatalf("HotUpdate unexpectedly reloaded: reloadGen=%d lastGood=%d", ins.ReloadStatus().Generation, host.LastGoodGeneration())
	}
	if !strings.Contains(devbridge.FormatResult(res), "hot-update generation=2") {
		t.Fatalf("FormatResult hot update = %q", devbridge.FormatResult(res))
	}

	// 2) Failure during HotUpdate falls back to Reload(Outfile).
	prev2 := buildDevHMR(t, hmrDevFixtureV1)
	next2 := buildDevHMR(t, hmrDevFixtureV2)
	ins2, tt2 := loadDevHMRInstance(t, "dev-hmr-script-fallback", prev2.Bootstrap)
	waitDevText(t, tt2, ins2, "dev-hmr-v1")
	badUpdatePath := filepath.Join(dir, "bad-update.js")
	if err := os.WriteFile(badUpdatePath, []byte(`throw new Error("devbridge hot update boom");`), 0o644); err != nil {
		t.Fatal(err)
	}
	_, badManifest, err := compiler.BuildHMRUpdate(prev2, next2, 1)
	if err != nil {
		t.Fatal(err)
	}
	nextOut := filepath.Join(dir, "next-ui.js")
	if err := os.WriteFile(nextOut, next2.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	host2 := &devbridge.Host{Instance: ins2}
	fb := host2.Apply(context.Background(), devbridge.Event{
		Schema:         2,
		Mode:           "hmr",
		Generation:     2,
		HMRGeneration:  1,
		OK:             true,
		Outfile:        nextOut,
		Entry:          next2.EntryID,
		UpdateFile:     badUpdatePath,
		UpdateManifest: json.RawMessage(badManifest),
	})
	if fb.Err != nil || fb.HotUpdated || !fb.Reloaded || !fb.Fallback || fb.HotUpdateErr == nil {
		t.Fatalf("fallback result = %+v", fb)
	}
	var he *protocol.HotUpdateError
	if !errors.As(fb.HotUpdateErr, &he) {
		t.Fatalf("HotUpdateErr = %T (%v), want *HotUpdateError", fb.HotUpdateErr, fb.HotUpdateErr)
	}
	waitDevText(t, tt2, ins2, "dev-hmr-v2")
	if ins2.ReloadStatus().Generation < 2 {
		t.Fatalf("fallback reload generation = %d", ins2.ReloadStatus().Generation)
	}
	if !strings.Contains(devbridge.FormatResult(fb), "reload fallback") {
		t.Fatalf("FormatResult fallback = %q", devbridge.FormatResult(fb))
	}

	// 3) Unsupported legacy artifact: HotUpdate capability failure falls back
	// to Reload with the event outfile.
	legacyOut := filepath.Join(dir, "legacy.js")
	if err := os.WriteFile(legacyOut, []byte(bridgeFixture), 0o644); err != nil {
		t.Fatal(err)
	}
	engL := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	insL, err := engL.Load(context.Background(), mygotsx.FromBytes([]byte(bridgeFixture)), mygotsx.MountOptions{ID: "dev-hmr-legacy"})
	if err != nil {
		t.Fatal(err)
	}
	ttL := ui.NewTester(func() { insL.Render() }, 400, 300)
	t.Cleanup(func() {
		_ = insL.Close()
		ttL.Frame()
		<-insL.Done()
		ttL.Close()
	})
	waitLegacy := func(want string) {
		deadline := time.Now().Add(3 * time.Second)
		for {
			ttL.Frame()
			found := false
			for _, s := range ttL.Texts() {
				if strings.Contains(s, want) {
					found = true
					break
				}
			}
			if found {
				return
			}
			if time.Now().After(deadline) {
				t.Fatalf("timed out waiting for %q; texts=%v", want, ttL.Texts())
			}
			time.Sleep(5 * time.Millisecond)
		}
	}
	waitLegacy("bridge-ui")
	legacyNextOut := filepath.Join(dir, "legacy-v2.js")
	legacyV2 := strings.Replace(bridgeFixture, "bridge-ui", "bridge-ui-v2", 1)
	if err := os.WriteFile(legacyNextOut, []byte(legacyV2), 0o644); err != nil {
		t.Fatal(err)
	}
	hostL := &devbridge.Host{Instance: insL}
	evL := writeDevHMRUpdate(t, dir, prev, next, 1)
	evL.Outfile = legacyNextOut
	resL := hostL.Apply(context.Background(), evL)
	if resL.Err != nil || resL.HotUpdated || !resL.Reloaded || !resL.Fallback || resL.HotUpdateErr == nil {
		t.Fatalf("legacy fallback result = %+v", resL)
	}
	if !errors.As(resL.HotUpdateErr, &he) || he.Stage != protocol.HotUpdateStageCapability {
		t.Fatalf("legacy HotUpdateErr = %+v", resL.HotUpdateErr)
	}
	waitLegacy("bridge-ui-v2")
}

func TestDevBridgeMultiInstanceIsolation(t *testing.T) {
	dir := t.TempDir()
	prev := buildDevHMR(t, hmrDevFixtureV1)
	next := buildDevHMR(t, hmrDevFixtureV2)
	outPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(outPath, prev.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	insA, ttA := loadDevHMRInstance(t, "dev-hmr-a", prev.Bootstrap)
	insB, ttB := loadDevHMRInstance(t, "dev-hmr-b", prev.Bootstrap)
	waitDevText(t, ttA, insA, "dev-hmr-v1")
	waitDevText(t, ttB, insB, "dev-hmr-v1")
	nodesA, nodesB := insA.Stats().Nodes, insB.Stats().Nodes

	hostA := &devbridge.Host{Instance: insA}
	hostB := &devbridge.Host{Instance: insB}
	ev := writeDevHMRUpdate(t, dir, prev, next, 1)
	// Deliver through one shared Bus to both hosts, but apply only to host A
	// first to prove an update on one Instance does not touch the other.
	bus := devbridge.NewBus()
	unsubA := bus.OnBuild(func(e devbridge.Event) { hostA.Apply(context.Background(), e) })
	if err := bus.Publish(ev); err != nil {
		t.Fatal(err)
	}
	unsubA()
	waitDevText(t, ttA, insA, "dev-hmr-v2")
	ttB.Frame()
	if !strings.Contains(strings.Join(ttB.Texts(), "|"), "dev-hmr-v1") {
		t.Fatalf("instance B changed unexpectedly: %v", ttB.Texts())
	}
	if insA.HotUpdateStatus().Successes != 1 || insB.HotUpdateStatus().Attempts != 0 {
		t.Fatalf("status isolation failed: A=%+v B=%+v", insA.HotUpdateStatus(), insB.HotUpdateStatus())
	}
	if insA.Stats().Nodes != nodesA || insB.Stats().Nodes != nodesB {
		t.Fatalf("node isolation failed: A=%d/%d B=%d/%d", insA.Stats().Nodes, nodesA, insB.Stats().Nodes, nodesB)
	}
	// A failed build event on A must not affect B; then apply the HMR update to
	// B independently.
	hostA.Apply(context.Background(), devbridge.Event{Schema: 2, Generation: 2, OK: false, Error: "build boom"})
	ttB.Frame()
	if !strings.Contains(strings.Join(ttB.Texts(), "|"), "dev-hmr-v1") {
		t.Fatalf("failed event on A affected B: %v", ttB.Texts())
	}
	unsubB := bus.OnBuild(func(e devbridge.Event) { hostB.Apply(context.Background(), e) })
	hostB.Apply(context.Background(), ev)
	unsubB()
	waitDevText(t, ttB, insB, "dev-hmr-v2")
	if insB.HotUpdateStatus().Successes != 1 || insB.ReloadStatus().Generation != 1 {
		t.Fatalf("instance B hot update status = %+v reload=%+v", insB.HotUpdateStatus(), insB.ReloadStatus())
	}
}

func TestFileWatcherReconnectAfterManifestDrop(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "manifest.json")
	var mu sync.Mutex
	var events []devbridge.Event
	snapshot := func() []devbridge.Event {
		mu.Lock()
		defer mu.Unlock()
		return append([]devbridge.Event(nil), events...)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	go func() {
		done <- (&devbridge.FileWatcher{
			Path:     path,
			Interval: 10 * time.Millisecond,
			OnEvent: func(ev devbridge.Event) {
				mu.Lock()
				events = append(events, ev)
				mu.Unlock()
			},
		}).Run(ctx)
	}()
	waitFor := func(what string, cond func() bool) {
		t.Helper()
		deadline := time.Now().Add(3 * time.Second)
		for !cond() {
			if time.Now().After(deadline) {
				t.Fatalf("timed out waiting for %s (events=%+v)", what, snapshot())
			}
			time.Sleep(5 * time.Millisecond)
		}
	}
	ev1 := []byte(`{"schema":1,"generation":1,"ok":true,"outfile":"a.js"}`)
	if err := os.WriteFile(path, ev1, 0o644); err != nil {
		t.Fatal(err)
	}
	waitFor("first event", func() bool { ev := snapshot(); return len(ev) == 1 && ev[0].Generation == 1 })
	// Drop the manifest (dev server restart / connection drop).
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	time.Sleep(40 * time.Millisecond)
	// Reconnect with the same manifest bytes: the watcher re-emits after the
	// drop instead of treating it as an unchanged file.
	if err := os.WriteFile(path, ev1, 0o644); err != nil {
		t.Fatal(err)
	}
	waitFor("reconnect re-emit", func() bool { return len(snapshot()) >= 2 })
	if ev := snapshot()[1]; ev.Generation != 1 {
		t.Fatalf("reconnect event = %+v", ev)
	}
	// A newer event after reconnect is emitted; partially written JSON is
	// skipped without losing watching.
	if err := os.WriteFile(path, []byte(`{"schema":2,"generation":3,"ok":`), 0o644); err != nil {
		t.Fatal(err)
	}
	time.Sleep(40 * time.Millisecond)
	if ev := snapshot(); len(ev) != 2 {
		t.Fatalf("partial manifest emitted: %+v", ev)
	}
	ev3 := devbridge.Event{
		Schema:         2,
		Mode:           "hmr",
		Generation:     3,
		HMRGeneration:  2,
		OK:             true,
		Outfile:        "a.js",
		Entry:          "src/ui.tsx",
		UpdateFile:     "a.js.update.2.js",
		UpdateManifest: json.RawMessage(`{"hmrSchema":1,"generation":2,"entry":"src/ui.tsx"}`),
	}
	if err := devbridge.WriteManifest(path, ev3); err != nil {
		t.Fatal(err)
	}
	waitFor("post-reconnect event", func() bool {
		ev := snapshot()
		return len(ev) == 3 && ev[2].Schema == 2 && ev[2].HMRGeneration == 2
	})
	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("watcher Run: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("watcher did not stop on context cancel")
	}
}
