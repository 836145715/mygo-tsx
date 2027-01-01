package mygo

// eventFrameSyncEligible reports whether a native node event uses the
// frame-synchronous delivery hook. schema/native/events.json marks discrete
// pointer/click and native control change events frameSync so onChange/filter
// and pointer state updates commit in the same frame; pointer moves, scroll
// and drag stay async so high-frequency input does not block the UI thread
// waiting for JS.
func eventFrameSyncEligible(event string, payload map[string]any) bool {
	if event == nativeEventPointer {
		if kind, _ := payload["kind"].(string); kind == "move" {
			return false
		}
	}
	for i := range nativeEventTable {
		if nativeEventTable[i].Name == event {
			return nativeEventTable[i].FrameSync
		}
	}
	return false
}
