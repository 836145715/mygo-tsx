package mygo

// eventFrameSyncEligible reports whether a native node event uses the
// frame-synchronous delivery hook. schema/native/events.json marks discrete
// pointer/click events frameSync so pointer state updates commit in the same
// frame. Native text-edit controls (Input/TextArea, OneTimeCodeInput,
// ComboboxBase) and RadioGroup deliver "change" frame-synchronously so their
// JS onChange/filter/selection state commits before the next frame like the
// native controls do, while other control change events (Switch, Slider,
// Select, Split, ...) stay async. Pointer moves, scroll and drag stay async so
// high-frequency input does not block the UI thread waiting for JS.
func eventFrameSyncEligible(nodeType, event string, payload map[string]any) bool {
	if event == nativeEventChange {
		// Overlay-family open changes driven by native hover/focus timers must
		// reach JS before the next frame so trigger ARIA state and controlled
		// open props commit with the same frame as the panel.
		if nodeType == "Overlay" || nodeType == "Popover" || nodeType == "PopoverBase" {
			return true
		}
		return isTextEditNodeType(nodeType) || nodeType == "RadioGroup"
	}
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

// isTextEditNodeType reports whether a host node owns native text editing
// where onChange drives controlled text/filter/popup state synchronously.
func isTextEditNodeType(nodeType string) bool {
	switch nodeType {
	case "Input", "OneTimeCodeInput", "ComboboxBase":
		return true
	}
	return false
}
