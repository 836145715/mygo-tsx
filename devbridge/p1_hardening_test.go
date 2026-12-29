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
	"mygotsx/compiler"
	"mygotsx/devbridge"
	"mygotsx/protocol"
)

func writeReloadFixture(t *testing.T, dir, label string) string {
	t.Helper()
	path := filepath.Join(dir, label+".js")
	content := strings.Replace(bridgeFixture, "bridge-ui", label, 1)
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
	return path
}

func loadDevInstanceFromFile(t *testing.T, id, path string) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return loadDevHMRInstance(t, id, data)
}

func TestHostApplySerializesStaleEventsAndFormatResult(t *testing.T) {
	dir := t.TempDir()
	v1 := writeReloadFixture(t, dir, "order-v1")
	v2 := writeReloadFixture(t, dir, "order-v2")
	v3 := writeReloadFixture(t, dir, "order-v3")
	v4 := writeReloadFixture(t, dir, "order-v4")
	v5 := writeReloadFixture(t, dir, "order-v5")
	ins, tt := loadDevInstanceFromFile(t, "host-order", v1)
	waitDevText(t, tt, ins, "order-v1")

	host := &devbridge.Host{Instance: ins}
	ev := func(gen uint64, path string) devbridge.Event {
		return devbridge.Event{Schema: 1, Generation: gen, OK: true, Outfile: path}
	}
	res1 := host.Apply(context.Background(), ev(1, v2))
	if res1.Err != nil || !res1.Reloaded {
		t.Fatalf("gen1 apply = %+v", res1)
	}
	waitDevText(t, tt, ins, "order-v2")
	res3 := host.Apply(context.Background(), ev(3, v3))
	if res3.Err != nil || !res3.Reloaded {
		t.Fatalf("gen3 apply = %+v", res3)
	}
	waitDevText(t, tt, ins, "order-v3")
	reloadGen := ins.ReloadStatus().Generation
	if host.LastGoodGeneration() != 3 {
		t.Fatalf("LastGoodGeneration = %d, want 3", host.LastGoodGeneration())
	}

	// Older event must be skipped without loading/reloading v2 over v3.
	stale := host.Apply(context.Background(), ev(2, v2))
	if !errors.Is(stale.Err, devbridge.ErrStaleEvent) || stale.Reloaded || stale.HotUpdated {
		t.Fatalf("stale apply = %+v", stale)
	}
	if formatted := devbridge.FormatResult(stale); strings.Contains(formatted, "ok=true") || !strings.Contains(formatted, "ok=false") {
		t.Fatalf("FormatResult(stale) = %q", formatted)
	}
	waitDevText(t, tt, ins, "order-v3")
	if ins.ReloadStatus().Generation != reloadGen || host.LastGoodGeneration() != 3 {
		t.Fatalf("stale event regressed state: reloadGen=%d lastGood=%d", ins.ReloadStatus().Generation, host.LastGoodGeneration())
	}
	// Duplicate of the current generation is also stale.
	dup := host.Apply(context.Background(), ev(3, v3))
	if !errors.Is(dup.Err, devbridge.ErrStaleEvent) || ins.ReloadStatus().Generation != reloadGen {
		t.Fatalf("duplicate apply = %+v reloadGen=%d", dup, ins.ReloadStatus().Generation)
	}

	// Concurrent out-of-order events still converge on the newest UI and
	// monotonic LastGoodGeneration.
	results := make(chan devbridge.Result, 2)
	var wg sync.WaitGroup
	wg.Add(2)
	go func() {
		defer wg.Done()
		results <- host.Apply(context.Background(), ev(4, v4))
	}()
	go func() {
		defer wg.Done()
		results <- host.Apply(context.Background(), ev(5, v5))
	}()
	wg.Wait()
	close(results)
	gen5Success := false
	for res := range results {
		if res.Generation == 5 {
			if res.Err != nil {
				t.Fatalf("gen5 concurrent apply failed: %+v", res)
			}
			gen5Success = true
		} else if res.Generation == 4 && res.Err != nil && !errors.Is(res.Err, devbridge.ErrStaleEvent) {
			t.Fatalf("gen4 concurrent apply unexpected error: %+v", res)
		}
	}
	if !gen5Success {
		t.Fatal("gen5 concurrent apply missing")
	}
	waitDevText(t, tt, ins, "order-v5")
	if host.LastGoodGeneration() != 5 {
		t.Fatalf("LastGoodGeneration after concurrent apply = %d, want 5", host.LastGoodGeneration())
	}

	// A stale HMR event must not run its HotUpdate or fallback Reload.
	badScript := filepath.Join(dir, "stale-update.js")
	if err := os.WriteFile(badScript, []byte(`throw new Error("must not run stale update");`), 0o644); err != nil {
		t.Fatal(err)
	}
	staleHMR := host.Apply(context.Background(), devbridge.Event{
		Schema:         1,
		Mode:           "hmr",
		Generation:     2,
		HMRGeneration:  1,
		OK:             true,
		Outfile:        v1,
		Entry:          "src/ui.tsx",
		UpdateFile:     badScript,
		UpdateManifest: json.RawMessage(`{"hmrSchema":1,"generation":1,"entry":"src/ui.tsx"}`),
	})
	if !errors.Is(staleHMR.Err, devbridge.ErrStaleEvent) || staleHMR.Reloaded || staleHMR.Fallback {
		t.Fatalf("stale HMR apply = %+v", staleHMR)
	}
	waitDevText(t, tt, ins, "order-v5")
	if host.LastGoodGeneration() != 5 {
		t.Fatalf("stale HMR regressed LastGood = %d", host.LastGoodGeneration())
	}

	// FormatResult must never print ok=true when Err is non-nil.
	boom := errors.New("boom")
	errorResults := []devbridge.Result{
		{Event: devbridge.Event{OK: true, Generation: 4}, Reloaded: true, Err: boom},
		{Event: devbridge.Event{OK: true, Generation: 4}, Reloaded: true, Fallback: true, HotUpdateErr: errors.New("hu"), Err: boom},
		{Event: devbridge.Event{OK: true, Generation: 4}, HotUpdated: true, Err: boom},
	}
	for i, res := range errorResults {
		formatted := devbridge.FormatResult(res)
		if strings.Contains(formatted, "ok=true") || !strings.Contains(formatted, "ok=false") {
			t.Fatalf("FormatResult error[%d] = %q, must contain ok=false only", i, formatted)
		}
	}
	successResults := []devbridge.Result{
		{Event: devbridge.Event{OK: true, Generation: 1}, Reloaded: true},
		{Event: devbridge.Event{OK: true, Generation: 2}, HotUpdated: true},
		{Event: devbridge.Event{OK: true, Generation: 3}, Reloaded: true, Fallback: true, HotUpdateErr: boom},
	}
	for i, res := range successResults {
		formatted := devbridge.FormatResult(res)
		if !strings.Contains(formatted, "ok=true") || strings.Contains(formatted, "ok=false") {
			t.Fatalf("FormatResult success[%d] = %q, must contain ok=true only", i, formatted)
		}
	}
}

