package reconciler_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/reconciler"
	"mygotsx/runtime"
)

const syncEventModule = `
import { createNode, createText, setProp, insertChild, addEvent, batchCommit } from "__mygo_bridge";

export function __mygo_mount() {
  const root = createNode("Column", {});
  const text = createText("hello");
  insertChild(root, text, 0);
  addEvent(root, "click", 1);
  batchCommit();
  return root;
}

export function __mygo_dispatch(cbId, payloadJson) {
  const payload = JSON.parse(payloadJson);
  // Defer through queued microtasks to prove DispatchEventSync waits for the
  // JS job drain before returning.
  queueMicrotask(() => {
    queueMicrotask(() => {
      setProp(2, "text", "clicked:" + cbId + ":" + payload.target);
      batchCommit();
    });
  });
  return "ignored";
}

export function failingDispatch() {
  throw new Error("dispatch-boom");
}
`

// TestSessionDispatchEventSyncFlushesMicrotasksAndOps verifies the
// frame-synchronous delivery contract: when DispatchEventSync returns, the JS
// callback and its queued microtasks have run and their ops are queued on the
// UI Dispatcher, while UI application still happens asynchronously via Drain.
func TestSessionDispatchEventSyncFlushesMicrotasksAndOps(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "events-sync-test.js", []byte(syncEventModule), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: time.Second,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	defer sess.Close()
	rootID, err := sess.Mount(context.Background())
	if err != nil {
		t.Fatalf("Mount: %v", err)
	}
	disp.Drain()
	_, _ = app.snapshot()

	if !sess.DispatchEventSync(rootID, "click", map[string]any{"type": "click", "target": rootID}) {
		t.Fatal("DispatchEventSync returned false")
	}
	// The JS callback and its microtasks already ran, so the op batch is on
	// the UI queue even before Drain.
	if sess.Batches() != 2 {
		t.Fatalf("batches after sync dispatch = %d, want 2", sess.Batches())
	}
	opsBefore, _ := app.snapshot()
	for _, op := range opsBefore {
		if op.Op == protocol.OpSetProp && op.Key == "text" {
			t.Fatalf("op applied before UI drain: %+v", op)
		}
	}
	disp.Drain()
	ops, _ := app.snapshot()
	found := false
	for _, op := range ops {
		if op.Op == protocol.OpSetProp && op.ID == 2 && op.Key == "text" && op.Value == "clicked:1:1" {
			found = true
		}
	}
	if !found {
		t.Fatalf("sync dispatch op missing after drain: %+v", ops)
	}

	if sess.DispatchEventSync(rootID, "unknown", map[string]any{"type": "unknown"}) {
		t.Fatal("DispatchEventSync unregistered event returned true")
	}
	if err := sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	if sess.DispatchEventSync(rootID, "click", nil) {
		t.Fatal("DispatchEventSync after Close returned true")
	}
	disp.Drain()
	select {
	case <-sess.Done():
	case <-time.After(time.Second):
		t.Fatal("Done not closed after UI drain")
	}
}

// TestSessionDispatchEventSyncReportsCallbackErrors checks a throwing handler
// is surfaced through OnError/Session.Err without dropping the delivery path.
// TestSessionDispatchEventSyncChangeTimeoutBounded verifies the frame-sync
// native change delivery is bounded by the Session ExecTimeout so a runaway
// onChange cannot block the UI thread forever.
func TestSessionDispatchEventSyncChangeTimeoutBounded(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "events-sync-change-timeout.js", []byte(`
import { createNode, addEvent, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Box", {});
  addEvent(root, "change", 3);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) {
  if (cbId === 3) { while (true) {} }
}
`), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: 80 * time.Millisecond,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	defer sess.Close()
	rootID, err := sess.Mount(context.Background())
	if err != nil {
		t.Fatalf("Mount: %v", err)
	}
	disp.Drain()
	start := time.Now()
	sess.DispatchEventSync(rootID, "change", map[string]any{"type": "change", "target": rootID, "value": "x", "nativeSeq": 1})
	elapsed := time.Since(start)
	if elapsed > 2*time.Second {
		t.Fatalf("DispatchEventSync(change) blocked for %s, want bounded by ExecTimeout", elapsed)
	}
	sessErr := sess.Err()
	var te *protocol.TimeoutError
	if !errors.As(sessErr, &te) {
		t.Fatalf("Session.Err = %T (%v), want *TimeoutError", sessErr, sessErr)
	}
}

func TestSessionDispatchEventSyncReportsCallbackErrors(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "events-sync-error.js", []byte(`
import { createNode, addEvent, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  const root = createNode("Box", {});
  addEvent(root, "click", 2);
  batchCommit();
  return root;
}
export function __mygo_dispatch(cbId) {
  if (cbId === 2) throw new Error("sync-boom");
}
`), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: time.Second,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	defer sess.Close()
	rootID, err := sess.Mount(context.Background())
	if err != nil {
		t.Fatalf("Mount: %v", err)
	}
	disp.Drain()
	if !sess.DispatchEventSync(rootID, "click", nil) {
		t.Fatal("DispatchEventSync returned false for throwing handler")
	}
	sessErr := sess.Err()
	if sessErr == nil {
		t.Fatal("throwing sync handler did not record a Session error")
	}
	var re *protocol.RuntimeError
	if !errors.As(sessErr, &re) {
		t.Fatalf("Session.Err = %T (%v), want RuntimeError", sessErr, sessErr)
	}
}
