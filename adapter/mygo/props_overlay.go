package mygo

import (
	"fmt"
)

func (a *Adapter) applyOverlayProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "anchor":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" {
			return true, fail(key + " prop is only supported on Popover/Menu")
		}
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.anchor().Set(str)
		return true, nil
	case "placement", "align", "offset":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" {
			return true, fail(key + " prop is only supported on Popover/Menu")
		}
		if key == "align" || key == "placement" {
			if _, ok := value.(string); !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
		}
		if key == "offset" {
			if _, ok := propFloatAny(value); !ok {
				return true, fail(fmt.Sprintf("expected number, got %T", value))
			}
		}
		return true, nil
	case "orientation":
		str, ok := value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			return true, fail("orientation expects horizontal or vertical")
		}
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
