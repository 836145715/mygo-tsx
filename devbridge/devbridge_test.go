package devbridge_test

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

const bridgeFixture = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
import { createNode, insertChild, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Column", {});
  const t = createNode("Text", { text: "bridge-ui" });
  insertChild(root, t, 0);
  batchCommit();
  return root;
}
export function __mygo_dispatch() {}
`

func TestEventEncodeDecodeAndValidation(t *testing.T) {
	now := time.Now().Round(time.Millisecond).UTC()
	ev := devbridge.Event{Schema: 1, Generation: 2, OK: true, Outfile: "dist/ui.js", Entry: "src/ui.tsx", ModuleID: "demo", BuiltAt: now}
	data, err := devbridge.Encode(ev)
	if err != nil {
		t.Fatal(err)
	}
	got, err := devbridge.Decode(data)
	if err != nil {
		t.Fatal(err)
	}
	if got.Schema != devbridge.SchemaVersion || got.Generation != 2 || !got.OK || got.Outfile != "dist/ui.js" || got.Entry != "src/ui.tsx" || got.ModuleID != "demo" || !got.BuiltAt.Equal(now) {
		t.Fatalf("roundtrip = %+v", got)
	}
	// Encode fills a zero Schema with SchemaVersion; a manifest without schema
	// is rejected by Decode (single schema only).
	data, err = devbridge.Encode(devbridge.Event{Generation: 1, OK: true, Outfile: "a.js", Mode: "reload"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), `"schema": 1`) {
		t.Fatalf("encoded manifest missing schema 1: %s", data)
	}
	if _, err := devbridge.Decode([]byte(`{"generation":3,"ok":false,"error":"bad syntax"}`)); err == nil || !strings.Contains(err.Error(), "unsupported schema") {
		t.Fatalf("missing schema error = %v", err)
	}
	// Only schema 1 exists; any other schema is rejected.
	for _, badSchema := range []int{2, 3} {
		raw := []byte(`{"schema":` + string(rune('0'+badSchema)) + `,"generation":1,"ok":true,"outfile":"a.js"}`)
		_, err = devbridge.Decode(raw)
		if err == nil || !strings.Contains(err.Error(), "unsupported schema") {
			t.Fatalf("schema %d error = %v", badSchema, err)
		}
	}
	// HMR update event roundtrips update payload/manifest/source maps.
	hmrEv := devbridge.Event{
		Schema:        1,
		Mode:          "hmr",
		Generation:    2,
		HMRGeneration: 1,
		OK:            true,
		Outfile:       "dist/ui.js",
		Entry:         "src/ui.tsx",
		UpdateFile:    "dist/ui.js.update.1.js",
		UpdateManifest: json.RawMessage(
			`{"hmrSchema":1,"generation":1,"entry":"src/ui.tsx","activeModuleIds":["src/ui.tsx"]}`,
		),
		SourceMaps: []devbridge.SourceMapRef{{Module: "src/ui.tsx", Source: "src/ui.tsx", MapFile: "dist/ui.js.map"}},
	}
	data, err = json.Marshal(hmrEv)
	if err != nil {
		t.Fatal(err)
	}
	gotHMR, err := devbridge.Decode(data)
	if err != nil {
		t.Fatalf("decode HMR update event: %v", err)
	}
	if gotHMR.Schema != 1 || gotHMR.Mode != "hmr" || gotHMR.HMRGeneration != 1 ||
		gotHMR.UpdateFile == "" || len(gotHMR.UpdateManifest) == 0 || len(gotHMR.SourceMaps) != 1 {
		t.Fatalf("HMR update roundtrip = %+v", gotHMR)
	}
	// Initial HMR bootstrap and failed HMR events carry no update payload.
	if err := (devbridge.Event{Schema: 1, Mode: "hmr", Generation: 1, OK: true, Outfile: "dist/ui.js", Entry: "src/ui.tsx"}).Validate(); err != nil {
		t.Fatalf("HMR bootstrap event: %v", err)
	}
	if err := (devbridge.Event{Schema: 1, Mode: "hmr", Generation: 1, OK: false, Entry: "src/ui.tsx", Error: "compile boom"}).Validate(); err != nil {
		t.Fatalf("failed HMR event: %v", err)
	}
	// updateFile/updateManifest must be paired and internally consistent.
	bad := hmrEv
	bad.UpdateManifest = nil
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "together") {
		t.Fatalf("missing manifest error = %v", err)
	}
	bad = hmrEv
	bad.UpdateManifest = json.RawMessage(`{bad`)
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "valid JSON") {
		t.Fatalf("bad manifest error = %v", err)
	}
	bad = hmrEv
	bad.UpdateManifest = json.RawMessage(`{"hmrSchema":2,"generation":1,"entry":"src/ui.tsx"}`)
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "hmrSchema") {
		t.Fatalf("hmrSchema mismatch error = %v", err)
	}
	bad = hmrEv
	bad.UpdateManifest = json.RawMessage(`{"hmrSchema":1,"generation":9,"entry":"src/ui.tsx"}`)
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "generation") {
		t.Fatalf("generation mismatch error = %v", err)
	}
	bad = hmrEv
	bad.UpdateManifest = json.RawMessage(`{"hmrSchema":1,"generation":1,"entry":"src/other.tsx"}`)
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "entry") {
		t.Fatalf("entry mismatch error = %v", err)
	}
	bad = hmrEv
	bad.HMRGeneration = 0
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "hmrGeneration") {
		t.Fatalf("missing hmrGeneration error = %v", err)
	}
	bad = hmrEv
	bad.OK = false
	bad.Error = "boom"
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "failed event") {
		t.Fatalf("failed update event error = %v", err)
	}
	bad = hmrEv
	bad.Mode = "reload"
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "mode") {
		t.Fatalf("HMR fields in reload mode error = %v", err)
	}
	bad = hmrEv
	bad.SourceMaps = []devbridge.SourceMapRef{{Source: "src/ui.tsx"}}
	if err := bad.Validate(); err == nil || !strings.Contains(err.Error(), "module") {
		t.Fatalf("source map ref error = %v", err)
	}
	// Missing required fields rejected.
	if err := (devbridge.Event{Schema: 1, Generation: 1, OK: true}).Validate(); err == nil {
		t.Fatal("ok event without outfile accepted")
	}
	if err := (devbridge.Event{Schema: 1, Generation: 1, OK: false}).Validate(); err == nil {
		t.Fatal("failed event without error accepted")
	}
}

func TestBusCallbacksChannelsAndCoalescing(t *testing.T) {
	bus := devbridge.NewBus()
	var seen []devbridge.Event
	unsubCallback := bus.OnBuild(func(ev devbridge.Event) { seen = append(seen, ev) })
	ch, unsubCh := bus.Subscribe(1)
	ev1 := devbridge.Event{Schema: 1, Generation: 1, OK: true, Outfile: "a.js"}
	ev2 := devbridge.Event{Schema: 1, Generation: 2, OK: false, Error: "compile boom"}
	if err := bus.Publish(ev1); err != nil {
		t.Fatal(err)
	}
	if err := bus.Publish(ev2); err != nil {
		t.Fatal(err)
	}
	if len(seen) != 2 || seen[0].Generation != 1 || seen[1].Generation != 2 {
		t.Fatalf("callback events = %+v", seen)
	}
	// Slow channel with buffer 1 keeps the newest event.
	select {
	case got := <-ch:
		if got.Generation != 2 || got.OK {
			t.Fatalf("coalesced channel event = %+v", got)
		}
	case <-time.After(time.Second):
		t.Fatal("channel event missing")
	}
	unsubCallback()
	unsubCh()
	if err := bus.Publish(ev1); err != nil {
		t.Fatal(err)
	}
	if len(seen) != 2 {
		t.Fatalf("callback fired after unsubscribe: %+v", seen)
	}
	bus.Close()
	if err := bus.Publish(ev1); err == nil {
		t.Fatal("Publish on closed bus succeeded")
	}
}

func TestHostApplyOkAndFailureEvents(t *testing.T) {
	dir := t.TempDir()
	out := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(out, []byte(bridgeFixture), 0o644); err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	ins, err := eng.Load(context.Background(), mygotsx.FromBytes([]byte(bridgeFixture)), mygotsx.MountOptions{ID: "bridge-unit"})
	if err != nil {
		t.Fatal(err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer func() {
		_ = ins.Close()
		tt.Frame()
		<-ins.Done()
		tt.Close()
	}()
	deadline := time.Now().Add(2 * time.Second)
	for {
		tt.Frame()
		if tt.HasExactText("bridge-ui") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("mount missing: %q", tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}

	var results []devbridge.Result
	host := &devbridge.Host{
		Instance: ins,
		OnResult: func(res devbridge.Result) { results = append(results, res) },
	}
	okRes := host.Apply(context.Background(), devbridge.Event{Schema: 1, Generation: 1, OK: true, Outfile: out})
	if okRes.Err != nil || !okRes.Reloaded || okRes.Attempt != 1 {
		t.Fatalf("ok result = %+v", okRes)
	}
	if st := ins.ReloadStatus(); st.Generation != 2 || st.Attempts != 1 {
		t.Fatalf("reload status = %+v", st)
	}
	failRes := host.Apply(context.Background(), devbridge.Event{Schema: 1, Generation: 1, OK: false, Entry: "src/ui.tsx", Error: "custom syntax error"})
	if failRes.Reloaded || failRes.Err == nil || failRes.Attempt != 2 {
		t.Fatalf("fail result = %+v", failRes)
	}
	var ce *protocol.CompileError
	if !errors.As(failRes.Err, &ce) {
		t.Fatalf("failed build error = %T, want *CompileError", failRes.Err)
	}
	if protocol.CodeOf(failRes.Err) != protocol.CodeCompile || !strings.Contains(failRes.Err.Error(), "custom syntax error") {
		t.Fatalf("failed build error = %v code=%q", failRes.Err, protocol.CodeOf(failRes.Err))
	}
	if st := ins.ReloadStatus(); st.Attempts != 1 || st.Failures != 0 || st.Generation != 2 {
		t.Fatalf("failed build event touched Instance.Reload: %+v", st)
	}
	if host.Attempts() != 2 || host.LastGoodGeneration() != 1 || host.LastFailedGeneration() != 1 {
		t.Fatalf("host counters: attempts=%d good=%d failed=%d", host.Attempts(), host.LastGoodGeneration(), host.LastFailedGeneration())
	}
	if len(results) != 2 {
		t.Fatalf("OnResult calls = %d", len(results))
	}
	if !strings.Contains(devbridge.FormatResult(okRes), "reload generation=1") ||
		!strings.Contains(devbridge.FormatResult(failRes), "ok=false") {
		t.Fatalf("FormatResult: ok=%q fail=%q", devbridge.FormatResult(okRes), devbridge.FormatResult(failRes))
	}
}

func TestFileWatcherEmitsOnlyValidChanges(t *testing.T) {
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
	if err := os.WriteFile(path, []byte(`{"schema":1,"generation":1,"ok":true,"outfile":"a.js"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	waitFor := func(what string, cond func() bool) {
		t.Helper()
		deadline := time.Now().Add(2 * time.Second)
		for !cond() {
			if time.Now().After(deadline) {
				t.Fatalf("timed out waiting for %s (events=%+v)", what, snapshot())
			}
			time.Sleep(5 * time.Millisecond)
		}
	}
	waitFor("first event", func() bool { ev := snapshot(); return len(ev) == 1 && ev[0].Generation == 1 })
	// Malformed JSON must not emit or overwrite the last valid state.
	_ = os.WriteFile(path, []byte(`{"generation":`), 0o644)
	time.Sleep(40 * time.Millisecond)
	if ev := snapshot(); len(ev) != 1 {
		t.Fatalf("malformed manifest emitted: %+v", ev)
	}
	_ = devbridge.WriteManifest(path, devbridge.Event{Schema: 1, Generation: 2, OK: false, Error: "syntax"})
	waitFor("failed event", func() bool {
		ev := snapshot()
		return len(ev) == 2 && ev[1].Generation == 2 && !ev[1].OK && ev[1].Error == "syntax"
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
