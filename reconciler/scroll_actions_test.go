package reconciler_test

import (
	"context"
	"encoding/json"
	"math"
	"testing"
	"time"

	"mygotsx/reconciler"
	"mygotsx/runtime"
)

const scrollActionModule = `
import { createNode, scrollTo, scrollBy, scrollMetrics } from "__mygo_bridge";

export function __mygo_mount() {
  const root = createNode("ScrollView", {});
  return root;
}

export function callScrollTo() {
  scrollTo(1, { y: 40, animated: true, animation: { duration: 120, easing: "easeOut" } });
}
export function callScrollToEnd() {
  scrollTo(1, { x: "end" });
}
export function callScrollBy() {
  scrollBy(1, { x: 5, y: -10, animated: true });
}
export function callMetrics() {
  return scrollMetrics(1);
}
export function callBadCoord() {
  try {
    scrollTo(1, { y: "middle" });
    return "ok";
  } catch (err) {
    return "error";
  }
}
`

func TestSessionScrollNodeActions(t *testing.T) {
	compiler := runtime.NewCompiler()
	mod, err := compiler.Compile(context.Background(), "scroll-actions-test.js", []byte(scrollActionModule), nil)
	if err != nil {
		t.Fatalf("compile: %v", err)
	}
	actions := &fakeNodeActions{
		metrics: map[string]any{
			"offset":    map[string]any{"x": float64(1), "y": float64(20)},
			"maxOffset": map[string]any{"x": float64(0), "y": float64(80)},
			"viewport":  map[string]any{"width": float64(200), "height": float64(120)},
			"content":   map[string]any{"width": float64(200), "height": float64(200)},
			"edges": map[string]any{
				"top": true, "bottom": true, "left": false, "right": false,
				"atStart": false, "atEnd": false,
			},
			"scrolling": false,
		},
		metricsOK: true,
	}
	sess, err := reconciler.NewSession(context.Background(), reconciler.Options{
		Compiler:    compiler,
		Module:      mod,
		Dispatcher:  &fakeDispatcher{},
		Applier:     &fakeApplier{},
		NodeActions: actions,
		ExecTimeout: time.Second,
	})
	if err != nil {
		t.Fatalf("NewSession: %v", err)
	}
	defer sess.Close()
	if _, err := sess.Mount(context.Background()); err != nil {
		t.Fatalf("Mount: %v", err)
	}

	if _, err := sess.Script().Call(context.Background(), "callScrollTo"); err != nil {
		t.Fatalf("callScrollTo: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "callScrollToEnd"); err != nil {
		t.Fatalf("callScrollToEnd: %v", err)
	}
	if _, err := sess.Script().Call(context.Background(), "callScrollBy"); err != nil {
		t.Fatalf("callScrollBy: %v", err)
	}
	if res, err := sess.Script().Call(context.Background(), "callBadCoord"); err != nil || res != "error" {
		t.Fatalf("callBadCoord = %#v err=%v, want error result", res, err)
	}

	actions.mu.Lock()
	if len(actions.scrollTo) != 2 {
		actions.mu.Unlock()
		t.Fatalf("scrollTo calls = %+v", actions.scrollTo)
	}
	first := actions.scrollTo[0]
	if first.id != 1 || !math.IsNaN(float64(first.x)) || first.y != 40 || !first.animated {
		actions.mu.Unlock()
		t.Fatalf("scrollTo[0] = %+v", first)
	}
	if first.animation["duration"] != float64(120) {
		actions.mu.Unlock()
		t.Fatalf("scrollTo[0] animation = %+v", first.animation)
	}
	second := actions.scrollTo[1]
	if second.id != 1 || second.x != float32(math.MaxFloat32) || !math.IsNaN(float64(second.y)) || second.animated {
		actions.mu.Unlock()
		t.Fatalf("scrollTo[1] = %+v", second)
	}
	if len(actions.scrollBy) != 1 {
		actions.mu.Unlock()
		t.Fatalf("scrollBy calls = %+v", actions.scrollBy)
	}
	by := actions.scrollBy[0]
	if by.id != 1 || by.dx != 5 || by.dy != -10 || !by.animated {
		actions.mu.Unlock()
		t.Fatalf("scrollBy[0] = %+v", by)
	}
	if len(actions.metricsCalls) != 0 {
		actions.mu.Unlock()
		t.Fatalf("metrics unexpectedly queried before call")
	}
	actions.mu.Unlock()

	res, err := sess.Script().Call(context.Background(), "callMetrics")
	if err != nil {
		t.Fatalf("callMetrics: %v", err)
	}
	raw, ok := res.(string)
	if !ok {
		t.Fatalf("callMetrics = %#v", res)
	}
	var payload struct {
		Valid     bool `json:"valid"`
		Offset    struct{ X, Y float64 }
		Edges     struct{ Top, Bottom bool }
		Scrolling bool
	}
	if err := json.Unmarshal([]byte(raw), &payload); err != nil {
		t.Fatalf("callMetrics JSON: %v (%s)", err, raw)
	}
	if !payload.Valid || payload.Offset.Y != 20 || !payload.Edges.Top || !payload.Edges.Bottom || payload.Scrolling {
		t.Fatalf("callMetrics = %+v", payload)
	}
	actions.mu.Lock()
	defer actions.mu.Unlock()
	if len(actions.metricsCalls) != 1 || actions.metricsCalls[0] != 1 {
		t.Fatalf("metricsCalls = %+v", actions.metricsCalls)
	}
}
