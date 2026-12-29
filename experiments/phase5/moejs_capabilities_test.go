package phase5

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/MoeForge/moejs"
)

// TestMoejsRuntimeCapabilities records the moejs v0.1.1 boundary with direct
// evidence: one loaded ESM module per runtime, classic scripts re-executable
// through CompileScript/RunScript (even with DisableDynamicCode), dynamic
// eval/Function blocked when DisableDynamicCode is set, and Promise jobs.
func TestMoejsRuntimeCapabilities(t *testing.T) {
	t.Run("only_one_loaded_module", func(t *testing.T) {
		modA, err := moejs.Compile("a.js", `export function ping() { return "a"; }`)
		if err != nil {
			t.Fatal(err)
		}
		modB, err := moejs.Compile("b.js", `export function ping() { return "b"; }`)
		if err != nil {
			t.Fatal(err)
		}
		rt := moejs.NewRuntime(moejs.Options{})
		if err := rt.Load(modA); err != nil {
			t.Fatalf("first Load: %v", err)
		}
		err = rt.Load(modB)
		if err == nil {
			t.Fatal("second Load succeeded; expected a single-loaded-module error")
		}
		if !strings.Contains(err.Error(), "already loaded module") {
			t.Fatalf("second Load error = %v", err)
		}
		t.Logf("second Module Load rejected: %v", err)
	})

	t.Run("classic_scripts_reevaluate_without_dynamic_code", func(t *testing.T) {
		rt := moejs.NewRuntime(moejs.Options{DisableDynamicCode: true})
		boot, err := moejs.Compile("boot.js", `
globalThis.__spike = { count: 0, log: [] };
export function readCount() { return globalThis.__spike.count; }
export function readLog() { return globalThis.__spike.log.join(","); }
`)
		if err != nil {
			t.Fatal(err)
		}
		if err := rt.Load(boot); err != nil {
			t.Fatalf("Load boot: %v", err)
		}
		readCount, err := boot.Hook("readCount")
		if err != nil {
			t.Fatal(err)
		}
		readLog, _ := boot.Hook("readLog")

		// CompileScript and RunScript are not dynamic code, so a host-driven
		// hot update still works when eval/new Function are disabled.
		s1, err := moejs.CompileScript("hot-1.js", `
globalThis.__spike.count += 10;
globalThis.__spike.log.push("hot-1");
`)
		if err != nil {
			t.Fatalf("CompileScript hot-1: %v", err)
		}
		if _, err := rt.RunScript(s1); err != nil {
			t.Fatalf("RunScript hot-1: %v", err)
		}
		if _, err := rt.RunScript(s1); err != nil {
			t.Fatalf("RunScript hot-1 twice: %v", err)
		}
		s2, err := moejs.CompileScript("hot-2.js", `globalThis.__spike.count += 5; globalThis.__spike.log.push("hot-2");`)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := rt.RunScript(s2); err != nil {
			t.Fatalf("RunScript hot-2: %v", err)
		}
		res, err := rt.Call(readCount)
		if err != nil {
			t.Fatal(err)
		}
		if res.String() != "25" {
			t.Fatalf("counter after scripts = %q, want 25", res.String())
		}
		res, _ = rt.Call(readLog)
		if res.String() != "hot-1,hot-1,hot-2" {
			t.Fatalf("shared global log = %q", res.String())
		}

		// Dynamic code paths are blocked by DisableDynamicCode, confirming the
		// spike's Session path (new Function) needs a controlled CompileScript
		// plus RunScript hook in production instead.
		if _, err := rt.Realm().EvalScript("blocked-eval.js", `globalThis.__spike.count = 999`); err == nil {
			t.Fatal("EvalScript succeeded with DisableDynamicCode")
		} else {
			t.Logf("EvalScript rejected: %v", err)
		}
		probe, err := moejs.CompileScript("probe.js", `
(function () {
  var evalName = "ok";
  var fnName = "ok";
  try { eval("1 + 1"); } catch (e) { evalName = e.name || "error"; }
  try { new Function("return 1"); } catch (e) { fnName = e.name || "error"; }
  return evalName + "/" + fnName;
})()
`)
		if err != nil {
			t.Fatal(err)
		}
		probeRes, err := rt.RunScript(probe)
		if err != nil {
			t.Fatalf("probe script: %v", err)
		}
		if probeRes.String() != "EvalError/EvalError" {
			t.Fatalf("dynamic code probe = %q, want EvalError/EvalError", probeRes.String())
		}
		res, _ = rt.Call(readCount)
		if res.String() != "25" {
			t.Fatalf("blocked eval changed state: %q", res.String())
		}
	})

	t.Run("compile_function_and_run_script", func(t *testing.T) {
		rt := moejs.NewRuntime(moejs.Options{DisableDynamicCode: true})
		script, err := moejs.CompileFunction("hot-fn", "a", `return a + globalThis.__base;`, moejs.FunctionOptions{})
		if err != nil {
			t.Fatalf("CompileFunction: %v", err)
		}
		if _, err := moejs.CompileScript("noop.js", `globalThis.__base = 40;`); err != nil {
			t.Fatal(err)
		}
		baseScript, _ := moejs.CompileScript("base.js", `globalThis.__base = 40;`)
		if _, err := rt.RunScript(baseScript); err != nil {
			t.Fatal(err)
		}
		res, err := rt.RunScript(script)
		if err != nil {
			t.Fatalf("RunScript(function script): %v", err)
		}
		if !res.IsObject() {
			t.Fatalf("CompileFunction+RunScript result = %v, want function object", res)
		}
		t.Logf("CompileFunction+RunScript created a function in the same runtime (isObject=%v)", res.IsObject())
	})

	t.Run("importer_can_evaluate_new_module_identities", func(t *testing.T) {
		hotA, err := moejs.Compile("hot-a.js", `export const value = "A";`)
		if err != nil {
			t.Fatal(err)
		}
		hotB, err := moejs.Compile("hot-b.js", `export const value = "B";`)
		if err != nil {
			t.Fatal(err)
		}
		current := hotA
		imp := &moejs.Importer{Resolve: func(_ moejs.Referrer, _ string) (*moejs.Module, error) {
			return current, nil
		}}
		rt := moejs.NewRuntime(moejs.Options{Importer: imp})
		boot, err := moejs.Compile("import-boot.js", `
export function load() {
  import("hot").then(function (ns) { globalThis.__hotValue = ns.value; });
}
export function value() { return globalThis.__hotValue || ""; }
`)
		if err != nil {
			t.Fatal(err)
		}
		if err := rt.Load(boot); err != nil {
			t.Fatalf("Load: %v", err)
		}
		load, _ := boot.Hook("load")
		value, _ := boot.Hook("value")
		if _, err := rt.Call(load); err != nil {
			t.Fatalf("load A: %v", err)
		}
		res, _ := rt.Call(value)
		if res.String() != "A" {
			t.Fatalf("hot value A = %q", res.String())
		}
		current = hotB
		if _, err := rt.Call(load); err != nil {
			t.Fatalf("load B: %v", err)
		}
		res, _ = rt.Call(value)
		if res.String() != "B" {
			t.Fatalf("hot value B = %q", res.String())
		}
		t.Log("Importer can evaluate distinct *moejs.Module identities via import() in the same runtime; moejs still evaluates each identity once and keeps module records for the runtime's life")
	})

	t.Run("stack_trace_has_file_line_column", func(t *testing.T) {
		mod, err := moejs.Compile("ui.js", `
export function boom() {
  function leaf() { throw new Error("kaboom"); }
  leaf();
}
`)
		if err != nil {
			t.Fatal(err)
		}
		rt := moejs.NewRuntime(moejs.Options{})
		if err := rt.Load(mod); err != nil {
			t.Fatal(err)
		}
		hook, _ := mod.Hook("boom")
		_, err = rt.Call(hook)
		if err == nil {
			t.Fatal("boom did not throw")
		}
		ex, ok := err.(*moejs.Exception)
		if !ok {
			t.Fatalf("error = %T (%v), want *moejs.Exception", err, err)
		}
		stack := rt.StackTrace(ex)
		if !strings.Contains(stack, "ui.js:3:") || !strings.Contains(stack, "at boom (ui.js:4:") {
			t.Fatalf("unexpected stack shape: %q", stack)
		}
		t.Logf("moejs stack trace carries module file/line/column for source-map remapping: %q", stack)
	})

	t.Run("promise_jobs_and_host_promise", func(t *testing.T) {
		mod, err := moejs.Compile("promise.js", `
globalThis.__order = [];
globalThis.__order.push("sync");
Promise.resolve("x").then((v) => globalThis.__order.push("then:" + v));
export function order() { return globalThis.__order.join(","); }
export function take(p) { p.then((v) => { globalThis.__hostPromise = v; }); }
export function hostPromise() { return globalThis.__hostPromise || ""; }
`)
		if err != nil {
			t.Fatal(err)
		}
		rt := moejs.NewRuntime(moejs.Options{})
		if err := rt.Load(mod); err != nil {
			t.Fatalf("Load: %v", err)
		}
		orderHook, _ := mod.Hook("order")
		res, err := rt.Call(orderHook)
		if err != nil {
			t.Fatal(err)
		}
		if res.String() != "sync,then:x" {
			t.Fatalf("promise job order = %q, want sync,then:x", res.String())
		}
		takeHook, _ := mod.Hook("take")
		hostPromiseHook, _ := mod.Hook("hostPromise")
		p, resolve, reject := rt.NewPromise()
		if _, err := rt.Call(takeHook, p); err != nil {
			t.Fatalf("take: %v", err)
		}
		if err := resolve(moejs.String("host-ok")); err != nil {
			t.Fatalf("resolve: %v", err)
		}
		_ = reject
		res, err = rt.Call(hostPromiseHook)
		if err != nil {
			t.Fatal(err)
		}
		if res.String() != "host-ok" {
			t.Fatalf("host promise result = %q, want host-ok", res.String())
		}
	})

	t.Run("script_compile_run_cost", func(t *testing.T) {
		rt := moejs.NewRuntime(moejs.Options{MemoryLimit: 8 << 20})
		pad := strings.Repeat("var pad = 1;\n", 80)
		const compileIterations = 100
		start := time.Now()
		for i := 0; i < compileIterations; i++ {
			src := fmt.Sprintf("globalThis.__hotN = %d;\n%s", i, pad)
			if _, err := moejs.CompileScript("hot-cost.js", src); err != nil {
				t.Fatalf("CompileScript: %v", err)
			}
		}
		compileElapsed := time.Since(start)
		script, err := moejs.CompileScript("hot-run.js", "globalThis.__runN = (globalThis.__runN || 0) + 1;\n"+pad)
		if err != nil {
			t.Fatal(err)
		}
		const runIterations = 10000
		start = time.Now()
		for i := 0; i < runIterations; i++ {
			if _, err := rt.RunScript(script); err != nil {
				t.Fatalf("RunScript: %v", err)
			}
		}
		runElapsed := time.Since(start)
		stats := rt.Stats()
		t.Logf("PERF compile %d ~%.1fKiB scripts: %s avg (%s total); run same compiled script %d times: %s avg (%s total); stats live=%d allocated=%d request=%d hits=%d",
			compileIterations, float64(len(pad))/1024, compileElapsed/time.Duration(compileIterations), compileElapsed,
			runIterations, runElapsed/time.Duration(runIterations), runElapsed,
			stats.LiveBytes, stats.AllocatedBytes, stats.RequestAllocatedBytes, stats.MemoryLimitHits)
	})
}
