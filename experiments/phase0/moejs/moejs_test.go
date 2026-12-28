package moejsphase0

import (
	"context"
	"errors"
	"fmt"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/MoeForge/moejs"
	"github.com/MoeForge/moejs/eventloop"
)

// virtualModules builds the two virtual modules the architecture expects:
// __mygo_bridge and @mygo-tsx/core. They are ordinary ES modules compiled by
// the host and handed to moejs.Link through a Resolver. Native Go functions
// still enter the runtime through Runtime.SetGlobal as globalThis.__mygo_host;
// the bridge module is the thin JS wrapper over that object.
func virtualModules(t testing.TB) map[string]*moejs.Module {
	t.Helper()
	sources := map[string]string{
		"__mygo_bridge": `
const host = globalThis.__mygo_host;
export function setText(text) { host.setText(String(text)); }
export function increment() { host.increment(); }
export function commit() { host.commit(); }
export function subscribe(cb) { host.subscribe(cb); }
`,
		"@mygo-tsx/core": `
import { setText, increment, commit, subscribe } from "__mygo_bridge";
export function signal(initial) {
  let value = initial;
  return {
    get: () => value,
    set: (v) => { value = v; },
  };
}
export function createApp(initial) {
  const count = signal(initial);
  return {
    setText: (s) => { setText(s); commit(); },
    increment: () => { increment(); commit(); },
    value: () => count.get(),
    subscribe: (cb) => subscribe(cb),
  };
}
`,
	}
	mods := make(map[string]*moejs.Module, len(sources))
	for name, src := range sources {
		mod, err := moejs.Compile(name+".js", src)
		if err != nil {
			t.Fatalf("compile virtual module %s: %v", name, err)
		}
		mods[name] = mod
	}
	return mods
}

func TestCompileLinkLoadVirtualModules(t *testing.T) {
	var mu sync.Mutex
	var calls []string
	record := func(s string) {
		mu.Lock()
		calls = append(calls, s)
		mu.Unlock()
	}
	mods := virtualModules(t)

	entry, err := moejs.Compile("ui.js", `
import { createApp } from "@mygo-tsx/core";
export const __mygo_tsx_meta__ = { protocolVersion: 1 };
export function boot() {
  const app = createApp(0);
  return app.value();
}
export function run(text) {
  const app = createApp(0);
  app.setText(text);
  app.increment();
  return app.value();
}
`)
	if err != nil {
		t.Fatalf("compile entry: %v", err)
	}
	if got := entry.Requests(); len(got) != 1 || got[0] != "@mygo-tsx/core" {
		t.Fatalf("entry requests = %v, want [@mygo-tsx/core]", got)
	}

	resolveCalls := 0
	resolve := func(referrer moejs.Referrer, specifier string) (*moejs.Module, error) {
		resolveCalls++
		if m, ok := mods[specifier]; ok {
			return m, nil
		}
		return nil, fmt.Errorf("unknown specifier %q from %s", specifier, referrer.Name())
	}

	linked, err := moejs.Link(entry, resolve)
	if err != nil {
		t.Fatalf("link: %v", err)
	}
	if linked == entry {
		t.Fatal("Link returned the unlinked entry module")
	}
	if resolveCalls == 0 {
		t.Fatal("resolver was never called")
	}
	if !strings.Contains(strings.Join(linked.Exports(), ","), "__mygo_tsx_meta__") {
		t.Fatalf("linked exports = %v, missing __mygo_tsx_meta__", linked.Exports())
	}

	runHook, err := linked.Hook("run")
	if err != nil {
		t.Fatalf("hook run: %v", err)
	}

	// The same linked Module is immutable and can be loaded by two independent
	// Runtimes with independent globals and state.
	for i := 0; i < 2; i++ {
		rt := moejs.NewRuntime(moejs.Options{})
		host := map[string]any{
			"setText": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, args []moejs.Value) (moejs.Value, error) {
				record("setText:" + moejs.Arg(args, 0).String())
				return moejs.Undefined(), nil
			}),
			"increment": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, _ []moejs.Value) (moejs.Value, error) {
				record("increment")
				return moejs.Undefined(), nil
			}),
			"commit": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, _ []moejs.Value) (moejs.Value, error) {
				record("commit")
				return moejs.Undefined(), nil
			}),
			"subscribe": moejs.NativeFunc(func(_ *moejs.Realm, _ moejs.Value, _ []moejs.Value) (moejs.Value, error) {
				record("subscribe")
				return moejs.Undefined(), nil
			}),
		}
		if err := rt.SetGlobal("__mygo_host", host); err != nil {
			t.Fatalf("runtime %d SetGlobal: %v", i, err)
		}
		if err := rt.Load(linked); err != nil {
			t.Fatalf("runtime %d Load: %v", i, err)
		}
		meta, ok := rt.Export("__mygo_tsx_meta__")
		if !ok {
			t.Fatalf("runtime %d meta export missing after Load", i)
		}
		metaGo, err := rt.ToGo(meta)
		if err != nil {
			t.Fatalf("runtime %d ToGo meta: %v", i, err)
		}
		if fmt.Sprint(metaGo.(map[string]any)["protocolVersion"]) != "1" {
			t.Fatalf("runtime %d meta = %#v", i, metaGo)
		}
		if _, err := rt.Call(runHook, moejs.String("hello-"+fmt.Sprint(i))); err != nil {
			t.Fatalf("runtime %d Call: %v", i, err)
		}
		if err := rt.Load(linked); err == nil {
			t.Fatalf("runtime %d loaded the same module twice without error", i)
		}
		rt.ReleaseCallData()
	}

	mu.Lock()
	got := append([]string(nil), calls...)
	mu.Unlock()
	want := []string{
		"setText:hello-0", "commit", "increment", "commit",
		"setText:hello-1", "commit", "increment", "commit",
	}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("host calls = %v, want %v", got, want)
	}
}

