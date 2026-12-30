package reconciler_test

import (
	"context"
	"sync"
	"testing"
	"time"

	"mygotsx/reconciler"
	"mygotsx/runtime"
)

type fakeNodeActions struct {
	mu        sync.Mutex
	focus     []focusCall
	setChange []uint32
}

type focusCall struct {
	id                                  uint32
	preventScroll, focusVisible, noRing bool
}

func (a *fakeNodeActions) FocusNode(nodeID uint32, preventScroll, focusVisible, noRing bool) {
	a.mu.Lock()
	a.focus = append(a.focus, focusCall{nodeID, preventScroll, focusVisible, noRing})
	a.mu.Unlock()
}

func (a *fakeNodeActions) SetChangedNode(nodeID uint32) {
	a.mu.Lock()
	a.setChange = append(a.setChange, nodeID)
	a.mu.Unlock()
}

func (a *fakeNodeActions) snapshot() ([]focusCall, []uint32) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return append([]focusCall(nil), a.focus...), append([]uint32(nil), a.setChange...)
}

const actionSessionModule = `
import { createNode, addEvent, batchCommit, focusNode, setChangedNode } from "__mygo_bridge";

export function __mygo_mount() {
  const root = createNode("Box", {});
  addEvent(root, "keydown", 7);
  batchCommit();
  return root;
}

export function __mygo_dispatch(cbId, payloadJson) {
  const payload = JSON.parse(payloadJson);
  if (cbId !== 7) return undefined;
  return payload.key === "space";
}

export function callFocus() { focusNode(1, { preventScroll: true, focusVisible: true, noRing: false }); }
export function callSetChanged() { setChangedNode(1); }
`

func TestSessionDispatchEventResultAndNodeActions(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "actions-test.js", []byte(actionSessionModule), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	disp := &fakeDispatcher{}
	app := &fakeApplier{}
	actions := &fakeNodeActions{}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  disp,
		Applier:     app,
		NodeActions: actions,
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
	if rootID != 1 {
		t.Fatalf("rootID = %d, want 1", rootID)
	}

	// Synchronous dispatch returns the JS result for key consumption.
	if got := sess.DispatchEventResult(rootID, "keydown", map[string]any{"type": "keydown", "key": "space"}); got != true {
		t.Fatalf("DispatchEventResult(space) = %#v, want true", got)
	}
	if got := sess.DispatchEventResult(rootID, "keydown", map[string]any{"type": "keydown", "key": "a"}); got != false {
		t.Fatalf("DispatchEventResult(a) = %#v, want false", got)
	}
	if got := sess.DispatchEventResult(rootID, "pointer", map[string]any{"type": "pointer"}); got != nil {
		t.Fatalf("DispatchEventResult(unregistered) = %#v, want nil", got)
	}

	// Bridge host functions forward to NodeActions with parsed options.
	if _, err := sess.Script().Call(context.Background(), "callFocus"); err != nil {
		t.Fatalf("callFocus: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "callSetChanged"); err != nil {
		t.Fatalf("callSetChanged: %v", err)
	}
	focus, changed := actions.snapshot()
	if len(focus) != 1 || focus[0] != (focusCall{1, true, true, false}) {
		t.Fatalf("focus actions = %+v", focus)
	}
	if len(changed) != 1 || changed[0] != 1 {
		t.Fatalf("setChanged actions = %+v", changed)
	}
}
