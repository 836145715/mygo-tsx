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

	for _, event := range []string{"click", "pointer", "pointerenter", "pointerleave", "press"} {
		a.dispatchEvent(rec, event, map[string]any{"type": event})
	}
	// Pointer moves, scroll and drag keep the high-frequency async path, as do
	// pointermove, change on non-text nodes and other non-frameSync events.
	a.dispatchEvent(rec, "pointer", map[string]any{"type": "pointer", "kind": "move"})
	a.dispatchEvent(rec, "pointermove", map[string]any{"type": "pointer", "kind": "move"})
	a.dispatchEvent(rec, "scroll", map[string]any{"type": "scroll"})
	a.dispatchEvent(rec, "dragging", map[string]any{"type": "dragging"})
	a.dispatchEvent(rec, "change", map[string]any{"type": "change"})
	a.dispatchEvent(rec, "pointerstate", map[string]any{"type": "pointerstate"})

	wantSync := []string{"click", "pointer", "pointerenter", "pointerleave", "press"}
	if len(syncEvents) != len(wantSync) {
		t.Fatalf("frameSync events = %v, want %v", syncEvents, wantSync)
	}
	for i := range wantSync {
		if syncEvents[i] != wantSync[i] {
			t.Fatalf("frameSync events = %v, want %v", syncEvents, wantSync)
		}
	}
	wantAsync := []string{"pointer", "pointermove", "scroll", "dragging", "change", "pointerstate"}
	if len(asyncEvents) != len(wantAsync) {
		t.Fatalf("async events = %v, want %v", asyncEvents, wantAsync)
	}
	for i := range wantAsync {
		if asyncEvents[i] != wantAsync[i] {
			t.Fatalf("async events = %v, want %v", asyncEvents, wantAsync)
		}
	}
}

func TestNativeChangeFrameSyncPolicy(t *testing.T) {
	cases := []struct {
		typ      string
		wantSync bool
	}{
		{"Input", true},
		{"OneTimeCodeInput", true},
		{"ComboboxBase", true},
		{"RadioGroup", false},
		{"Box", false},
		{"Switch", false},
		{"Checkbox", false},
		{"Toggle", false},
		{"Select", false},
		{"Slider", false},
		{"RangeSlider", false},
		{"Split", false},
	}
	for _, tc := range cases {
		t.Run(tc.typ, func(t *testing.T) {
			a := NewAdapter(Options{DevMode: true})
			rec := newRecord(1, tc.typ, a.gen.Load())
			rec.events = map[string]uint32{nativeEventChange: 7}
			var syncCount, asyncCount int
			a.onEventFrameSync = func(_ uint32, event string, _ map[string]any) {
				if event != nativeEventChange {
					t.Fatalf("frameSync event = %q, want change", event)
				}
				syncCount++
			}
			a.onEvent = func(_ uint32, event string, _ map[string]any) {
				if event != nativeEventChange {
					t.Fatalf("async event = %q, want change", event)
				}
				asyncCount++
			}
			a.dispatchEvent(rec, nativeEventChange, map[string]any{"type": "change", "target": rec.ID})
			if tc.wantSync {
				if syncCount != 1 || asyncCount != 0 {
					t.Fatalf("%s change delivery sync=%d async=%d, want 1/0", tc.typ, syncCount, asyncCount)
				}
			} else if syncCount != 0 || asyncCount != 1 {
				t.Fatalf("%s change delivery sync=%d async=%d, want 0/1", tc.typ, syncCount, asyncCount)
			}
		})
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