// TestMetaNeedsEvaluation records an important limitation: before Load,
// moejs can only list Export names; reading exported metadata values requires
// evaluating the module's top-level code.
func TestMetaNeedsEvaluation(t *testing.T) {
	mod, err := moejs.Compile("meta.js", `
globalThis.__metaProbe = (globalThis.__metaProbe || 0) + 1;
export const __mygo_tsx_meta__ = { protocolVersion: 1 };
`)
	if err != nil {
		t.Fatal(err)
	}
	exports := mod.Exports()
	if len(exports) != 1 || exports[0] != "__mygo_tsx_meta__" {
		t.Fatalf("Exports before Load = %v", exports)
	}
	rt := moejs.NewRuntime(moejs.Options{})
	if err := rt.SetGlobal("__metaProbe", 0); err != nil {
		t.Fatal(err)
	}
	if err := rt.Load(mod); err != nil {
		t.Fatal(err)
	}
	v, ok := rt.Export("__mygo_tsx_meta__")
	if !ok {
		t.Fatal("meta export missing after Load")
	}
	obj, err := rt.ToGo(v)
	if err != nil {
		t.Fatal(err)
	}
	m, ok := obj.(map[string]any)
	if !ok || fmt.Sprint(m["protocolVersion"]) != "1" {
		t.Fatalf("meta = %#v", obj)
	}
}

func TestInvalidResolverError(t *testing.T) {
	entry, err := moejs.Compile("entry.js", `import x from "missing"; export const y = x;`)
	if err != nil {
		t.Fatal(err)
	}
	sentinel := errors.New("no such virtual module")
	_, err = moejs.Link(entry, func(_ moejs.Referrer, specifier string) (*moejs.Module, error) {
		return nil, fmt.Errorf("%w: %s", sentinel, specifier)
	})
	if err == nil {
		t.Fatal("Link succeeded with an unresolvable import")
	}
	var re *moejs.ResolveError
	if !errors.As(err, &re) {
		t.Fatalf("error type = %T, want *moejs.ResolveError: %v", err, err)
	}
	if !errors.Is(err, sentinel) {
		t.Fatalf("ResolveError does not unwrap to resolver error: %v", err)
	}
}

