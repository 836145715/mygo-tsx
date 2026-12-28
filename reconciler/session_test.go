package reconciler_test

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/reconciler"
	"mygotsx/runtime"
)

type fakeDispatcher struct {
	mu    sync.Mutex
	queue []func()
}

func (d *fakeDispatcher) Post(fn func()) {
	d.mu.Lock()
	d.queue = append(d.queue, fn)
	d.mu.Unlock()
}

func (d *fakeDispatcher) Drain() {
	for {
		d.mu.Lock()
		q := d.queue
		d.queue = nil
		d.mu.Unlock()
		if len(q) == 0 {
			return
		}
		for _, fn := range q {
			fn()
		}
	}
}

type fakeApplier struct {
	mu       sync.Mutex
	ops      []protocol.Op
	cleanups int
}

func (a *fakeApplier) ApplyBatch(ops []protocol.Op) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, op := range ops {
		if op.Op == protocol.OpCreateNode && op.Type == "Unknown" {
			return &protocol.RenderError{NodeType: op.Type, NodeID: op.ID, Message: "unknown widget"}
		}
		a.ops = append(a.ops, op)
	}
	return nil
}

func (a *fakeApplier) Cleanup() {
	a.mu.Lock()
	a.cleanups++
	a.mu.Unlock()
}

func (a *fakeApplier) snapshot() ([]protocol.Op, int) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return append([]protocol.Op(nil), a.ops...), a.cleanups
}

const sessionTestModule = `
import {
  createNode, createText, setProp, insertChild, removeChild, addEvent, batchCommit
} from "__mygo_bridge";

export function __mygo_mount() {
  const root = createNode("Column", {});
  const text = createText("hello");
  insertChild(root, text, 0);
  addEvent(root, "click", 1);
  batchCommit();
  return root;
}
let received = [];
export function __mygo_dispatch(cbId, payloadJson) {
  received.push([cbId, JSON.parse(payloadJson)]);
  setProp(2, "text", "clicked");
  batchCommit();
}
export function receivedEvents() { return JSON.stringify(received); }
export function badHandle() { setProp(9999, "text", "oops"); }
`

func newTestSession(t *testing.T, src string) (*reconciler.Session, *fakeDispatcher, *fakeApplier) {
	t.Helper()
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "session-test.js", []byte(src), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	var onErrMu sync.Mutex
	var onErr error
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: time.Second,
		OnError: func(err error) {
			onErrMu.Lock()
			if onErr == nil {
				onErr = err
			}
			onErrMu.Unlock()
		},
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	rootID, err := sess.Mount(context.Background())
	if err != nil {
		t.Fatalf("Mount: %v", err)
	}
	if rootID != 1 {
		t.Fatalf("rootID = %d, want 1", rootID)
	}
	return sess, disp, app
}

func TestSessionMountBatchAndDispatchEvent(t *testing.T) {
	sess, disp, app := newTestSession(t, sessionTestModule)
	if sess.NodeCount() != 2 || sess.CallbackCount() != 1 {
		t.Fatalf("initial handles nodes=%d callbacks=%d", sess.NodeCount(), sess.CallbackCount())
	}
	// Batch is posted asynchronously; nothing applied before Drain.
	ops, _ := app.snapshot()
	if len(ops) != 0 {
		t.Fatalf("ops applied before UI drain: %d", len(ops))
	}
	disp.Drain()
	ops, _ = app.snapshot()
	if len(ops) != 4 {
		t.Fatalf("applied ops = %d, want 4 (createNode, createText, insertChild, addEvent): %+v", len(ops), ops)
	}
	if ops[0].Op != protocol.OpCreateNode || ops[1].Op != protocol.OpCreateText || ops[2].Op != protocol.OpInsertChild || ops[3].Op != protocol.OpAddEvent {
		t.Fatalf("ops order = %+v", ops)
	}
	if sess.Batches() != 1 || sess.AppliedOps() != 4 {
		t.Fatalf("batches=%d applied=%d", sess.Batches(), sess.AppliedOps())
	}

	// Dispatch event: UI -> JS async, then JS setProp batch -> UI.
	if !sess.DispatchEvent(1, "click", map[string]any{"type": "click", "target": 1}) {
		t.Fatal("DispatchEvent returned false")
	}
	deadline := time.Now().Add(time.Second)
	for {
		disp.Drain()
		ops, _ = app.snapshot()
		found := false
		for _, op := range ops {
			if op.Op == protocol.OpSetProp && op.ID == 2 && op.Key == "text" && op.Value == "clicked" {
				found = true
			}
		}
		if found {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("event callback did not update UI; ops=%+v", ops)
		}
		time.Sleep(5 * time.Millisecond)
	}
	// Close: handles zero immediately, cleanup async until Drain.
	if err := sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	if sess.NodeCount() != 0 || sess.StyleCount() != 0 || sess.CallbackCount() != 0 || sess.PendingOps() != 0 {
		t.Fatalf("handles after Close: nodes=%d styles=%d callbacks=%d pending=%d",
			sess.NodeCount(), sess.StyleCount(), sess.CallbackCount(), sess.PendingOps())
	}
	if sess.DispatchEvent(1, "click", nil) {
		t.Fatal("event dispatched after Close")
	}
	_, cleanups := app.snapshot()
	if cleanups != 0 {
		t.Fatal("UI cleanup ran before UI drain")
	}
	disp.Drain()
	_, cleanups = app.snapshot()
	if cleanups != 1 {
		t.Fatalf("UI cleanups = %d, want 1", cleanups)
	}
	select {
	case <-sess.Done():
	case <-time.After(time.Second):
		t.Fatal("Done not closed after UI drain")
	}
	// Idempotent close.
	if err := sess.Close(); err != nil {
		t.Fatalf("second Close: %v", err)
	}
	_, cleanups = app.snapshot()
	if cleanups != 1 {
		t.Fatalf("second Close posted extra cleanup: %d", cleanups)
	}
}

