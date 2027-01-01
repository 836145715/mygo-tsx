package reconciler_test

import (
	"context"
	"encoding/json"
	"sync"
	"testing"
	"time"

	"mygotsx/reconciler"
	"mygotsx/runtime"
)

type fakeNodeActions struct {
	mu           sync.Mutex
	focus        []focusCall
	setChange    []uint32
	bounds       []uint32
	scroll       []scrollCall
	setActive    []activeDescendantCall
	scrollTo     []scrollToCall
	scrollBy     []scrollByCall
	metrics      map[string]any
	metricsOK    bool
	metricsCalls []uint32
	measureCalls []measureCall
	inputOps     []inputOp
}

type measureCall struct {
	text     string
	style    map[string]any
	maxWidth float32
}

type inputOp struct {
	kind       string
	id         uint32
	start, end int
	text       string
}

type scrollToCall struct {
	id        uint32
	x, y      float32
	animated  bool
	animation map[string]any
}

type scrollByCall struct {
	id        uint32
	dx, dy    float32
	animated  bool
	animation map[string]any
}

type focusCall struct {
	id                                  uint32
	preventScroll, focusVisible, noRing bool
}

type scrollCall struct {
	id               uint32
	align            string
	nearestContainer bool
	animation        map[string]any
}

type activeDescendantCall struct {
	nodeID, targetID uint32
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

func (a *fakeNodeActions) SetActiveDescendantNode(nodeID, targetID uint32) {
	a.mu.Lock()
	a.setActive = append(a.setActive, activeDescendantCall{nodeID, targetID})
	a.mu.Unlock()
}

func (a *fakeNodeActions) BoundsNode(nodeID uint32) (x, y, width, height float64, ok bool) {
	a.mu.Lock()
	a.bounds = append(a.bounds, nodeID)
	a.mu.Unlock()
	if nodeID == 1 {
		return 10, 20, 30, 40, true
	}
	return 0, 0, 0, 0, false
}

func (a *fakeNodeActions) ScrollIntoViewNode(nodeID uint32, align string, nearestContainer bool, animation map[string]any) error {
	a.mu.Lock()
	a.scroll = append(a.scroll, scrollCall{nodeID, align, nearestContainer, animation})
	a.mu.Unlock()
	return nil
}

func (a *fakeNodeActions) ScrollToNode(nodeID uint32, x, y float32, animated bool, animation map[string]any) error {
	a.mu.Lock()
	a.scrollTo = append(a.scrollTo, scrollToCall{nodeID, x, y, animated, animation})
	a.mu.Unlock()
	return nil
}

func (a *fakeNodeActions) ScrollByNode(nodeID uint32, dx, dy float32, animated bool, animation map[string]any) error {
	a.mu.Lock()
	a.scrollBy = append(a.scrollBy, scrollByCall{nodeID, dx, dy, animated, animation})
	a.mu.Unlock()
	return nil
}

func (a *fakeNodeActions) ScrollMetricsNode(nodeID uint32) (map[string]any, bool) {
	a.mu.Lock()
	a.metricsCalls = append(a.metricsCalls, nodeID)
	m := a.metrics
	ok := a.metricsOK
	a.mu.Unlock()
	return m, ok
}

func (a *fakeNodeActions) MeasureText(text string, style map[string]any, maxWidth float32) (map[string]any, error) {
	a.mu.Lock()
	a.measureCalls = append(a.measureCalls, measureCall{text: text, style: style, maxWidth: maxWidth})
	a.mu.Unlock()
	return map[string]any{
		"width": float64(maxWidth), "height": float64(10), "lineCount": 1,
		"truncated": false, "lines": []any{},
	}, nil
}

func (a *fakeNodeActions) InputSelectionNode(nodeID uint32) (start, end int, ok bool) {
	if nodeID == 1 {
		return 2, 4, true
	}
	return 0, 0, false
}

func (a *fakeNodeActions) SetInputSelectionNode(nodeID uint32, start, end int) {
	a.mu.Lock()
	a.inputOps = append(a.inputOps, inputOp{kind: "set", id: nodeID, start: start, end: end})
	a.mu.Unlock()
}

func (a *fakeNodeActions) SelectAllInputNode(nodeID uint32) {
	a.mu.Lock()
	a.inputOps = append(a.inputOps, inputOp{kind: "all", id: nodeID})
	a.mu.Unlock()
}

func (a *fakeNodeActions) ReplaceInputTextNode(nodeID uint32, start, end int, text string) {
	a.mu.Lock()
	a.inputOps = append(a.inputOps, inputOp{kind: "replace", id: nodeID, start: start, end: end, text: text})
	a.mu.Unlock()
}

func (a *fakeNodeActions) InsertInputTextNode(nodeID uint32, text string) {
	a.mu.Lock()
	a.inputOps = append(a.inputOps, inputOp{kind: "insert", id: nodeID, text: text})
	a.mu.Unlock()
}

func (a *fakeNodeActions) snapshot() ([]focusCall, []uint32) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return append([]focusCall(nil), a.focus...), append([]uint32(nil), a.setChange...)
}

