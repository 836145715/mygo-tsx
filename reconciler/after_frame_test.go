package reconciler_test

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"mygotsx/protocol"
	"mygotsx/reconciler"
	"mygotsx/runtime"
)

type fakeFrameHost struct {
	mu       sync.Mutex
	requests int
}

func (f *fakeFrameHost) RequestAfterFrame() {
	f.mu.Lock()
	f.requests++
	f.mu.Unlock()
}

func (f *fakeFrameHost) Requests() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.requests
}

const afterFrameModule = `
import { subscribeAfterFrame, unsubscribeAfterFrame } from "__mygo_bridge";

const log = [];

export function __mygo_mount() { return 1; }

export function __mygo_dispatch(cbId, payloadJson) {
  log.push("cb:" + cbId + ":" + payloadJson);
  if (cbId === 5) subscribeAfterFrame(6);
  if (cbId === 9) throw new Error("after-frame-callback-boom");
}

export function subscribe(id) { subscribeAfterFrame(id); }
export function subscribeNoArg() { subscribeAfterFrame(); }
export function unsubscribe(id) { unsubscribeAfterFrame(id); }
export function unsubscribeNoArg() { unsubscribeAfterFrame(); }
export function snapshot() { return log.join("|"); }
`

type afterFrameSession struct {
	sess  *reconciler.Session
	frame *fakeFrameHost
	disp  *fakeDispatcher
	app   *fakeApplier
}

func newAfterFrameSession(t *testing.T, src string, execTimeout time.Duration) *afterFrameSession {
	t.Helper()
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "after-frame-test.js", []byte(src), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	frame := &fakeFrameHost{}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		ExecTimeout: execTimeout,
		FrameHost:   frame,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatalf("Mount: %v", err)
	}
	disp.Drain()
	return &afterFrameSession{sess: sess, frame: frame, disp: disp, app: app}
}

func (a *afterFrameSession) snapshot(t *testing.T) string {
	t.Helper()
	v, err := a.sess.Script().Call(context.Background(), "snapshot")
	if err != nil {
		t.Fatalf("snapshot: %v", err)
	}
	s, _ := v.(string)
	return s
}

func call(sess *reconciler.Session, name string, args ...any) error {
	_, err := sess.Script().Call(context.Background(), name, args...)
	return err
}

// TestAfterFrameOneShotOrderingAndCancel guards the one-shot afterNextFrame
// bridge delivery semantics: callbacks fire once in registration order from
// DispatchAfterFrame, duplicate ids are idempotent, cancels remove pending ids,
// and newly scheduled callbacks from a callback defer to the following frame.
func TestAfterFrameOneShotOrderingAndCancel(t *testing.T) {
	fx := newAfterFrameSession(t, afterFrameModule, time.Second)
	defer func() {
		_ = fx.sess.Close()
		fx.disp.Drain()
		<-fx.sess.Done()
	}()

	if ops, _ := fx.app.snapshot(); len(ops) != 0 {
		t.Fatalf("unexpected applier ops: %+v", ops)
	}
	if err := call(fx.sess, "subscribe", 1); err != nil {
		t.Fatalf("subscribe 1: %v", err)
	}
	if fx.frame.Requests() != 1 {
		t.Fatalf("frame requests after first subscribe = %d, want 1", fx.frame.Requests())
	}
	if fx.sess.PendingAfterFrames() != 1 {
		t.Fatalf("pending after subscribe 1 = %d, want 1", fx.sess.PendingAfterFrames())
	}
	// Duplicate subscription of the same id is idempotent and does not request
	// another frame.
	if err := call(fx.sess, "subscribe", 1); err != nil {
		t.Fatalf("duplicate subscribe 1: %v", err)
	}
	if fx.sess.PendingAfterFrames() != 1 || fx.frame.Requests() != 1 {
		t.Fatalf("duplicate subscribe mutated state: pending=%d requests=%d", fx.sess.PendingAfterFrames(), fx.frame.Requests())
	}
	// Additional distinct subscriptions join the same next frame.
	if err := call(fx.sess, "subscribe", 2); err != nil {
		t.Fatalf("subscribe 2: %v", err)
	}
	if fx.sess.PendingAfterFrames() != 2 || fx.frame.Requests() != 1 {
		t.Fatalf("second subscribe pending=%d requests=%d, want 2/1", fx.sess.PendingAfterFrames(), fx.frame.Requests())
	}
	// Unsubscribe removes only the requested id; unknown/duplicate cancels are safe.
	if err := call(fx.sess, "unsubscribe", 2); err != nil {
		t.Fatalf("unsubscribe 2: %v", err)
	}
	if err := call(fx.sess, "unsubscribe", 2); err != nil {
		t.Fatalf("duplicate unsubscribe 2: %v", err)
	}
	if err := call(fx.sess, "unsubscribe", 99); err != nil {
		t.Fatalf("unknown unsubscribe 99: %v", err)
	}
	if fx.sess.PendingAfterFrames() != 1 {
		t.Fatalf("pending after cancel = %d, want 1", fx.sess.PendingAfterFrames())
	}
	// Callback 5 schedules callback 6 while dispatching; callback 6 must wait
	// for the following frame.
	if err := call(fx.sess, "subscribe", 5); err != nil {
		t.Fatalf("subscribe 5: %v", err)
	}
	if !fx.sess.DispatchAfterFrame() {
		t.Fatal("DispatchAfterFrame returned false with pending callbacks")
	}
	if got := fx.snapshot(t); got != "cb:1:{}|cb:5:{}" {
		t.Fatalf("first frame log = %q, want cb:1:{}|cb:5:{}", got)
	}
	if fx.sess.PendingAfterFrames() != 1 {
		t.Fatalf("callback scheduled next subscription: pending = %d, want 1", fx.sess.PendingAfterFrames())
	}
	if fx.frame.Requests() != 2 {
		t.Fatalf("frame requests after resubscribe = %d, want 2", fx.frame.Requests())
	}
	if !fx.sess.DispatchAfterFrame() {
		t.Fatal("second DispatchAfterFrame returned false for callback 6")
	}
	if got := fx.snapshot(t); got != "cb:1:{}|cb:5:{}|cb:6:{}" {
		t.Fatalf("second frame log = %q", got)
	}
	if fx.sess.DispatchAfterFrame() {
		t.Fatal("DispatchAfterFrame returned true with no pending callbacks")
	}
	if fx.sess.PendingAfterFrames() != 0 {
		t.Fatalf("pending after drain = %d, want 0", fx.sess.PendingAfterFrames())
	}
	// Queueing after an idle frame requests a new frame again.
	if err := call(fx.sess, "subscribe", 7); err != nil {
		t.Fatalf("subscribe 7: %v", err)
	}
	if fx.frame.Requests() != 3 {
		t.Fatalf("frame requests after idle resubscribe = %d, want 3", fx.frame.Requests())
	}
	if err := call(fx.sess, "unsubscribe", 7); err != nil {
		t.Fatalf("unsubscribe 7: %v", err)
	}
	if fx.sess.DispatchAfterFrame() {
		t.Fatal("DispatchAfterFrame returned true after cancel")
	}
	if got := fx.snapshot(t); strings.Contains(got, "cb:7") {
		t.Fatalf("cancelled callback fired: %q", got)
	}
}