func TestHostApplyStaleManifestReconnect(t *testing.T) {
	dir := t.TempDir()
	v1 := writeReloadFixture(t, dir, "reconnect-v1")
	v2 := writeReloadFixture(t, dir, "reconnect-v2")
	ins, tt := loadDevInstanceFromFile(t, "host-reconnect", v1)
	waitDevText(t, tt, ins, "reconnect-v1")
	host := &devbridge.Host{Instance: ins}

	manifest := filepath.Join(dir, "manifest.json")
	events := make(chan devbridge.Event, 16)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	go func() {
		done <- (&devbridge.FileWatcher{
			Path:     manifest,
			Interval: 10 * time.Millisecond,
			OnEvent:  func(ev devbridge.Event) { events <- ev },
		}).Run(ctx)
	}()
	nextEvent := func(what string, pred func(devbridge.Event) bool) devbridge.Event {
		t.Helper()
		deadline := time.After(3 * time.Second)
		for {
			select {
			case ev := <-events:
				if pred(ev) {
					return ev
				}
			case <-deadline:
				t.Fatalf("timed out waiting for %s", what)
			}
		}
	}
	ev2 := devbridge.Event{Schema: 1, Generation: 2, OK: true, Outfile: v2}
	if err := devbridge.WriteManifest(manifest, ev2); err != nil {
		t.Fatal(err)
	}
	applied := nextEvent("gen2 manifest", func(ev devbridge.Event) bool { return ev.Generation == 2 })
	if res := host.Apply(context.Background(), applied); res.Err != nil || !res.Reloaded {
		t.Fatalf("gen2 manifest apply = %+v", res)
	}
	waitDevText(t, tt, ins, "reconnect-v2")
	reloadGen := ins.ReloadStatus().Generation
	if host.LastGoodGeneration() != 2 {
		t.Fatalf("LastGoodGeneration = %d, want 2", host.LastGoodGeneration())
	}

	// Manifest disappears and reappears (dev-server reconnect) with the same
	// bytes: FileWatcher re-emits it, but Host must treat the duplicate as
	// stale instead of reloading/regressing.
	if err := os.Remove(manifest); err != nil {
		t.Fatal(err)
	}
	time.Sleep(30 * time.Millisecond)
	if err := devbridge.WriteManifest(manifest, ev2); err != nil {
		t.Fatal(err)
	}
	replayed := nextEvent("reconnected manifest", func(ev devbridge.Event) bool { return ev.Generation == 2 })
	res := host.Apply(context.Background(), replayed)
	if !errors.Is(res.Err, devbridge.ErrStaleEvent) || res.Reloaded {
		t.Fatalf("reconnect replay apply = %+v", res)
	}
	waitDevText(t, tt, ins, "reconnect-v2")
	if ins.ReloadStatus().Generation != reloadGen || host.LastGoodGeneration() != 2 {
		t.Fatalf("reconnect replay regressed state: reloadGen=%d lastGood=%d", ins.ReloadStatus().Generation, host.LastGoodGeneration())
	}

	// Reconnect with an older generation also cannot overwrite newer UI.
	ev1 := devbridge.Event{Schema: 1, Generation: 1, OK: true, Outfile: v1}
	if err := devbridge.WriteManifest(manifest, ev1); err != nil {
		t.Fatal(err)
	}
	older := nextEvent("older manifest", func(ev devbridge.Event) bool { return ev.Generation == 1 })
	if res := host.Apply(context.Background(), older); !errors.Is(res.Err, devbridge.ErrStaleEvent) || res.Reloaded {
		t.Fatalf("older reconnect apply = %+v", res)
	}
	waitDevText(t, tt, ins, "reconnect-v2")
	if ins.ReloadStatus().Generation != reloadGen || host.LastGoodGeneration() != 2 {
		t.Fatalf("older reconnect regressed state: reloadGen=%d lastGood=%d", ins.ReloadStatus().Generation, host.LastGoodGeneration())
	}
	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("watcher Run: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("watcher did not stop")
	}
}

