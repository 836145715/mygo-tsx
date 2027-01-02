package mygo

import (
	"fmt"
	"math"
	"strings"

	s "github.com/egoist/mygo/style"
)

var colorTokens = map[string]s.Color{
	"background":        s.Palette.Background,
	"bg":                s.Palette.Background,
	"surface":           s.Palette.Surface,
	"surfaceHover":      s.Palette.SurfaceHover,
	"surfacePressed":    s.Palette.SurfacePressed,
	"border":            s.Palette.Border,
	"fg":                s.Palette.Text,
	"foreground":        s.Palette.Text,
	"text":              s.Palette.Text,
	"muted":             s.Palette.TextMuted,
	"textMuted":         s.Palette.TextMuted,
	"accent":            s.Palette.Accent,
	"accentHover":       s.Palette.AccentHover,
	"accentPressed":     s.Palette.AccentPressed,
	"accentText":        s.Palette.AccentText,
	"danger":            s.Palette.Danger,
	"warning":           s.Palette.Warning,
	"success":           s.Palette.Success,
	"selection":         s.Palette.Selection,
	"focus":             s.Palette.Focus,
	"scrollbar":         s.Palette.Scrollbar,
	"borderStrong":      s.Palette.BorderStrong,
	"inverse":           s.Palette.Inverse,
	"inverseText":       s.Palette.InverseText,
	"menuHighlight":     s.Palette.MenuHighlight,
	"menuHighlightText": s.Palette.MenuHighlightText,
}

func resolveColor(v any) (s.Color, error) {
	str, ok := v.(string)
	if !ok {
		return s.Color{}, fmt.Errorf("expected color token or hex string, got %T", v)
	}
	// Light/dark pair written by the appearance layer for tokens that follow
	// the window's appearance without a JS style update (e.g. "ld:#f3f3f3:#222222").
	if strings.HasPrefix(str, "ld:") {
		pair := strings.SplitN(str[len("ld:"):], ":", 2)
		if len(pair) != 2 || pair[0] == "" || pair[1] == "" {
			return s.Color{}, fmt.Errorf("invalid light/dark color pair %q", str)
		}
		light, err := resolveBaseColor(pair[0])
		if err != nil {
			return s.Color{}, err
		}
		dark, err := resolveBaseColor(pair[1])
		if err != nil {
			return s.Color{}, err
		}
		return s.LightDark(light, dark), nil
	}
	return resolveBaseColor(str)
}

func resolveBaseColor(str string) (s.Color, error) {
	if c, ok := colorTokens[str]; ok {
		return c, nil
	}
	if strings.HasPrefix(str, "#") || isHexString(str) {
		c, err := s.ParseHex(str)
		if err != nil {
			return s.Color{}, err
		}
		return c, nil
	}
	return s.Color{}, fmt.Errorf("unknown color token %q", str)
}

func isHexString(s string) bool {
	if len(s) != 3 && len(s) != 4 && len(s) != 6 && len(s) != 8 {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
			return false
		}
	}
	return true
}

func asFloat(v any) (float32, error) {
	switch x := v.(type) {
	case float64:
		return float32(x), nil
	case float32:
		return x, nil
	case int:
		return float32(x), nil
	case int64:
		return float32(x), nil
	case uint32:
		return float32(x), nil
	default:
		return 0, fmt.Errorf("expected number, got %T", v)
	}
}

func asBool(v any) (bool, error) {
	b, ok := v.(bool)
	if !ok {
		return false, fmt.Errorf("expected boolean, got %T", v)
	}
	return b, nil
}

func asString(v any) (string, error) {
	str, ok := v.(string)
	if !ok {
		return "", fmt.Errorf("expected string, got %T", v)
	}
	return str, nil
}

func parseAlignment(str string) (s.Alignment, error) {
	var alignment s.Alignment
	switch str {
	case "start":
		alignment = s.Start
	case "center":
		alignment = s.Center
	case "end":
		alignment = s.End
	case "stretch":
		alignment = s.Stretch
	case "spaceBetween":
		alignment = s.SpaceBetween
	case "spaceAround":
		alignment = s.SpaceAround
	case "spaceEvenly":
		alignment = s.SpaceEvenly
	case "baseline":
		alignment = s.Baseline
	default:
		return 0, fmt.Errorf("unknown alignment %q", str)
	}
	return alignment, nil
}

