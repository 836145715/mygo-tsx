package mygotsx

import (
	"context"
	"runtime"
	"sort"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

const metricsFixture = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
import { registerStyles, createNode, setProp, insertChild, batchCommit } from "__mygo_bridge";
let count = 0;
let textId = 0;
export function __mygo_mount() {
  registerStyles({ 1: { p: 12, gap: 8, bg: "background" }, 2: { fg: "text", fontSize: 16 } });
  const root = createNode("Column", { style: 1 });
  textId = createNode("Text", { text: "count: 0", style: 2 });
  insertChild(root, textId, 0);
  batchCommit();
  return root;
}
export function bump() {
  count++;
  setProp(textId, "text", "count: " + (count % 10));
  batchCommit();
}
`

func avgDur(ds []time.Duration) time.Duration {
	if len(ds) == 0 {
		return 0
	}
	var sum time.Duration
	for _, d := range ds {
		sum += d
	}
	return sum / time.Duration(len(ds))
}

func percentile(ds []time.Duration, p float64) time.Duration {
	if len(ds) == 0 {
		return 0
	}
	idx := int(float64(len(ds)-1) * p)
	return ds[idx]
}

// TestPhase1Metrics logs baseline numbers for SRS 6.1: cold/cached load time,
// JS->bridge commit->UI frame latency and per-instance Go heap footprint.
// Thresholds are not asserted here; values are recorded in docs/notes.
func TestPhase1Metrics(t *testing.T) {
	src := FromBytes([]byte(metricsFixture))

	// Cold load (new Engine, fresh compiler cache).
	coldEngine := NewEngine(EngineOptions{})
	start := time.Now()
	coldIns, err := coldEngine.Load(context.Background(), src, MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	coldLoad := time.Since(start)

	// Cached load (same Engine/compiler; module already compiled+linked).
	start = time.Now()
	ins, err := coldEngine.Load(context.Background(), src, MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	cachedLoad := time.Since(start)
	_ = coldIns.Close()

	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	deadline := time.Now().Add(3 * time.Second)
	for !tt.HasExactText("count: 0") && time.Now().Before(deadline) {
		tt.Frame()
		time.Sleep(2 * time.Millisecond)
	}
	if !tt.HasExactText("count: 0") {
		t.Fatalf("initial render missing: %q", tt.Texts())
	}

	// Warm up then measure many bump -> commit -> UI frame cycles.
	for i := 0; i < 20; i++ {
		if _, err := ins.session.Script().Call(context.Background(), "bump"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
	}
	var callDurations []time.Duration
	var frameDurations []time.Duration
	const rounds = 2000
	const chunk = 20
	loopStart := time.Now()
	for i := 0; i < rounds; i += chunk {
		start = time.Now()
		for j := 0; j < chunk; j++ {
			if _, err := ins.session.Script().Call(context.Background(), "bump"); err != nil {
				t.Fatal(err)
			}
		}
		callDurations = append(callDurations, time.Since(start)/chunk)
		start = time.Now()
		for j := 0; j < chunk; j++ {
			tt.Frame()
		}
		frameDurations = append(frameDurations, time.Since(start)/chunk)
	}
	totalLoop := time.Since(loopStart)
	sort.Slice(callDurations, func(i, j int) bool { return callDurations[i] < callDurations[j] })
	sort.Slice(frameDurations, func(i, j int) bool { return frameDurations[i] < frameDurations[j] })
	if err := ins.Close(); err != nil {
		t.Fatal(err)
	}
	tt.Frame()
	<-ins.Done()

	// Per-instance Go heap footprint of idle loaded Sessions (module compiled
	// once; batches not applied to UI for isolation from MyGo Tester).
	const n = 16
	eng := NewEngine(EngineOptions{ExecTimeout: 2 * time.Second})
	// Warm up compiled module cache with one throwaway load.
	warm, err := eng.Load(context.Background(), src, MountOptions{})
	if err != nil {
		t.Fatal(err)
	}
	_ = warm.Close()
	runtime.GC()
	var before runtime.MemStats
	runtime.ReadMemStats(&before)
	instances := make([]*Instance, 0, n)
	for i := 0; i < n; i++ {
		ins, err := eng.Load(context.Background(), src, MountOptions{})
		if err != nil {
			t.Fatal(err)
		}
		instances = append(instances, ins)
	}
	runtime.GC()
	var after runtime.MemStats
	runtime.ReadMemStats(&after)
	perInstance := int64(after.HeapAlloc-before.HeapAlloc) / n
	for _, ins := range instances {
		_ = ins.Close()
	}
	instances = nil
	runtime.GC()

	t.Logf("cold Load (compile+link+mount): %v", coldLoad)
	// Average a few cached loads so sub-millisecond times are measurable.
	start = time.Now()
	const cachedRounds = 50
	for i := 0; i < cachedRounds; i++ {
		ins3, err := coldEngine.Load(context.Background(), src, MountOptions{})
		if err != nil {
			t.Fatal(err)
		}
		_ = ins3.Close()
	}
	cachedAvg := time.Since(start) / cachedRounds
	t.Logf("cached-compile Load (link cached): %v (single: %v)", cachedAvg, cachedLoad)
	t.Logf("roundtrip avg=%v over %d rounds", totalLoop/time.Duration(rounds), rounds)
	t.Logf("JS bump call avg=%v p95=%v (Script.Call incl. bridge batchCommit post, 20-op chunks)", avgDur(callDurations), percentile(callDurations, 0.95))
	t.Logf("UI frame apply+layout+paint avg=%v p95=%v (20-frame chunks)", avgDur(frameDurations), percentile(frameDurations, 0.95))
	t.Logf("idle Session Go heap delta ~%d bytes/instance (%d instances, GC after loaded)", perInstance, n)
}