func TestEventLoopStartStopOnDedicatedGoroutine(t *testing.T) {
	mod, err := moejs.Compile("ping.js", `
export function ping(x) { return "pong:" + x; }
export function later(cb) { setTimeout(() => cb("timed"), 5); }
`)
	if err != nil {
		t.Fatal(err)
	}
	hook, err := mod.Hook("ping")
	if err != nil {
		t.Fatal(err)
	}
	rt := moejs.NewRuntime(moejs.Options{})
	if err := rt.Load(mod); err != nil {
		t.Fatal(err)
	}
	loop, err := eventloop.New(rt, eventloop.Options{})
	if err != nil {
		t.Fatal(err)
	}
	if err := loop.Start(); err != nil {
		t.Fatalf("Start: %v", err)
	}

	// All Runtime use while Start is running happens through RunOnLoop.
	done := make(chan error, 1)
	if !loop.RunOnLoop(func(rt *moejs.Runtime) {
		res, err := rt.Call(hook, moejs.String("1"))
		if err != nil {
			done <- err
			return
		}
		if res.String() != "pong:1" {
			done <- fmt.Errorf("got %q", res.String())
			return
		}
		done <- nil
	}) {
		t.Fatal("RunOnLoop returned false")
	}
	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("RunOnLoop task did not run")
	}

	// A timer keeps the loop alive while Start is running, and Stop ends it.
	// Stop waits for the running loop to finish, returning any interrupt error.
	stopDone := make(chan error, 1)
	go func() { stopDone <- loop.Stop() }()
	select {
	case err := <-stopDone:
		if err != nil {
			t.Fatalf("Stop: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("Stop did not return")
	}
	if err := loop.Start(); err != nil {
		t.Fatalf("restart after Stop: %v", err)
	}
	loop.Terminate()
	if err := loop.Start(); !errors.Is(err, eventloop.ErrTerminated) {
		t.Fatalf("Start after Terminate = %v, want ErrTerminated", err)
	}
}

func TestEventLoopInterruptTimeout(t *testing.T) {
	mod, err := moejs.Compile("spin.js", `
export function spin() { for (;;) {} }
export function ping() { return "alive"; }
`)
	if err != nil {
		t.Fatal(err)
	}
	spin, _ := mod.Hook("spin")
	ping, _ := mod.Hook("ping")

	rt := moejs.NewRuntime(moejs.Options{})
	if err := rt.Load(mod); err != nil {
		t.Fatal(err)
	}
	loop, err := eventloop.New(rt, eventloop.Options{})
	if err != nil {
		t.Fatal(err)
	}
	if err := loop.Start(); err != nil {
		t.Fatal(err)
	}

	type result struct {
		err error
	}
	resCh := make(chan result, 1)
	loop.RunOnLoop(func(rt *moejs.Runtime) {
		_, err := rt.Call(spin)
		resCh <- result{err}
	})
	time.Sleep(20 * time.Millisecond)
	timeoutCause := errors.New("exec timeout")
	loop.Interrupt(timeoutCause) // wakes the loop and interrupts the JS loop

	select {
	case r := <-resCh:
		var ie *moejs.InterruptedError
		if !errors.As(r.err, &ie) {
			t.Fatalf("spin err = %v (%T), want *InterruptedError", r.err, r.err)
		}
		if !errors.Is(r.err, timeoutCause) {
			t.Fatalf("spin err does not unwrap to timeout cause: %v", r.err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("interrupt did not stop the JS loop")
	}
	stopCh := make(chan error, 1)
	go func() { stopCh <- loop.Stop() }()
	select {
	case err := <-stopCh:
		if !errors.Is(err, timeoutCause) {
			t.Fatalf("Stop err = %v, want timeout cause", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("Stop hung after Interrupt")
	}

	// Interrupt stays pending until ClearInterrupt; the runtime is not usable
	// for calls until the host clears it.
	if _, err := rt.Call(ping); err == nil {
		t.Fatal("direct Call after Stop without ClearInterrupt unexpectedly succeeded")
	}
	rt.ClearInterrupt()
	res, err := rt.Call(ping)
	if err != nil {
		t.Fatalf("Call after ClearInterrupt: %v", err)
	}
	if res.String() != "alive" {
		t.Fatalf("ping = %q", res.String())
	}
}

func TestRunContextTimeout(t *testing.T) {
	mod, err := moejs.Compile("ctx.js", `export function spin() { for (;;) {} }`)
	if err != nil {
		t.Fatal(err)
	}
	spin, _ := mod.Hook("spin")
	rt := moejs.NewRuntime(moejs.Options{})
	if err := rt.Load(mod); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	done := make(chan error, 1)
	go func() {
		done <- rt.RunContext(ctx, func(rt *moejs.Runtime) error {
			_, err := rt.Call(spin)
			return err
		})
	}()
	select {
	case err := <-done:
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("RunContext err = %v, want DeadlineExceeded", err)
		}
		var ie *moejs.InterruptedError
		if !errors.As(err, &ie) {
			t.Fatalf("RunContext err type = %T", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("RunContext did not interrupt infinite loop")
	}
}

func TestMemoryLimitTriggered(t *testing.T) {
	const limit = 512 << 10
	mod, err := moejs.Compile("mem.js", `
let caught = false;
export function hog() {
  const keep = [];
  try {
    for (;;) keep.push({n: keep.length, s: "item-item-item-item"});
  } catch (e) {
    caught = true;
  }
}
export function wasCaught() { return caught; }
`)
	if err != nil {
		t.Fatal(err)
	}
	hog, _ := mod.Hook("hog")
	caught, _ := mod.Hook("wasCaught")

	rt := moejs.NewRuntime(moejs.Options{MemoryLimit: limit})
	if err := rt.Load(mod); err != nil {
		t.Fatal(err)
	}
	_, err = rt.Call(hog)
	if err == nil {
		t.Fatal("memory hog completed without hitting MemoryLimit")
	}
	if !errors.Is(err, moejs.ErrMemoryLimit) {
		t.Fatalf("err = %v, does not unwrap to ErrMemoryLimit", err)
	}
	var mle *moejs.MemoryLimitError
	if !errors.As(err, &mle) {
		t.Fatalf("err type = %T, want *MemoryLimitError", err)
	}
	if mle.Limit != limit {
		t.Fatalf("MemoryLimitError.Limit = %d, want %d", mle.Limit, limit)
	}
	var ie *moejs.InterruptedError
	if !errors.As(err, &ie) {
		t.Fatalf("err = %v, want *InterruptedError", err)
	}
	// The JS try/catch must not be able to swallow a memory-limit interrupt.
	rt.ClearInterrupt()
	res, err := rt.Call(caught)
	if err != nil {
		t.Fatalf("wasCaught after ClearInterrupt: %v", err)
	}
	if res.String() != "false" {
		t.Fatalf("memory-limit interrupt was caught by JS: wasCaught = %q", res.String())
	}
	stats := rt.Stats()
	if stats.MemoryLimitHits == 0 {
		t.Fatal("Stats.MemoryLimitHits = 0")
	}
	t.Logf("MemoryLimit stats: limit=%d allocated=%d requestAllocated=%d live=%d hits=%d",
		limit, stats.AllocatedBytes, stats.RequestAllocatedBytes, stats.LiveBytes, stats.MemoryLimitHits)
}

func TestEventLoopMemoryLimit(t *testing.T) {
	const limit = 1 << 20
	mod, err := moejs.Compile("memloop.js", `
export function hog() {
  const keep = [];
  for (;;) keep.push({n: keep.length, s: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"});
}
`)
	if err != nil {
		t.Fatal(err)
	}
	hook, _ := mod.Hook("hog")
	rt := moejs.NewRuntime(moejs.Options{MemoryLimit: limit})
	if err := rt.Load(mod); err != nil {
		t.Fatal(err)
	}
	loop, err := eventloop.New(rt, eventloop.Options{})
	if err != nil {
		t.Fatal(err)
	}
	err = loop.Run(func(rt *moejs.Runtime) error {
		_, err := rt.Call(hook)
		return err
	})
	if !errors.Is(err, moejs.ErrMemoryLimit) {
		t.Fatalf("eventloop Run err = %v, want ErrMemoryLimit", err)
	}
	rt.ClearInterrupt()
}

// TestIndependentRuntimes checks NFR-P4/P5 baseline: the same Module loaded
// in many Runtimes has isolated state, and dropping them lets Go collect.
func TestIndependentRuntimes(t *testing.T) {
	mod, err := moejs.Compile("counter.js", `
let n = 0;
export function inc() { return ++n; }
`)
	if err != nil {
		t.Fatal(err)
	}
	hook, _ := mod.Hook("inc")
	const runtimes = 8
	rts := make([]*moejs.Runtime, runtimes)
	for i := range rts {
		rt := moejs.NewRuntime(moejs.Options{})
		if err := rt.Load(mod); err != nil {
			t.Fatal(err)
		}
		rts[i] = rt
	}
	for i, rt := range rts {
		for j := 0; j < i+1; j++ {
			_, err := rt.Call(hook)
			if err != nil {
				t.Fatal(err)
			}
		}
	}
	for i, rt := range rts {
		res, err := rt.Call(hook)
		if err != nil {
			t.Fatal(err)
		}
		if want := fmt.Sprint(i + 2); res.String() != want {
			t.Fatalf("runtime %d counter = %s, want %s", i, res.String(), want)
		}
	}
	// Count goroutines before/after dropping runtimes. moejs does not start
	// goroutines per Runtime by itself (eventloop only if created), so this is
	// a leak sanity check.
	before := runtime.NumGoroutine()
	for i := range rts {
		rts[i] = nil
	}
	runtime.GC()
	after := runtime.NumGoroutine()
	if after > before+2 {
		t.Fatalf("goroutines grew: before=%d after=%d", before, after)
	}
}

func TestConcurrentLoadSameModule(t *testing.T) {
	mod, err := moejs.Compile("same.js", `let n = 0; export function inc() { return ++n; }`)
	if err != nil {
		t.Fatal(err)
	}
	hook, _ := mod.Hook("inc")
	var wg sync.WaitGroup
	errs := make(chan error, 8)
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			rt := moejs.NewRuntime(moejs.Options{})
			if err := rt.Load(mod); err != nil {
				errs <- err
				return
			}
			for j := 0; j < 10; j++ {
				if _, err := rt.Call(hook); err != nil {
					errs <- err
					return
				}
			}
			res, err := rt.Call(hook)
			if err != nil {
				errs <- err
				return
			}
			if res.String() != "11" {
				errs <- fmt.Errorf("got %s want 11", res.String())
			}
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		t.Fatal(err)
	}
}
