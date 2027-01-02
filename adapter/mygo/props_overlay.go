package mygo

import (
	"fmt"
	"math"
	"reflect"
	"strings"
)

func isOverlayHostType(typ string) bool {
	return typ == "Popover" || typ == "PopoverBase" || typ == "Overlay"
}

func isOverlayOrDialogType(typ string) bool {
	return isOverlayHostType(typ) || typ == "DialogBase" || typ == "Portal"
}

// storeOverlayProp keeps a build-time overlay option in the node's prop signal
// and schedules a root rebuild when a reactive option changes after build.
func (a *Adapter) storeOverlayProp(rec *NodeRecord, key string, value any) {
	sig := a.propSignal(rec, key)
	old := sig.Peek()
	changed := !reflect.DeepEqual(old, value)
	sig.Set(value)
	if changed && rec.built && !rec.disposed {
		a.epoch.Set(a.epoch.Peek() + 1)
	}
}

func (a *Adapter) applyOverlayProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "anchor":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" && rec.Type != "Overlay" {
			return true, fail(key + " prop is only supported on Popover/PopoverBase/Overlay/Menu")
		}
		if str, ok := value.(string); ok {
			rec.anchor().Set(str)
			return true, nil
		}
		if rec.Type == "Menu" {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		if _, err := decodeNodeRefID(value); err != nil {
			return true, fail("anchor: " + err.Error())
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "placement", "align", "offset":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Overlay" && rec.Type != "Menu" {
			return true, fail(key + " prop is only supported on Popover/PopoverBase/Overlay/Menu")
		}
		switch key {
		case "placement":
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			switch strings.ToLower(str) {
			case "top", "bottom", "left", "right":
			default:
				return true, fail(fmt.Sprintf("unknown placement %q (want top, bottom, left or right)", str))
			}
		case "align":
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			switch strings.ToLower(str) {
			case "start", "center", "end":
			default:
				return true, fail(fmt.Sprintf("unknown align %q (want start, center or end)", str))
			}
		case "offset":
			f, ok := propFloatAny(value)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
				return true, fail(fmt.Sprintf("expected finite number, got %T", value))
			}
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "edgeMargin":
		if !isOverlayHostType(rec.Type) {
			return true, fail("edgeMargin is only supported on Overlay/Popover/PopoverBase")
		}
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			return true, fail(fmt.Sprintf("edgeMargin expects a finite number, got %T", value))
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "matchWidth", "swallowOutside":
		if !isOverlayHostType(rec.Type) {
			return true, fail(key + " is only supported on Overlay/Popover/PopoverBase")
		}
		if _, ok := value.(bool); !ok {
			return true, fail(fmt.Sprintf("%s expects a boolean, got %T", key, value))
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "arrow":
		if !isOverlayHostType(rec.Type) {
			return true, fail("arrow is only supported on Overlay/Popover/PopoverBase")
		}
		if _, err := parseOverlayArrow(value); err != nil {
			return true, fail("arrow: " + err.Error())
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "triggerMode":
		if !isOverlayHostType(rec.Type) {
			return true, fail("triggerMode is only supported on Overlay/Popover/PopoverBase")
		}
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		switch strings.ToLower(str) {
		case "click", "hover", "manual":
		default:
			return true, fail(fmt.Sprintf("unknown triggerMode %q (want click, hover or manual)", str))
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "hoverDelay", "leaveDelay":
		if !isOverlayHostType(rec.Type) {
			return true, fail(key + " is only supported on Overlay/Popover/PopoverBase")
		}
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
			return true, fail(fmt.Sprintf("%s expects a non-negative finite number, got %T", key, value))
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "safeHoverArea":
		if !isOverlayHostType(rec.Type) {
			return true, fail("safeHoverArea is only supported on Overlay/Popover/PopoverBase")
		}
		switch x := value.(type) {
		case bool:
		default:
			f, ok := propFloatAny(x)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
				return true, fail(fmt.Sprintf("safeHoverArea expects a boolean or non-negative number, got %T", value))
			}
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "closeOnScroll", "closeOnResize", "modal", "focusTrap", "autoFocus", "dismissOnEscape", "dismissOnOutside":
		if !isOverlayOrDialogType(rec.Type) {
			return true, fail(key + " is only supported on Overlay/Popover/DialogBase/Portal")
		}
		if _, ok := value.(bool); !ok {
			return true, fail(fmt.Sprintf("%s expects a boolean, got %T", key, value))
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "backdrop":
		if !isOverlayOrDialogType(rec.Type) {
			return true, fail("backdrop is only supported on Overlay/Popover/DialogBase/Portal")
		}
		switch x := value.(type) {
		case bool:
		case string:
			if _, err := resolveColor(x); err != nil {
				return true, fail("backdrop: " + err.Error())
			}
		default:
			return true, fail(fmt.Sprintf("backdrop expects a boolean or color string, got %T", value))
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "motion":
		if rec.Type == "Presence" {
			if _, err := parseDrawMotion(value); err != nil {
				return true, fail("motion: " + err.Error())
			}
			a.propSignal(rec, key).Set(value)
			if rec.built {
				a.epoch.Set(a.epoch.Peek() + 1)
			}
			return true, nil
		}
		if !isOverlayOrDialogType(rec.Type) {
			return true, fail("motion is only supported on Overlay/Popover/DialogBase")
		}
		if _, err := compileOverlayMotion(value); err != nil {
			return true, fail("motion: " + err.Error())
		}
		a.storeOverlayProp(rec, key, value)
		return true, nil
	case "vertical", "percent":
		if rec.Type != "Split" {
			return true, fail(key + " prop is only supported on Split")
		}
		if key == "percent" {
			if _, ok := value.(bool); !ok {
				return true, fail(fmt.Sprintf("expected boolean, got %T", value))
			}
		}
		return true, nil
	case "keepScrollbars":
		if rec.Type != "ScrollView" {
			return true, fail("keepScrollbars is only supported on ScrollView")
		}
		if _, ok := value.(bool); !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		return true, nil
	case "scrollbar":
		if rec.Type != "ScrollView" {
			return true, fail("scrollbar is only supported on ScrollView")
		}
		if _, ok := parseScrollbarStyle(value); !ok {
			return true, fail("scrollbar expects an object")
		}
		return true, nil
	case "rowHeight":
		if rec.Type != "List" {
			return true, fail("rowHeight is only supported on List")
		}
		if _, ok := propFloatAny(value); !ok {
			return true, fail(fmt.Sprintf("expected number, got %T", value))
		}
		return true, nil
	case "key", "keyName", "hotkey", "mods":
		if rec.Type != "Shortcut" {
			return true, fail(key + " prop is only supported on Shortcut")
		}
		if key == "mods" {
			if _, ok := value.([]any); !ok {
				if _, ok := value.(string); !ok {
					return true, fail(fmt.Sprintf("expected string array, got %T", value))
				}
			}
		} else if _, ok := value.(string); !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		return true, nil
	case "message", "title", "description", "type", "id":
		if rec.Type != "Toast" {
			return true, fail(key + " prop is only supported on Toast")
		}
		if _, ok := value.(string); !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		return true, nil
	case "timeout":
		if rec.Type != "Toast" {
			return true, fail("timeout prop is only supported on Toast")
		}
		if _, ok := propFloatAny(value); !ok {
			return true, fail(fmt.Sprintf("expected number, got %T", value))
		}
		return true, nil
	default:
		return false, nil
	}
}
