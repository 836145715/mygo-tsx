package moejsphase0

import (
	"fmt"
	"runtime"
	"testing"
	"time"

	"github.com/MoeForge/moejs"
)

const benchSource = `
export function add(a, b) { return a + b; }
export function make(n) { let s = 0; for (let i = 0; i < n; i++) s += i; return s; }
`

func benchLinked(b testing.TB) *moejs.Module {
	b.Helper()
	entry, err := moejs.Compile("bench-entry.js", `
import { inc } from "__mygo_bridge";
export function run(n) { return inc(n); }
`)
	if err != nil {
		b.Fatal(err)
	}
	bridge, err := moejs.Compile("__mygo_bridge.js", `export function inc(n) { return n + 1; }`)
	if err != nil {
		b.Fatal(err)
	}
	linked, err := moejs.Link(entry, func(_ moejs.Referrer, spec string) (*moejs.Module, error) {
		if spec == "__mygo_bridge" {
			return bridge, nil
		}
		return nil, fmt.Errorf("unknown %s", spec)
	})
	if err != nil {
		b.Fatal(err)
	}
	return linked
}

func BenchmarkCompile(b *testing.B) {
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		if _, err := moejs.Compile("bench.js", benchSource); err != nil {
			b.Fatal(err)
		}
	}
}

func BenchmarkLink(b *testing.B) {
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		_ = benchLinked(b)
	}
}

func BenchmarkRuntimeCreateLoad(b *testing.B) {
	linked := benchLinked(b)
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		rt := moejs.NewRuntime(moejs.Options{})
		if err := rt.Load(linked); err != nil {
			b.Fatal(err)
		}
	}
}

func BenchmarkCallSimple(b *testing.B) {
	mod, err := moejs.Compile("bench.js", benchSource)
	if err != nil {
		b.Fatal(err)
	}
	hook, err := mod.Hook("add")
	if err != nil {
		b.Fatal(err)
	}
	rt := moejs.NewRuntime(moejs.Options{})
	if err := rt.Load(mod); err != nil {
		b.Fatal(err)
	}
	a, bb := moejs.Int(20), moejs.Int(22)
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		res, err := rt.Call(hook, a, bb)
		if err != nil {
			b.Fatal(err)
		}
		if res.String() != "42" {
			b.Fatal(res.String())
		}
	}
}

// TestInitialMetrics logs first-run timing and retained heap numbers for the
// validation record. These are calibration figures, not hard thresholds.
func TestInitialMetrics(t *testing.T) {
	const rounds = 200
	start := time.Now()
	var linked *moejs.Module
	for i := 0; i < rounds; i++ {
		linked = benchLinked(t)
	}
	compileLink := time.Since(start) / rounds

	mod, err := moejs.Compile("metric.js", `
let n = 0;
export function add(a, b) { return a + b; }
export function inc() { return ++n; }
`)
	if err != nil {
		t.Fatal(err)
	}
	hook, err := mod.Hook("add")
	if err != nil {
		t.Fatal(err)
	}

	const instances = 64
	runtime.GC()
	var before runtime.MemStats
	runtime.ReadMemStats(&before)
	rts := make([]*moejs.Runtime, 0, instances)
	for i := 0; i < instances; i++ {
		rt := moejs.NewRuntime(moejs.Options{})
		if err := rt.Load(mod); err != nil {
			t.Fatal(err)
		}
		rts = append(rts, rt)
	}
	runtime.GC()
	var after runtime.MemStats
	runtime.ReadMemStats(&after)
	perRuntime := int64(after.HeapAlloc-before.HeapAlloc) / instances

	// Call latency on one loaded runtime.
	rt := rts[0]
	a, bb := moejs.Int(1), moejs.Int(2)
	const calls = 200000
	callStart := time.Now()
	for i := 0; i < calls; i++ {
		if _, err := rt.Call(hook, a, bb); err != nil {
			t.Fatal(err)
		}
	}
	callElapsed := time.Since(callStart)
	perCall := callElapsed / time.Duration(calls)

	// Retained heap of the linked instance too.
	stats := rt.Stats()
	t.Logf("compile+link (new module graph per round): %v", compileLink)
	t.Logf("runtime.NewRuntime+Load (simple module): heap delta per runtime ~%d bytes (%d instances, after GC)", perRuntime, instances)
	t.Logf("Runtime.Call add(1,2): %v total, %v/call (%d calls)", callElapsed, perCall, calls)
	t.Logf("Runtime.Stats after calls: %+v", stats)
	_ = linked
}