func TestHostApplyBaselineMismatchFallsBackToReload(t *testing.T) {
	dir := t.TempDir()
	prev := buildDevHMR(t, hmrDevFixtureV1)
	next := buildDevHMR(t, hmrDevFixtureV2)

	// Mismatched prevHashes baseline: the delta is built from another v1 source
	// with the same baseGeneration 0 but different module hashes. HotUpdate
	// must fail and Host.Apply must fall back to Reload(next outfile).
	wrongPrev := buildDevHMR(t, strings.Replace(hmrDevFixtureV1, "dev-hmr-v1", "dev-hmr-other", 1))
	script, manifest, err := compiler.BuildHMRUpdate(wrongPrev, next, 1)
	if err != nil {
		t.Fatal(err)
	}
	updatePath := filepath.Join(dir, "ui.js.update.1.js")
	if err := os.WriteFile(updatePath, script, 0o644); err != nil {
		t.Fatal(err)
	}
	outPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(outPath, next.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	ins, tt := loadDevHMRInstance(t, "host-baseline-mismatch", prev.Bootstrap)
	waitDevText(t, tt, ins, "dev-hmr-v1")
	host := &devbridge.Host{Instance: ins}
	res := host.Apply(context.Background(), devbridge.Event{
		Schema:         1,
		Mode:           "hmr",
		Generation:     2,
		HMRGeneration:  1,
		OK:             true,
		Outfile:        outPath,
		Entry:          next.EntryID,
		UpdateFile:     updatePath,
		UpdateManifest: json.RawMessage(manifest),
	})
	if res.Err != nil || res.HotUpdated || !res.Reloaded || !res.Fallback || res.HotUpdateErr == nil {
		t.Fatalf("mismatched baseline fallback result = %+v", res)
	}
	if !strings.Contains(res.HotUpdateErr.Error(), "prevHashes baseline mismatch") {
		t.Fatalf("mismatched baseline error = %v", res.HotUpdateErr)
	}
	waitDevText(t, tt, ins, "dev-hmr-v2")
	if host.LastGoodGeneration() != 2 {
		t.Fatalf("LastGoodGeneration after fallback = %d, want 2", host.LastGoodGeneration())
	}

	// Missing manifest baseline: strip baseGeneration/prevHashes from a valid
	// update manifest; Go rejects it before script execution and Host falls
	// back to Reload as well.
	script2, manifest2, err := compiler.BuildHMRUpdate(prev, next, 1)
	if err != nil {
		t.Fatal(err)
	}
	var man map[string]any
	if err := json.Unmarshal(manifest2, &man); err != nil {
		t.Fatal(err)
	}
	delete(man, "baseGeneration")
	delete(man, "prevHashes")
	stripped, _ := json.Marshal(man)
	updatePath2 := filepath.Join(dir, "ui.js.update.1.missing.js")
	if err := os.WriteFile(updatePath2, script2, 0o644); err != nil {
		t.Fatal(err)
	}
	outPath2 := filepath.Join(dir, "ui2.js")
	if err := os.WriteFile(outPath2, next.Bootstrap, 0o644); err != nil {
		t.Fatal(err)
	}
	ins2, tt2 := loadDevHMRInstance(t, "host-baseline-missing", prev.Bootstrap)
	waitDevText(t, tt2, ins2, "dev-hmr-v1")
	host2 := &devbridge.Host{Instance: ins2}
	res2 := host2.Apply(context.Background(), devbridge.Event{
		Schema:         1,
		Mode:           "hmr",
		Generation:     2,
		HMRGeneration:  1,
		OK:             true,
		Outfile:        outPath2,
		Entry:          next.EntryID,
		UpdateFile:     updatePath2,
		UpdateManifest: json.RawMessage(stripped),
	})
	if res2.Err != nil || res2.HotUpdated || !res2.Reloaded || !res2.Fallback || res2.HotUpdateErr == nil {
		t.Fatalf("missing baseline fallback result = %+v", res2)
	}
	if protocol.HotUpdateStageOf(res2.HotUpdateErr) != protocol.HotUpdateStageSource {
		t.Fatalf("missing baseline stage = %q (err=%v)", protocol.HotUpdateStageOf(res2.HotUpdateErr), res2.HotUpdateErr)
	}
	waitDevText(t, tt2, ins2, "dev-hmr-v2")
	if !strings.Contains(devbridge.FormatResult(res2), "ok=true") || strings.Contains(devbridge.FormatResult(res2), "ok=false") {
		t.Fatalf("fallback success FormatResult = %q", devbridge.FormatResult(res2))
	}
}
