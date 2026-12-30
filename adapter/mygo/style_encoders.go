package mygo

import (
	"fmt"

	s "github.com/egoist/mygo/style"
)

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
	default:
		return s.Attr{}, fmt.Errorf("%s: unknown value %q", key, str)
	}
}
