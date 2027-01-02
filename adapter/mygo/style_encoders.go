package mygo

import (
	"fmt"
	"math"

	s "github.com/egoist/mygo/style"
)

// encodeStyleRadius parses a uniform number, a 4-number CSS-order array
// [topLeft, topRight, bottomRight, bottomLeft], or a corners object into
// MyGo's s.Radius / s.Radius(tl, tr, br, bl).
func encodeStyleRadius(key string, v any) (s.Attr, error) {
	var vals [4]float32
	switch x := v.(type) {
	case map[string]any:
		for name, raw := range x {
			var idx int
			switch name {
			case "topLeft":
				idx = 0
			case "topRight":
				idx = 1
			case "bottomRight":
				idx = 2
			case "bottomLeft":
				idx = 3
			default:
				return s.Attr{}, fmt.Errorf("%s: unknown corners property %q", key, name)
			}
			f, err := radiusValue(raw, key)
			if err != nil {
				return s.Attr{}, err
			}
			vals[idx] = f
		}
		return radiusAttr(vals), nil
	case []any:
		if len(x) != 4 {
			return s.Attr{}, fmt.Errorf("%s expects 4 numbers [topLeft, topRight, bottomRight, bottomLeft], got %d", key, len(x))
		}
		for i, raw := range x {
			f, err := radiusValue(raw, key)
			if err != nil {
				return s.Attr{}, err
			}
			vals[i] = f
		}
		return radiusAttr(vals), nil
	default:
		f, err := radiusValue(v, key)
		if err != nil {
			return s.Attr{}, err
		}
		return s.Radius(f), nil
	}
}

func radiusValue(raw any, key string) (float32, error) {
	f, ok := propFloatAny(raw)
	if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s expects a number, a 4-number array or a corners object, got %T", key, raw)
	}
	if f < 0 {
		return 0, fmt.Errorf("%s must be non-negative, got %v", key, raw)
	}
	return float32(f), nil
}

func radiusAttr(v [4]float32) s.Attr {
	if v[0] == v[1] && v[1] == v[2] && v[2] == v[3] {
		return s.Radius(v[0])
	}
	return s.Radius(v[0], v[1], v[2], v[3])
}

// Uniform key-aware encoders for schema keys whose conversion needs parser
// helpers from style_values.go (enums, track lists, shadows). Generated code in
// style_generated.go references these functions by name from the schema.

func encodeStyleBorderStyle(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	ls, err := parseLineStyle(str)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return s.BorderStyle(ls), nil
}

func encodeStyleTextAlign(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	a, err := parseTextAlign(str)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return s.TextAlign(a), nil
}

func encodeStyleColumns(key string, v any) (s.Attr, error) {
	tracks, err := parseTrackList(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return s.Columns(tracks), nil
}

func encodeStyleOverflow(key string, v any) (s.Attr, error) {
	mode, err := asOverflow(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return s.Overflow(mode), nil
}

func encodeStyleCursor(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	shape, ok := parseCursorShape(str)
	if !ok {
		return s.Attr{}, fmt.Errorf("%s: unknown value %q", key, str)
	}
	return s.Cursor(shape), nil
}

func encodeStyleFontWeight(key string, v any) (s.Attr, error) {
	w, err := asFontWeight(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return s.FontWeight(w), nil
}

func encodeStyleShadow(key string, v any) (s.Attr, error) {
	a, err := asShadowAttr(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return a, nil
}

func encodeStylePosition(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	switch str {
	case "relative":
		return s.Position(s.Relative), nil
	case "absolute":
		return s.Position(s.Absolute), nil
	case "sticky":
		return s.Position(s.Sticky), nil
	default:
		return s.Attr{}, fmt.Errorf("%s: unknown value %q", key, str)
	}
}

func encodeStyleDirection(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	switch str {
	case "horizontal", "row":
		return s.Direction(s.Horizontal), nil
	case "vertical", "column":
		return s.Direction(s.Vertical), nil
	case "stacked":
		return s.Direction(s.Stacked), nil
	default:
		return s.Attr{}, fmt.Errorf("%s: unknown value %q", key, str)
	}
}
