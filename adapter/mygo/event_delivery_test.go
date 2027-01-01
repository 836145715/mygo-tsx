package mygo

import "testing"

func TestEventFrameSyncDeliveryRouting(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(1, "Box", a.gen.Load())
	rec.events = map[string]uint32{
		"click":        7,
		"pointer":      8,
		"pointerenter": 9,
		"pointerleave": 10,
		"pointermove":  11,
		"press":        12,
		"pointerstate": 13,
		"change":       14,
		"scroll":       15,
		"dragging":     16,
	}
	var syncEvents, asyncEvents []string
	a.onEventFrameSync = func(_ uint32, event string, _ map[string]any) {
		syncEvents = append(syncEvents, event)
	}
	a.onEvent = func(_ uint32, event string, _ map[string]any) {
		asyncEvents = append(asyncEvents, event)
	}

	for _, event := range []string{"click", "pointer", "pointerenter", "pointerleave", "press", "change"} {
		a.dispatchEvent(rec, event, map[string]any{"type": event})
	}
	// Pointer moves, scroll and drag keep the high-frequency async path, as do
	// pointermove and non-frameSync events.
	a.dispatchEvent(rec, "pointer", map[string]any{"type": "pointer", "kind": "move"})
	a.dispatchEvent(rec, "pointermove", map[string]any{"type": "pointer", "kind": "move"})
	a.dispatchEvent(rec, "scroll", map[string]any{"type": "scroll"})
	a.dispatchEvent(rec, "dragging", map[string]any{"type": "dragging"})
	a.dispatchEvent(rec, "pointerstate", map[string]any{"type": "pointerstate"})

	wantSync := []string{"click", "pointer", "pointerenter", "pointerleave", "press", "change"}
	if len(syncEvents) != len(wantSync) {
		t.Fatalf("frameSync events = %v, want %v", syncEvents, wantSync)
	}
	for i := range wantSync {
		if syncEvents[i] != wantSync[i] {
			t.Fatalf("frameSync events = %v, want %v", syncEvents, wantSync)
		}
	}
	wantAsync := []string{"pointer", "pointermove", "scroll", "dragging", "pointerstate"}
	if len(asyncEvents) != len(wantAsync) {
		t.Fatalf("async events = %v, want %v", asyncEvents, wantAsync)
	}
	for i := range wantAsync {
		if asyncEvents[i] != wantAsync[i] {
			t.Fatalf("async events = %v, want %v", asyncEvents, wantAsync)
		}
	}
}

func TestEventFrameSyncFallsBackToAsyncHook(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(1, "Box", a.gen.Load())
	rec.events = map[string]uint32{"click": 7}
	var got string
	a.onEvent = func(_ uint32, event string, _ map[string]any) { got = event }
	a.dispatchEvent(rec, "click", map[string]any{"type": "click"})
	if got != "click" {
		t.Fatalf("fallback click event = %q, want click", got)
	}
}
