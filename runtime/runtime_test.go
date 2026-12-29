package runtime_test

import (
	"context"
	"errors"
	stdruntime "runtime"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/runtime"
)

func goroutineCount() int { return stdruntime.NumGoroutine() }

const metaHeader = "/* __MYGO_TSX_META__ {\"protocolVersion\":1,\"minEngineVersion\":\"0.1.0\"} */\n"

func compileTestModule(t *testing.T, c *runtime.Compiler, src string, virtuals map[string][]byte) *runtime.Module {
	t.Helper()
	mod, err := c.Compile(context.Background(), "test.js", []byte(metaHeader+src), virtuals)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	return mod
}

func TestCompileAndBridgeHostInjection(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
import { createNode, reportError } from "__mygo_bridge";
export function make() { return createNode("Box", {a:1}); }
export function report() { reportError("msg", "stack"); }
export function hostVisible() { return typeof globalThis.__mygo_host; }
`, nil)

	var calls int
	var got []any
	script := runtime.NewScript(c, runtime.SessionOptions{
		ExecTimeout: time.Second,
		BridgeHost: map[string]runtime.HostFunc{
			"createNode": func(args []any) (any, error) {
				calls++
				got = append([]any(nil), args...)
				return int64(7), nil
			},
			"reportError": func(args []any) (any, error) {
				return nil, nil
			},
		},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()

	res, err := script.Call(context.Background(), "make")
	if err != nil {
		t.Fatalf("Call make: %v", err)
	}
	if res != int64(7) {
		t.Fatalf("make = %#v, want 7", res)
	}
	if calls != 1 || len(got) != 2 || got[0] != "Box" {
		t.Fatalf("host calls=%d args=%v", calls, got)
	}
	if _, err := script.Call(context.Background(), "report"); err != nil {
		t.Fatal(err)
	}
	vis, err := script.Call(context.Background(), "hostVisible")
	if err != nil {
		t.Fatal(err)
	}
	if vis != "undefined" {
		t.Fatalf("globalThis.__mygo_host after Load = %v, want undefined", vis)
	}
}

func TestVirtualHostModule(t *testing.T) {
	c := runtime.NewCompiler()
	spec := "host:test"
	src := []byte(`
const host = globalThis["__host_test"];
delete globalThis["__host_test"];
export function multiply(a, b) { return host.mul(a, b); }
export function visible() { return typeof globalThis["__host_test"]; }
`)
	entry := `
import { multiply } from "host:test";
export function calc() { return multiply(6, 7); }
export function visible() { return typeof globalThis["__host_test"]; }
`
	mod := compileTestModule(t, c, entry, map[string][]byte{spec: src})
	script := runtime.NewScript(c, runtime.SessionOptions{
		Modules: []runtime.HostModule{{
			Specifier: spec,
			Global:    "__host_test",
			Source:    src,
			Host: map[string]runtime.HostFunc{
				"mul": func(args []any) (any, error) {
					a, _ := args[0].(int64)
					b, _ := args[1].(int64)
					return a * b, nil
				},
			},
		}},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()
	res, err := script.Call(context.Background(), "calc")
	if err != nil {
		t.Fatal(err)
	}
	if res != int64(42) {
		t.Fatalf("calc = %v, want 42", res)
	}
	vis, err := script.Call(context.Background(), "visible")
	if err != nil {
		t.Fatal(err)
	}
	if vis != "undefined" {
		t.Fatalf("global visible = %v, want undefined", vis)
	}
}

func TestUnimportedHostGlobalsAreAbsent(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
const bridgeType = typeof globalThis.__mygo_host;
const unusedType = typeof globalThis.__unused_host;
const named = Object.getOwnPropertyNames(globalThis).filter(function(k) {
  return k.indexOf("__mygo") === 0 || k.indexOf("__unused") === 0 || k.indexOf("__host") === 0;
});
export function probe() { return [bridgeType, unusedType, named.length].join(","); }
`, nil)
	called := false
	script := runtime.NewScript(c, runtime.SessionOptions{
		BridgeHost: map[string]runtime.HostFunc{
			"createNode": func(args []any) (any, error) { called = true; return nil, nil },
		},
		Modules: []runtime.HostModule{{
			Specifier: "host:unused",
			Global:    "__unused_host",
			Source:    []byte(`const h = globalThis["__unused_host"]; delete globalThis["__unused_host"]; export function ping() { return h.ping(); }`),
			Host: map[string]runtime.HostFunc{
				"ping": func(args []any) (any, error) { called = true; return "pong", nil },
			},
		}},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()
	res, err := script.Call(context.Background(), "probe")
	if err != nil {
		t.Fatal(err)
	}
	if res != "undefined,undefined,0" {
		t.Fatalf("probe = %q, want undefined,undefined,0", res)
	}
	if called {
		t.Fatal("unimported host capability was invoked/installed")
	}
}

func TestImportedHostGlobalsHiddenDuringEntryEvaluation(t *testing.T) {
	c := runtime.NewCompiler()
	hostSrc := []byte(`
const host = globalThis["__host_hidden"];
delete globalThis["__host_hidden"];
export function add(a, b) { return host.add(a, b); }
`)
	entry := `
import { add } from "host:hidden";
const hostSeenAtTop = typeof globalThis["__host_hidden"];
export function probe() { return hostSeenAtTop + ":" + add(2, 3); }
`
	mod := compileTestModule(t, c, entry, map[string][]byte{"host:hidden": hostSrc})
	script := runtime.NewScript(c, runtime.SessionOptions{
		Modules: []runtime.HostModule{{
			Specifier: "host:hidden",
			Global:    "__host_hidden",
			Source:    hostSrc,
			Host: map[string]runtime.HostFunc{
				"add": func(args []any) (any, error) {
					a, _ := args[0].(int64)
					b, _ := args[1].(int64)
					return a + b, nil
				},
			},
		}},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()
	res, err := script.Call(context.Background(), "probe")
	if err != nil {
		t.Fatal(err)
	}
	if res != "undefined:5" {
		t.Fatalf("probe = %q, want undefined:5 (host table must be captured/deleted before entry body)", res)
	}
}

func TestBuiltinCoreVirtualModules(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
import { signal, Text } from "@mygo-tsx/core";
import { jsx } from "@mygo-tsx/core/jsx-runtime";
export function run() {
  const s = signal(4);
  s.update((n) => n + 1);
  const desc = jsx(Text, { children: "hi" });
  return s.get() + ":" + (desc && desc.kind ? desc.kind : "");
}
`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()
	res, err := script.Call(context.Background(), "run")
	if err != nil {
		t.Fatalf("Call: %v", err)
	}
	if res != "5:component" {
		t.Fatalf("run = %#v, want 5:component", res)
	}
}

func TestErrorMapping(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
export function boom() { throw new Error("kaboom"); }
`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	defer script.Close()
	_, err := script.Call(context.Background(), "boom")
	if err == nil {
		t.Fatal("boom succeeded")
	}
	var re *protocol.RuntimeError
	if !errors.As(err, &re) || !strings.Contains(re.Message, "kaboom") {
		t.Fatalf("err = %#v (%T), want RuntimeError kaboom", err, err)
	}
	if protocol.CodeOf(err) != protocol.CodeRuntime {
		t.Fatalf("code = %q", protocol.CodeOf(err))
	}
	if _, err := script.Call(context.Background(), "missing"); err == nil {
		t.Fatal("missing export succeeded")
	} else if protocol.CodeOf(err) != protocol.CodeRuntime {
		t.Fatalf("missing export err = %T %v", err, err)
	}
}

func TestCompileErrorMapping(t *testing.T) {
	c := runtime.NewCompiler()
	_, err := c.Compile(context.Background(), "bad.js", []byte(metaHeader+"export default function {"), nil)
	if err == nil {
		t.Fatal("syntax error accepted")
	}
	var ce *protocol.CompileError
	if !errors.As(err, &ce) {
		t.Fatalf("err = %T %v, want *CompileError", err, err)
	}
	if ce.Line == 0 || ce.Message == "" {
		t.Fatalf("compile error lacks location/message: %+v", ce)
	}
	_, err = c.Compile(context.Background(), "missing-import.js", []byte(metaHeader+`import x from "nope"; export const y = x;`), nil)
	if err == nil {
		t.Fatal("unresolved import accepted")
	}
	if protocol.CodeOf(err) != protocol.CodeCompile {
		t.Fatalf("resolve error code = %q (%v)", protocol.CodeOf(err), err)
	}
}

func TestTimeoutInterrupt(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
export function spin() { for (;;) {} }
export function ping() { return "pong"; }
`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{ExecTimeout: 60 * time.Millisecond})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	start := time.Now()
	_, err := script.Call(context.Background(), "spin")
	if err == nil {
		t.Fatal("spin returned nil error")
	}
	var te *protocol.TimeoutError
	if !errors.As(err, &te) {
		t.Fatalf("err = %T (%v), want *TimeoutError", err, err)
	}
	if elapsed := time.Since(start); elapsed > 2*time.Second {
		t.Fatalf("timeout took %v", elapsed)
	}
	// Session is in Error state: later calls fail fast with same structured error.
	if _, err2 := script.Call(context.Background(), "ping"); err2 == nil {
		t.Fatal("call after timeout succeeded")
	}
	if err := script.Close(); err != nil {
		t.Fatalf("Close after timeout: %v", err)
	}
}

func TestContextCancellation(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `export function spin() { for (;;) {} }`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{ExecTimeout: 5 * time.Second})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	defer script.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Millisecond)
	defer cancel()
	_, err := script.Call(ctx, "spin")
	if err == nil {
		t.Fatal("spin returned nil")
	}
	var te *protocol.TimeoutError
	if !errors.As(err, &te) {
		t.Fatalf("err = %T (%v), want TimeoutError", err, err)
	}
	if !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("err does not unwrap to DeadlineExceeded: %v", err)
	}
}

func TestMemoryLimit(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
export function hog() {
  const keep = [];
  for (;;) keep.push({n: keep.length, s: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"});
}
`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{MemoryLimit: 512 << 10, ExecTimeout: 5 * time.Second})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	_, err := script.Call(context.Background(), "hog")
	if err == nil {
		t.Fatal("memory hog returned nil")
	}
	var mle *protocol.MemoryLimitError
	if !errors.As(err, &mle) {
		t.Fatalf("err = %T (%v), want *MemoryLimitError", err, err)
	}
	if mle.Limit != 512<<10 {
		t.Fatalf("limit = %d", mle.Limit)
	}
	if protocol.CodeOf(err) != protocol.CodeMemoryLimit {
		t.Fatalf("code = %q", protocol.CodeOf(err))
	}
	if err := script.Close(); err != nil {
		t.Fatalf("Close after memory limit: %v", err)
	}
}

func TestMultiInstanceIsolation(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `
let n = 0;
export function inc() { return ++n; }
export function get() { return n; }
`, nil)
	s1 := runtime.NewScript(c, runtime.SessionOptions{})
	s2 := runtime.NewScript(c, runtime.SessionOptions{})
	if err := s1.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	if err := s2.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	defer s1.Close()
	defer s2.Close()
	for i := 0; i < 3; i++ {
		if _, err := s1.Call(context.Background(), "inc"); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s2.Call(context.Background(), "inc"); err != nil {
		t.Fatal(err)
	}
	v1, err := s1.Call(context.Background(), "get")
	if err != nil {
		t.Fatal(err)
	}
	v2, err := s2.Call(context.Background(), "get")
	if err != nil {
		t.Fatal(err)
	}
	if v1 != int64(3) || v2 != int64(1) {
		t.Fatalf("instance state leaked: s1=%v s2=%v", v1, v2)
	}
}

func TestCloseFromJSCallbackRejected(t *testing.T) {
	c := runtime.NewCompiler()
	var script *runtime.Script
	mod := compileTestModule(t, c, `
import { reportError } from "__mygo_bridge";
export function trigger() {
  try { reportError("trigger", "stack"); } catch (e) { return "caught:" + String(e.message || e); }
  return "no-error";
}
`, nil)
	script = runtime.NewScript(c, runtime.SessionOptions{
		ExecTimeout: time.Second,
		BridgeHost: map[string]runtime.HostFunc{
			"reportError": func(args []any) (any, error) {
				return nil, script.Close()
			},
		},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	defer script.Close()
	start := time.Now()
	res, err := script.Call(context.Background(), "trigger")
	if err != nil {
		t.Fatalf("trigger: %v", err)
	}
	if elapsed := time.Since(start); elapsed > time.Second {
		t.Fatalf("Close from JS blocked for %v", elapsed)
	}
	if s, _ := res.(string); !strings.HasPrefix(s, "caught:") {
		t.Fatalf("trigger result = %#v, want caught error", res)
	}
}

func TestCloseDuringSpinNoDeadlock(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `export function spin() { for (;;) {} }`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{ExecTimeout: 5 * time.Second})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	var started atomic.Bool
	posted := script.PostCall("spin", nil, func(err error) {
		started.Store(true)
	})
	if !posted {
		t.Fatal("PostCall failed")
	}
	time.Sleep(30 * time.Millisecond)
	done := make(chan error, 1)
	go func() { done <- script.Close() }()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("Close: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("Close deadlocked while JS spinning")
	}
}

func TestRepeatedStartCloseNoGoroutineLeak(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `export function hello() { return "hi"; }`, nil)
	// warm up
	for i := 0; i < 2; i++ {
		s := runtime.NewScript(c, runtime.SessionOptions{})
		if err := s.Start(context.Background(), mod); err != nil {
			t.Fatal(err)
		}
		if err := s.Close(); err != nil {
			t.Fatal(err)
		}
	}
	time.Sleep(20 * time.Millisecond)
	before := goroutineCount()
	for i := 0; i < 20; i++ {
		s := runtime.NewScript(c, runtime.SessionOptions{})
		if err := s.Start(context.Background(), mod); err != nil {
			t.Fatal(err)
		}
		if _, err := s.Call(context.Background(), "hello"); err != nil {
			t.Fatal(err)
		}
		if err := s.Close(); err != nil {
			t.Fatal(err)
		}
	}
	time.Sleep(50 * time.Millisecond)
	after := goroutineCount()
	if after > before+2 {
		t.Fatalf("goroutine leak: before=%d after=%d", before, after)
	}
}

func TestLoadTimeoutCleansUp(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `for (;;) {} export function x() {}`, nil)
	script := runtime.NewScript(c, runtime.SessionOptions{ExecTimeout: 60 * time.Millisecond})
	err := script.Start(context.Background(), mod)
	if err == nil {
		t.Fatal("Start succeeded with infinite top-level loop")
	}
	var te *protocol.TimeoutError
	if !errors.As(err, &te) {
		t.Fatalf("err = %T (%v), want TimeoutError", err, err)
	}
}

func TestPostCallAsyncErrorReported(t *testing.T) {
	c := runtime.NewCompiler()
	mod := compileTestModule(t, c, `export function boom() { throw new Error("async boom"); }`, nil)
	errCh := make(chan error, 1)
	script := runtime.NewScript(c, runtime.SessionOptions{OnError: func(err error) {
		select {
		case errCh <- err:
		default:
		}
	}})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatal(err)
	}
	defer script.Close()
	if ok := script.PostCall("boom", nil, nil); !ok {
		t.Fatal("PostCall returned false")
	}
	select {
	case err := <-errCh:
		var re *protocol.RuntimeError
		if !errors.As(err, &re) || !strings.Contains(re.Message, "async boom") {
			t.Fatalf("async err = %T %v", err, err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("async error not reported")
	}
}

func TestAsyncHostModulePromiseLifecycle(t *testing.T) {
	c := runtime.NewCompiler()
	spec := "host:async"
	src := []byte(`
const host = globalThis["__host_async"];
delete globalThis["__host_async"];
export function delayed(v) { return host.delayed(v); }
export function fail() { return host.fail(); }
export function panicAsync() { return host.panicAsync(); }
export function badArg() { return host.delayed({ get boom() { throw new Error("getter-boom"); } }); }
`)
	entry := `
import { delayed, fail, panicAsync, badArg } from "host:async";
const log = [];
function record(label, p) {
  p.then(function (v) { log.push(label + "=ok:" + String(v)); },
         function (e) { log.push(label + "=err:" + String(e && e.message ? e.message : e)); });
}
export function start() {
  record("d1", delayed("a"));
  record("d2", delayed("b"));
  record("fail", fail());
  record("panic", panicAsync());
  record("bad", badArg());
  return typeof delayed("probe").then;
}
export function snapshot() { return log.join("|"); }
`
	mod := compileTestModule(t, c, entry, map[string][]byte{spec: src})
	script := runtime.NewScript(c, runtime.SessionOptions{
		ExecTimeout: 2 * time.Second,
		Modules: []runtime.HostModule{{
			Specifier: spec,
			Global:    "__host_async",
			Source:    src,
			AsyncHost: map[string]runtime.AsyncHostFunc{
				"delayed": func(ctx context.Context, args []any) (any, error) {
					s, _ := args[0].(string)
					delay := 20 * time.Millisecond
					if s == "b" {
						delay = 5 * time.Millisecond
					}
					select {
					case <-time.After(delay):
						return "val:" + s, nil
					case <-ctx.Done():
						return nil, ctx.Err()
					}
				},
				"fail": func(ctx context.Context, args []any) (any, error) {
					return nil, errors.New("async-boom")
				},
				"panicAsync": func(ctx context.Context, args []any) (any, error) {
					panic("async-panic")
				},
			},
		}},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	defer script.Close()
	res, err := script.Call(context.Background(), "start")
	if err != nil {
		t.Fatalf("start: %v", err)
	}
	if res != "function" {
		t.Fatalf("start result = %#v, want function", res)
	}
	deadline := time.Now().Add(3 * time.Second)
	var snap string
	for {
		v, err := script.Call(context.Background(), "snapshot")
		if err != nil {
			t.Fatalf("snapshot: %v", err)
		}
		snap, _ = v.(string)
		if strings.Contains(snap, "d1=ok:val:a") &&
			strings.Contains(snap, "d2=ok:val:b") &&
			strings.Contains(snap, "fail=err:async-boom") &&
			strings.Contains(snap, "panic=err:") &&
			strings.Contains(snap, "async-panic") &&
			strings.Contains(snap, "bad=err:bridge error (delayed): invalid argument 0") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for async settlements: %q", snap)
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestAsyncHostModuleCloseReleasesGoroutines(t *testing.T) {
	c := runtime.NewCompiler()
	spec := "host:async"
	src := []byte(`
const host = globalThis["__host_async"];
delete globalThis["__host_async"];
export function waitCancel() { return host.waitCancel(); }
`)
	entry := `
import { waitCancel } from "host:async";
export function start() { waitCancel(); }
`
	mod := compileTestModule(t, c, entry, map[string][]byte{spec: src})
	var completed atomic.Int64
	before := goroutineCount()
	for i := 1; i <= 20; i++ {
		script := runtime.NewScript(c, runtime.SessionOptions{
			ExecTimeout: 2 * time.Second,
			Modules: []runtime.HostModule{{
				Specifier: spec,
				Global:    "__host_async",
				Source:    src,
				AsyncHost: map[string]runtime.AsyncHostFunc{
					"waitCancel": func(ctx context.Context, args []any) (any, error) {
						<-ctx.Done()
						completed.Add(1)
						return nil, ctx.Err()
					},
				},
			}},
		})
		if err := script.Start(context.Background(), mod); err != nil {
			t.Fatalf("Start #%d: %v", i, err)
		}
		if _, err := script.Call(context.Background(), "start"); err != nil {
			t.Fatalf("start #%d: %v", i, err)
		}
		if err := script.Close(); err != nil {
			t.Fatalf("Close #%d: %v", i, err)
		}
		deadline := time.Now().Add(time.Second)
		for completed.Load() < int64(i) {
			if time.Now().After(deadline) {
				t.Fatalf("async context call #%d did not cancel", i)
			}
			time.Sleep(time.Millisecond)
		}
	}
	time.Sleep(50 * time.Millisecond)
	after := goroutineCount()
	if after > before+2 {
		t.Fatalf("goroutine leak after async close: before=%d after=%d", before, after)
	}
}

func TestAsyncHostModuleCancelAndLateSettleAfterClose(t *testing.T) {
	c := runtime.NewCompiler()
	spec := "host:async"
	src := []byte(`
const host = globalThis["__host_async"];
delete globalThis["__host_async"];
export function waitCancel() { return host.waitCancel(); }
export function lateSettle() { return host.lateSettle(); }
`)
	entry := `
import { waitCancel, lateSettle } from "host:async";
let ticks = 0;
export function startCancel() { waitCancel(); }
export function startLate() { lateSettle(); }
export function tick() { ticks++; return ticks; }
`
	mod := compileTestModule(t, c, entry, map[string][]byte{spec: src})
	canceled := make(chan struct{}, 1)
	lateStarted := make(chan struct{}, 1)
	lateDone := make(chan struct{}, 1)
	release := make(chan struct{})
	script := runtime.NewScript(c, runtime.SessionOptions{
		ExecTimeout: 2 * time.Second,
		Modules: []runtime.HostModule{{
			Specifier: spec,
			Global:    "__host_async",
			Source:    src,
			AsyncHost: map[string]runtime.AsyncHostFunc{
				"waitCancel": func(ctx context.Context, args []any) (any, error) {
					<-ctx.Done()
					select {
					case canceled <- struct{}{}:
					default:
					}
					return nil, ctx.Err()
				},
				"lateSettle": func(ctx context.Context, args []any) (any, error) {
					select {
					case lateStarted <- struct{}{}:
					default:
					}
					<-release
					lateDone <- struct{}{}
					return "late", nil
				},
			},
		}},
	})
	if err := script.Start(context.Background(), mod); err != nil {
		t.Fatalf("Start: %v", err)
	}
	if _, err := script.Call(context.Background(), "startCancel"); err != nil {
		t.Fatal(err)
	}
	if _, err := script.Call(context.Background(), "startLate"); err != nil {
		t.Fatal(err)
	}
	select {
	case <-lateStarted:
	case <-time.After(time.Second):
		t.Fatal("lateSettle did not start")
	}
	// The event loop keeps accepting JS calls while async Go calls are pending.
	if v, err := script.Call(context.Background(), "tick"); err != nil || v != int64(1) {
		t.Fatalf("tick while pending = %#v, %v", v, err)
	}
	select {
	case <-canceled:
		t.Fatal("context canceled before Close")
	case <-time.After(30 * time.Millisecond):
	}
	if err := script.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	select {
	case <-canceled:
	case <-time.After(2 * time.Second):
		t.Fatal("context was not canceled on Close")
	}
	close(release)
	select {
	case <-lateDone:
	case <-time.After(2 * time.Second):
		t.Fatal("lateSettle did not finish")
	}
	// Give the late goroutine time to call the dropped settle callback; a late
	// settle after Terminate must be a no-op without touching the runtime.
	time.Sleep(20 * time.Millisecond)
}