func (a *fakeNodeActions) snapshotScroll() ([]uint32, []scrollCall) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return append([]uint32(nil), a.bounds...), append([]scrollCall(nil), a.scroll...)
}

const actionSessionModule = `
import { createNode, addEvent, batchCommit, focusNode, setChangedNode, setActiveDescendantNode, nodeBounds, scrollIntoView } from "__mygo_bridge";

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
export function callSetActiveDescendant() { setActiveDescendantNode(1, 2); setActiveDescendantNode(1, 0); }
export function callBounds() { return nodeBounds(1); }
export function callBoundsMissing() { return nodeBounds(2); }
export function callScroll() {
  scrollIntoView(1, { align: "center", nearestContainer: true, animation: { duration: 120, easing: "easeOut" } });
}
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
	if _, err := sess.Script().Call(context.Background(), "callSetActiveDescendant"); err != nil {
		t.Fatalf("callSetActiveDescendant: %v", err)
	}
	focus, changed := actions.snapshot()
	if len(focus) != 1 || focus[0] != (focusCall{1, true, true, false}) {
		t.Fatalf("focus actions = %+v", focus)
	}
	if len(changed) != 1 || changed[0] != 1 {
		t.Fatalf("setChanged actions = %+v", changed)
	}
	actions.mu.Lock()
	activeCalls := append([]activeDescendantCall(nil), actions.setActive...)
	actions.mu.Unlock()
	if len(activeCalls) != 2 || activeCalls[0] != (activeDescendantCall{1, 2}) || activeCalls[1] != (activeDescendantCall{1, 0}) {
		t.Fatalf("setActiveDescendant actions = %+v", activeCalls)
	}
	boundsRes, err := sess.Script().Call(context.Background(), "callBounds")
	if err != nil {
		t.Fatalf("callBounds: %v", err)
	}
	var boundsJSON struct {
		X      float64 `json:"x"`
		Y      float64 `json:"y"`
		Width  float64 `json:"width"`
		Height float64 `json:"height"`
		Valid  bool    `json:"valid"`
	}
	if raw, ok := boundsRes.(string); !ok || json.Unmarshal([]byte(raw), &boundsJSON) != nil {
		t.Fatalf("callBounds = %#v", boundsRes)
	}
	if boundsJSON != (struct {
		X      float64 `json:"x"`
		Y      float64 `json:"y"`
		Width  float64 `json:"width"`
		Height float64 `json:"height"`
		Valid  bool    `json:"valid"`
	}{10, 20, 30, 40, true}) {
		t.Fatalf("callBounds = %+v", boundsJSON)
	}
	if _, err := sess.Script().Call(context.Background(), "callBoundsMissing"); err != nil {
		t.Fatalf("callBoundsMissing: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "callScroll"); err != nil {
		t.Fatalf("callScroll: %v", err)
	}
	boundsIDs, scrolls := actions.snapshotScroll()
	if len(boundsIDs) != 2 || boundsIDs[0] != 1 || boundsIDs[1] != 2 {
		t.Fatalf("bounds actions = %+v", boundsIDs)
	}
	if len(scrolls) != 1 || scrolls[0].id != 1 || scrolls[0].align != "center" || !scrolls[0].nearestContainer {
		t.Fatalf("scroll actions = %+v", scrolls)
	}
	if scrolls[0].animation["duration"] != float64(120) {
		t.Fatalf("scroll animation = %+v", scrolls[0].animation)
	}
}
