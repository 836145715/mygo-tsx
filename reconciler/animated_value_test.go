package reconciler_test

import (
	"context"
	"sync"
	"testing"
	"time"

	"mygotsx/reconciler"
	"mygotsx/runtime"
)

type animatedCall struct {
	cbID      uint32
	initial   float64
	target    float64
	animation map[string]any
}

type fakeAnimatedNumbers struct {
	mu      sync.Mutex
	creates []animatedCall
	sets    []animatedCall
	drops   []uint32
}

func (f *fakeAnimatedNumbers) CreateAnimatedNumber(cbID uint32, initial float64, animation map[string]any) error {
	f.mu.Lock()
	f.creates = append(f.creates, animatedCall{cbID: cbID, initial: initial, animation: animation})
	f.mu.Unlock()
	return nil
}

func (f *fakeAnimatedNumbers) SetAnimatedNumberTarget(cbID uint32, target float64) error {
	f.mu.Lock()
	f.sets = append(f.sets, animatedCall{cbID: cbID, target: target})
	f.mu.Unlock()
	return nil
}

func (f *fakeAnimatedNumbers) DestroyAnimatedNumber(cbID uint32) {
	f.mu.Lock()
	f.drops = append(f.drops, cbID)
	f.mu.Unlock()
}

const animatedValueModule = `
import { createNode, createText, setProp, insertChild, batchCommit, createAnimatedNumber, setAnimatedNumberTarget, destroyAnimatedNumber } from "__mygo_bridge";

export function __mygo_mount() {
  const root = createNode("Column", {});
  const text = createText("hello");
  insertChild(root, text, 0);
  batchCommit();
  return root;
}

export function create(cb, initial, animation) {
  createAnimatedNumber(cb, initial, animation);
}

export function retarget(cb, target) {
  setAnimatedNumberTarget(cb, target);
}

export function destroy(cb) {
  destroyAnimatedNumber(cb);
}

export function __mygo_dispatch(cbId, payloadJson) {
  const payload = JSON.parse(payloadJson);
  queueMicrotask(() => {
    setProp(2, "text", "animated:" + cbId + ":" + payload.value);
    batchCommit();
  });
  return "ignored";
}
`

func TestAnimatedNumberBridgeHostContractAndCallbackSync(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "animated-value-test.js", []byte(animatedValueModule), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	host := &fakeAnimatedNumbers{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:        compiler,
		Module:          mod,
		Dispatcher:      disp,
		Applier:         app,
		ExecTimeout:     time.Second,
		AnimatedNumbers: host,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	defer sess.Close()
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatalf("Mount: %v", err)
	}
	disp.Drain()

	if err := call(sess, "create", 7, 67.5, map[string]any{"spring": "smooth"}); err != nil {
		t.Fatalf("create: %v", err)
	}
	if err := call(sess, "retarget", 7, 76); err != nil {
		t.Fatalf("retarget: %v", err)
	}
	if err := call(sess, "destroy", 7); err != nil {
		t.Fatalf("destroy: %v", err)
	}
	host.mu.Lock()
	creates, sets, drops := append([]animatedCall(nil), host.creates...), append([]animatedCall(nil), host.sets...), append([]uint32(nil), host.drops...)
	host.mu.Unlock()
	if len(creates) != 1 || creates[0].cbID != 7 || creates[0].initial != 67.5 || creates[0].animation["spring"] != "smooth" {
		t.Fatalf("CreateAnimatedNumber calls = %+v", creates)
	}
	if len(sets) != 1 || sets[0].cbID != 7 || sets[0].target != 76 {
		t.Fatalf("SetAnimatedNumberTarget calls = %+v", sets)
	}
	if len(drops) != 1 || drops[0] != 7 {
		t.Fatalf("DestroyAnimatedNumber calls = %+v", drops)
	}

	// Invalid bridge arguments return structured errors and never reach the host.
	for _, tc := range []struct {
		name string
		call func() error
	}{
		{"create zero cb", func() error { return call(sess, "create", 0, 1) }},
		{"create bad animation", func() error { return call(sess, "create", 8, 1, "bad") }},
		{"retarget zero cb", func() error { return call(sess, "retarget", 0, 5) }},
		{"destroy zero cb", func() error { return call(sess, "destroy", 0) }},
	} {
		if err := tc.call(); err == nil {
			t.Fatalf("%s: expected error", tc.name)
		}
	}

	// Callback-sync delivery drains microtasks and queues ops before returning.
	disp.Drain()
	_, _ = app.snapshot()
	if !sess.DispatchCallbackSync(9, map[string]any{"type": "animatednumber", "target": 9, "value": 73.25}) {
		t.Fatal("DispatchCallbackSync returned false")
	}
	opsBefore, _ := app.snapshot()
	for _, op := range opsBefore {
		if op.Op == "setProp" {
			t.Fatalf("op applied before UI drain: %+v", op)
		}
	}
	disp.Drain()
	ops, _ := app.snapshot()
	found := false
	for _, op := range ops {
		if op.Op == "setProp" && op.ID == 2 && op.Key == "text" && op.Value == "animated:9:73.25" {
			found = true
		}
	}
	if !found {
		t.Fatalf("sync callback op missing after drain: %+v", ops)
	}
	if sess.DispatchCallbackSync(0, map[string]any{"value": 1}) {
		t.Fatal("DispatchCallbackSync(0) returned true")
	}
	if err := sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	if sess.DispatchCallbackSync(9, map[string]any{"value": 1}) {
		t.Fatal("DispatchCallbackSync after Close returned true")
	}
}