// TestAfterFrameInvalidArgumentsAndErrorIsolation checks invalid bridge
// arguments return structured BridgeErrors and a throwing callback does not
// prevent later callbacks from running.
func TestAfterFrameInvalidArgumentsAndErrorIsolation(t *testing.T) {
	fx := newAfterFrameSession(t, afterFrameModule, time.Second)
	defer func() {
		_ = fx.sess.Close()
		fx.disp.Drain()
		<-fx.sess.Done()
	}()

	cases := []struct {
		name string
		run  func() error
	}{
		{"subscribe missing", func() error { return call(fx.sess, "subscribeNoArg") }},
		{"subscribe zero", func() error { return call(fx.sess, "subscribe", 0) }},
		{"subscribe negative", func() error { return call(fx.sess, "subscribe", -1) }},
		{"subscribe string", func() error { return call(fx.sess, "subscribe", "bad") }},
		{"unsubscribe missing", func() error { return call(fx.sess, "unsubscribeNoArg") }},
		{"unsubscribe zero", func() error { return call(fx.sess, "unsubscribe", 0) }},
		{"unsubscribe string", func() error { return call(fx.sess, "unsubscribe", "bad") }},
	}
	for _, tc := range cases {
		err := tc.run()
		if err == nil {
			t.Fatalf("%s: expected BridgeError", tc.name)
		}
		var be *protocol.BridgeError
		if !errors.As(err, &be) {
			t.Fatalf("%s: error = %T (%v), want *BridgeError", tc.name, err, err)
		}
	}
	if fx.frame.Requests() != 0 || fx.sess.PendingAfterFrames() != 0 {
		t.Fatalf("invalid arguments queued work: requests=%d pending=%d", fx.frame.Requests(), fx.sess.PendingAfterFrames())
	}

	// A throwing callback is reported; the next callback still fires once.
	if err := call(fx.sess, "subscribe", 9); err != nil {
		t.Fatalf("subscribe 9: %v", err)
	}
	if err := call(fx.sess, "subscribe", 10); err != nil {
		t.Fatalf("subscribe 10: %v", err)
	}
	if !fx.sess.DispatchAfterFrame() {
		t.Fatal("DispatchAfterFrame returned false")
	}
	sessErr := fx.sess.Err()
	if sessErr == nil {
		t.Fatal("throwing after-frame callback did not record a Session error")
	}
	var re *protocol.RuntimeError
	if !errors.As(sessErr, &re) || !strings.Contains(sessErr.Error(), "after-frame-callback-boom") {
		t.Fatalf("Session.Err = %T (%v), want RuntimeError after-frame-callback-boom", sessErr, sessErr)
	}
	if got := fx.snapshot(t); got != "cb:9:{}|cb:10:{}" {
		t.Fatalf("callback isolation log = %q", got)
	}
}

// TestAfterFrameCloseClearsPendingAndRejectsDelivery verifies pending
// callbacks are cleared on Close and DispatchAfterFrame is safe afterwards.
func TestAfterFrameCloseClearsPendingAndRejectsDelivery(t *testing.T) {
	fx := newAfterFrameSession(t, afterFrameModule, time.Second)
	if err := call(fx.sess, "subscribe", 1); err != nil {
		t.Fatalf("subscribe 1: %v", err)
	}
	if fx.sess.PendingAfterFrames() != 1 {
		t.Fatalf("pending before close = %d, want 1", fx.sess.PendingAfterFrames())
	}
	if err := fx.sess.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	if fx.sess.PendingAfterFrames() != 0 {
		t.Fatalf("pending after close = %d, want 0", fx.sess.PendingAfterFrames())
	}
	if fx.sess.DispatchAfterFrame() {
		t.Fatal("DispatchAfterFrame after Close returned true")
	}
	fx.disp.Drain()
	select {
	case <-fx.sess.Done():
	case <-time.After(time.Second):
		t.Fatal("Done not closed after UI drain")
	}
}
