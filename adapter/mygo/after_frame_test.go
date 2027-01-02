package mygo

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// TestAdapterAfterFrameHookRepaintRequestsFrame verifies the adapter's native
// ui.AfterFrame hook fires after presented frames and RequestAfterFrame wakes
// a window at rest so one-shot callbacks can run on the next frame.
func TestAdapterAfterFrameHookRepaintRequestsFrame(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Box", map[string]any{"label": "root-box"}),
		insertChildOp(1, 2),
	)
	var calls int
	a.SetOnAfterFrame(func() { calls++ })
	tt := ui.NewTester(func() { a.Render() }, 200, 120)
	defer tt.Close()

	if calls < 1 {
		t.Fatalf("after-frame hook calls after initial frame = %d, want >=1", calls)
	}
	// At rest a plain Frame does not present; requesting one repaints the root
	// so the next Frame presents and the hook runs.
	tt.Frame()
	base := calls
	if base < 1 {
		t.Fatal("unexpected after-frame baseline")
	}
	a.RequestAfterFrame()
	tt.Frame()
	if calls <= base {
		t.Fatalf("after-frame hook calls after RequestAfterFrame = %d, want > %d", calls, base)
	}
	// Requesting from the UI thread before a frame only presents once.
	before := calls
	a.RequestAfterFrame()
	a.RequestAfterFrame()
	tt.Frame()
	if calls != before+1 {
		t.Fatalf("multiple requests produced %d hook calls, want 1", calls-before)
	}
}
