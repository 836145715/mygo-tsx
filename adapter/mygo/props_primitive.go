package mygo

import (
	"fmt"
	"math"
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
		if rec.numeric != nil {
			rec.numeric.setTarget(str)
		}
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
	case "value":
		switch rec.Type {
		case "Input", "OneTimeCodeInput", "ComboboxBase":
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
		case "RangeSlider":
			v, err := decodeSliderInterval(value)
			if err != nil {
				return true, fail(err.Error())
			}
			a.propSignal(rec, key).Set(v)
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
		if rec.Type != "Slider" && rec.Type != "RangeSlider" {
			return true, fail(key + " prop is only supported on sliders")
		}
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || (key == "step" && f < 0) {
			return true, fail(key + " expects a finite number (step must be nonnegative)")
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
	case "length":
		if rec.Type != "OneTimeCodeInput" {
			return true, fail(key + " prop is only supported on OneTimeCodeInput")
		}
		if _, ok := parseOneTimeCodeLength(value); !ok {
			return true, fail(fmt.Sprintf("length expects a positive integer, got %v", value))
		}
		a.propSignal(rec, key).Set(value)
		return true, nil
	case "groups":
		if rec.Type != "OneTimeCodeInput" {
			return true, fail(key + " prop is only supported on OneTimeCodeInput")
		}
		if _, ok := parseOneTimeCodeGroups(value); !ok {
			return true, fail("groups expects an array of positive integers")
		}
		a.propSignal(rec, key).Set(value)
		return true, nil
	case "alphanumeric", "masked":
		if rec.Type != "OneTimeCodeInput" {
			return true, fail(key + " prop is only supported on OneTimeCodeInput")
		}
		if _, ok := value.(bool); !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		a.propSignal(rec, key).Set(value)
		return true, nil
	case "validation":
		if rec.Type != "OneTimeCodeInput" {
			return true, fail(key + " prop is only supported on OneTimeCodeInput")
		}
		str, ok := value.(string)
		if !ok || (str != "numeric" && str != "alpha" && str != "alphanumeric" && str != "none") {
			return true, fail(fmt.Sprintf("validation expects numeric, alpha, alphanumeric or none, got %v", value))
		}
		a.propSignal(rec, key).Set(str)
		return true, nil
	case "accept":
		if rec.Type != "OneTimeCodeInput" {
			return true, fail(key + " prop is only supported on OneTimeCodeInput")
		}
		str, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		a.propSignal(rec, key).Set(str)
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