func TestSessionInvalidHandleReturnsBridgeError(t *testing.T) {
	sess, disp, _ := newTestSession(t, sessionTestModule)
	defer sess.Close()
	disp.Drain()
	_, err := sess.Script().Call(context.Background(), "badHandle")
	if err == nil {
		t.Fatal("invalid handle op succeeded")
	}
	var be *protocol.BridgeError
	if !errors.As(err, &be) {
		t.Fatalf("err = %T (%v), want *BridgeError", err, err)
	}
	if protocol.CodeOf(err) != protocol.CodeBridge {
		t.Fatalf("code = %q", protocol.CodeOf(err))
	}
	// State unchanged, session still works.
	if sess.NodeCount() != 2 {
		t.Fatalf("node count changed: %d", sess.NodeCount())
	}
	if err := sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	disp.Drain()
	<-sess.Done()
}

func TestSessionApplyErrorReported(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "unknown.js", []byte(`
import { createNode, batchCommit } from "__mygo_bridge";
export function __mygo_mount() {
  createNode("Unknown", {});
  batchCommit();
  return 1;
}
`), nil)
	if err != nil {
		t.Fatal(err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	var gotErr error
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler: compiler, Module: mod, Dispatcher: disp, Applier: app,
		OnError: func(err error) { gotErr = err },
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatal(err)
	}
	disp.Drain()
	if gotErr == nil {
		t.Fatal("apply error not reported")
	}
	var re *protocol.RenderError
	if !errors.As(gotErr, &re) {
		t.Fatalf("err = %T (%v), want *RenderError", gotErr, gotErr)
	}
	if err := sess.Err(); !errors.As(err, &re) {
		t.Fatalf("Session.Err = %T %v", err, err)
	}
	_ = sess.Close()
	disp.Drain()
	<-sess.Done()
}

func TestSessionCloseFromJSCallbackRejected(t *testing.T) {
	compiler := runtime.NewCompiler()
	hostSrc := []byte(`
const host = globalThis["__test_close_host"];
delete globalThis["__test_close_host"];
export function tryClose() { return host.tryClose(); }
`)
	mod, err := compiler.Compile(context.Background(), "close.js", []byte(`
import { reportError } from "__mygo_bridge";
import { tryClose } from "host:close";
export function __mygo_mount() { return 1; }
export function __mygo_dispatch() {
  try { tryClose(); } catch (e) { reportError("caught:" + String(e.message || e), ""); }
}
export function trigger() { __mygo_dispatch(); }
`), map[string][]byte{"host:close": hostSrc})
	if err != nil {
		t.Fatal(err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	var sess *reconciler.Session
	var closeErr error
	sess, err = reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler: compiler, Module: mod, Dispatcher: disp, Applier: app,
		Modules: []runtime.HostModule{{
			Specifier: "host:close",
			Global:    "__test_close_host",
			Source:    hostSrc,
			Host: map[string]runtime.HostFunc{
				"tryClose": func(args []any) (any, error) {
					closeErr = sess.Close()
					return nil, closeErr
				},
			},
		}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatal(err)
	}
	disp.Drain()
	if _, err := sess.Script().Call(context.Background(), "trigger"); err != nil {
		t.Fatal(err)
	}
	var be *protocol.BridgeError
	if !errors.As(closeErr, &be) {
		t.Fatalf("Close from JS callback = %T %v, want BridgeError", closeErr, closeErr)
	}
	if sess.Err() == nil {
		t.Fatal("JS did not observe rejected close error")
	}
	// Session not closed; external Close still works.
	if err := sess.Close(); err != nil {
		t.Fatalf("external Close after rejected JS close: %v", err)
	}
	disp.Drain()
	<-sess.Done()
}