// parseTextAlign accepts the alignment values MyGo's TextAlign places text
// with. Other Alignment values are meaningless for text and rejected instead
// of silently acting as Start.
func parseTextAlign(str string) (s.Alignment, error) {
	switch str {
	case "start":
		return s.Start, nil
	case "center":
		return s.Center, nil
	case "end":
		return s.End, nil
	default:
		return 0, fmt.Errorf("MyGo TextAlign supports start, center or end, got %q", str)
	}
}

// parseLineStyle maps a borderStyle value onto MyGo's LineStyle. MyGo draws
// only solid and dashed borders; dotted/double/etc. are rejected with a clear
// error rather than silently drawn solid.
func parseLineStyle(str string) (s.LineStyle, error) {
	switch strings.ToLower(str) {
	case "solid":
		return s.Solid, nil
	case "dashed":
		return s.Dashed, nil
	default:
		return 0, fmt.Errorf("MyGo BorderStyle supports only solid or dashed, got %q", str)
	}
}

func alignmentAttr(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, err
	}
	alignment, err := parseAlignment(str)
	if err != nil {
		return s.Attr{}, err
	}
	if key == "align" {
		return s.Align(alignment), nil
	}
	return s.Justify(alignment), nil
}

// asLength converts a style length into a MyGo sizing length (width, height,
// min/max, basis, size). Numeric values mirror MyGo's s.Width(0)-style
// conversion: s.Px clamps non-positive numbers to the explicit zero Length
// (lengthZero) instead of Go's zero Length, which MyGo treats as "not set"
// and drops from the attribute bundle. Without this, `minW: 0` never reaches
// layout and flex items cannot shrink below their intrinsic minimum.
func asLength(v any) (s.Length, error) {
	return asLengthValue(v, false)
}

// asOffsetLength converts a style length for inset properties (top, right,
// bottom, left, insetStart, insetEnd). Numeric values mirror MyGo's
// s.Top(-4)-style conversion: s.Offset keeps negative offsets (relative to
// the parent edge) while zero still becomes the explicit zero Length.
func asOffsetLength(v any) (s.Length, error) {
	return asLengthValue(v, true)
}

func asLengthValue(v any, offset bool) (s.Length, error) {
	if str, ok := v.(string); ok {
		switch str {
		case "fill":
			return s.Fill, nil
		case "fit":
			return s.Fit, nil
		case "auto":
			return s.Auto, nil
		case "minContent":
			return s.MinContent, nil
		case "maxContent":
			return s.MaxContent, nil
		default:
			return 0, fmt.Errorf("unknown length %q (want a number, { percent }, or fill, fit, auto, minContent, maxContent)", str)
		}
	}
	if m, ok := v.(map[string]any); ok {
		for k := range m {
			if k != "percent" {
				return 0, fmt.Errorf("unknown length property %q (want { percent: number })", k)
			}
		}
		raw, ok := m["percent"]
		if !ok {
			return 0, fmt.Errorf("length object expects percent")
		}
		f, ok := propFloatAny(raw)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			return 0, fmt.Errorf("percent expects a finite number, got %v", raw)
		}
		return s.Percent(float32(f)), nil
	}
	f, err := asFloat(v)
	if err != nil {
		return 0, err
	}
	if math.IsNaN(float64(f)) || math.IsInf(float64(f), 0) {
		return 0, fmt.Errorf("length must be finite, got %v", v)
	}
	if offset {
		return s.Offset(f), nil
	}
	return s.Px(f), nil
}

