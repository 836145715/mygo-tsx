package mygo

import (
	"fmt"
)

func (a *Adapter) applyPrimitiveProp(rec *NodeRecord, key string, value any, rev uint64, fail func(string) error) (bool, error) {
	switch key {
	case "text":
		if rec.Type == "Input" {
			return true, a.applyPropRev(rec, "value", value, rev)
		}
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.text().Set(str)
		return true, nil
	case "label":
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.label().Set(str)
		return true, nil
	case "placeholder":
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.placeholder().Set(str)
		return true, nil
	case "disabled":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.disabled().Set(b)
		a.maybeRebuildForBinding(rec, "disabled")
		return true, nil
	case "hidden":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.hidden().Set(b)
		a.maybeRebuildForBinding(rec, "hidden")
		return true, nil
	case "role":
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected role string, got %T", value))
		}
		if _, ok := parseAccessRole(str); !ok {
			return true, fail(fmt.Sprintf("unknown role %q", str))
		}
		return true, nil
	case "mixed":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.mixed().Set(b)
		return true, nil
	case "accessSelected":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessSel().Set(b)
		return true, nil
	case "accessExpanded":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessExp().Set(b)
		return true, nil
	case "accessHidden":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessHide().Set(b)
		return true, nil
	case "focusable", "group":
		if _, ok := value.(bool); !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		return true, nil
	case "focusGroup":
		str, ok := value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			return true, fail("focusGroup expects horizontal or vertical")
		}
		return true, nil
	case "value":
		switch rec.Type {
		case "Input", "ComboboxBase":
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.value().Set(str)
			return true, nil
		case "Progress":
			f, ok := propFloatAny(value)
			if !ok {
				return true, fail(fmt.Sprintf("expected number, got %T", value))
			}
			rec.lastNum = f
			rec.num().Set(f)
			return true, nil
		case "Select":
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.selected().Set(str)
			return true, nil
		case "Toggle", "Checkbox", "Switch":
			b, ok := value.(bool)
			if !ok {
				return true, fail(fmt.Sprintf("expected boolean, got %T", value))
			}
			rec.lastChecked = b
			rec.checked().Set(b)
			return true, nil
		case "RadioGroup":
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.value().Set(str)
			return true, nil
		case "RadioBase":
			if _, ok := value.(string); !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			return true, nil
		case "Slider":
			f, ok := propFloatAny(value)
			if !ok {
				return true, fail(fmt.Sprintf("expected number, got %T", value))
			}
			rec.lastNum = f
			rec.num().Set(f)
			return true, nil
		default:
			return true, fail("value prop is not supported on this component")
		}
	case "min", "max", "step":
		if rec.Type != "Slider" {
			return true, fail(key + " prop is only supported on Slider")
		}
		f, ok := propFloatAny(value)
		if !ok {
			return true, fail(fmt.Sprintf("expected number, got %T", value))
		}
		sig := a.propSignal(rec, key)
		sig.Set(f)
		return true, nil
	case "password", "multiline", "search", "readOnly":
		if rec.Type != "Input" {
			return true, fail(key + " prop is only supported on Input")
		}
		if _, ok := value.(bool); !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		a.propSignal(rec, key).Set(value)
		return true, nil
	case "maxLength":
		if rec.Type != "Input" {
			return true, fail(key + " prop is only supported on Input")
		}
		f, ok := propFloatAny(value)
		if !ok || f < 0 || f != float64(int(f)) {
			return true, fail(fmt.Sprintf("expected non-negative integer, got %v", value))
		}
		a.propSignal(rec, key).Set(value)
		return true, nil
	case "checked":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.lastChecked = b
		rec.checked().Set(b)
		return true, nil
	case "open":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.lastOpen = b
		rec.open().Set(b)
		return true, nil
	case "selected":
		switch rec.Type {
		case "Tabs", "TabsBase":
			f, ok := propFloatAny(value)
			if !ok {
				return true, fail(fmt.Sprintf("expected number, got %T", value))
			}
			i := int(f)
			rec.lastIndex = i
			rec.index().Set(i)
			return true, nil
		default:
			str, ok := value.(string)
			if !ok {
				return true, fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.selected().Set(str)
			return true, nil
		}
	case "size":
		f, ok := propFloatAny(value)
		if !ok {
			return true, fail(fmt.Sprintf("expected number, got %T", value))
		}
		rec.lastSize = float32(f)
		rec.size().Set(float32(f))
		return true, nil
	default:
		return false, nil
	}
}