func asFontWeight(v any) (s.Weight, error) {
	if str, ok := v.(string); ok {
		switch strings.ToLower(str) {
		case "thin":
			return s.Thin, nil
		case "light":
			return s.Light, nil
		case "regular", "normal":
			return s.Regular, nil
		case "medium":
			return s.Medium, nil
		case "semibold", "semi-bold":
			return s.Semibold, nil
		case "bold":
			return s.Bold, nil
		case "black":
			return s.Weight(900), nil
		default:
			return 0, fmt.Errorf("unknown fontWeight %q", str)
		}
	}
	f, err := asFloat(v)
	if err != nil {
		return 0, err
	}
	n := int(math.Round(float64(f)))
	if n < 1 || n > 1000 {
		return 0, fmt.Errorf("fontWeight must be within 1..1000")
	}
	return s.Weight(n), nil
}

func parseCursorShape(str string) (s.CursorShape, bool) {
	switch strings.ToLower(str) {
	case "default", "arrow":
		return s.CursorDefault, true
	case "pointer", "hand":
		return s.CursorPointer, true
	case "text", "ibeam":
		return s.CursorText, true
	case "move":
		return s.CursorMove, true
	case "ew-resize", "resizeew":
		return s.CursorResizeEW, true
	case "ns-resize", "resizens":
		return s.CursorResizeNS, true
	case "nwse-resize", "resizenwse":
		return s.CursorResizeNWSE, true
	case "nesw-resize", "resizenesw":
		return s.CursorResizeNESW, true
	case "not-allowed", "notallowed":
		return s.CursorNotAllowed, true
	case "crosshair":
		return s.CursorCrosshair, true
	case "grab":
		return s.CursorGrab, true
	case "grabbing":
		return s.CursorGrabbing, true
	case "copy":
		return s.CursorCopy, true
	case "alias":
		return s.CursorAlias, true
	default:
		return 0, false
	}
}

func asOverflow(v any) (s.OverflowMode, error) {
	str, err := asString(v)
	if err != nil {
		return 0, err
	}
	switch str {
	case "visible":
		return s.Visible, nil
	case "clip":
		return s.Clip, nil
	case "scroll":
		return s.Scroll, nil
	case "scrollX", "scroll-x":
		return s.ScrollX, nil
	case "scrollBoth", "scroll-both":
		return s.ScrollBoth, nil
	case "clipX", "clip-x":
		return s.ClipX, nil
	case "clipY", "clip-y":
		return s.ClipY, nil
	default:
		return 0, fmt.Errorf("unknown overflow %q", str)
	}
}

func parseShadow(v any) (s.BoxShadow, error) {
	spec, ok := v.(map[string]any)
	if !ok {
		return s.BoxShadow{}, fmt.Errorf("shadow expects an object or array of objects, got %T", v)
	}
	bs := s.BoxShadow{Color: s.RGB(0, 0, 0)}
	for key, raw := range spec {
		switch key {
		case "x":
			f, err := asFloat(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.x: %w", err)
			}
			bs.X = f
		case "y":
			f, err := asFloat(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.y: %w", err)
			}
			bs.Y = f
		case "blur":
			f, err := asFloat(raw)
			if err != nil || f < 0 {
				return s.BoxShadow{}, fmt.Errorf("shadow.blur expects a non-negative number")
			}
			bs.Blur = f
		case "spread":
			f, err := asFloat(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.spread: %w", err)
			}
			bs.Spread = f
		case "color":
			c, err := resolveColor(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.color: %w", err)
			}
			bs.Color = c
		case "inset":
			b, err := asBool(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.inset: %w", err)
			}
			bs.Inset = b
		default:
			return s.BoxShadow{}, fmt.Errorf("unknown shadow property %q", key)
		}
	}
	return bs, nil
}

func asShadowAttr(v any) (s.Attr, error) {
	if arr, ok := v.([]any); ok {
		if len(arr) == 0 {
			return s.Shadow([]s.BoxShadow{}), nil
		}
		list := make([]s.BoxShadow, 0, len(arr))
		for i, item := range arr {
			bs, err := parseShadow(item)
			if err != nil {
				return s.Attr{}, fmt.Errorf("shadow[%d]: %w", i, err)
			}
			list = append(list, bs)
		}
		return s.Shadow(list), nil
	}
	bs, err := parseShadow(v)
	if err != nil {
		return s.Attr{}, err
	}
	return s.Shadow(bs), nil
}
