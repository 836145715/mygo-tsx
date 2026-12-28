package mygo

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"

	s "github.com/egoist/mygo/style"

	"mygotsx/protocol"
)

var colorTokens = map[string]s.Color{
	"background":        s.Palette.Background,
	"bg":                s.Palette.Background,
	"surface":           s.Palette.Surface,
	"surfaceHover":      s.Palette.SurfaceHover,
	"surfacePressed":    s.Palette.SurfacePressed,
	"border":            s.Palette.Border,
	"fg":                s.Palette.Text,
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

func alignmentAttr(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, err
	}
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
		return s.Attr{}, fmt.Errorf("unknown alignment %q", str)
	}
	if key == "align" {
		return s.Align(alignment), nil
	}
	return s.Justify(alignment), nil
}

func compileStyleAttrs(spec map[string]any, allowStates bool) ([]s.Attr, error) {
	keys := make([]string, 0, len(spec))
	for k := range spec {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	attrs := make([]s.Attr, 0, len(keys))
	// States are emitted last so they override base properties (MyGo later
	// attributes win).
	var states []s.Attr
	for _, key := range keys {
		v := spec[key]
		switch key {
		case "hover", "pressed", "focused", "disabled":
			if !allowStates {
				return nil, fmt.Errorf("state style %q cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, fmt.Errorf("state style %q expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, false)
			if err != nil {
				return nil, err
			}
			bundle := s.Of(inner...)
			switch key {
			case "hover":
				states = append(states, s.Hover(bundle))
			case "pressed":
				states = append(states, s.Pressed(bundle))
			case "focused":
				states = append(states, s.Focused(bundle))
			case "disabled":
				states = append(states, s.Disabled(bundle))
			}
			continue
		case "align", "justify":
			a, err := alignmentAttr(key, v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, a)
			continue
		case "direction":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("direction: %w", err)
			}
			switch str {
			case "horizontal", "row":
				attrs = append(attrs, s.Direction(s.Horizontal))
			case "vertical", "column":
				attrs = append(attrs, s.Direction(s.Vertical))
			default:
				return nil, fmt.Errorf("direction: unknown value %q", str)
			}
			continue
		case "bg":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("bg: %w", err)
			}
			attrs = append(attrs, s.Background(c))
			continue
		case "fg", "color", "textColor":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, s.TextColor(c))
			continue
		case "borderColor", "borderColorToken":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, s.BorderColor(c))
			continue
		}
		n, err := asFloat(v)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", key, err)
		}
		switch key {
		case "w":
			attrs = append(attrs, s.Width(n))
		case "h":
			attrs = append(attrs, s.Height(n))
		case "minW":
			attrs = append(attrs, s.MinWidth(n))
		case "minH":
			attrs = append(attrs, s.MinHeight(n))
		case "maxW":
			attrs = append(attrs, s.MaxWidth(n))
		case "maxH":
			attrs = append(attrs, s.MaxHeight(n))
		case "gap":
			attrs = append(attrs, s.Gap(n))
		case "gapX":
			attrs = append(attrs, s.GapX(n))
		case "gapY":
			attrs = append(attrs, s.GapY(n))
		case "grow":
			attrs = append(attrs, s.Grow(n))
		case "shrink":
			attrs = append(attrs, s.Shrink(n))
		case "p":
			attrs = append(attrs, s.Padding(n))
		case "px":
			attrs = append(attrs, s.PaddingX(n))
		case "py":
			attrs = append(attrs, s.PaddingY(n))
		case "pt":
			attrs = append(attrs, s.PaddingTop(n))
		case "pr":
			attrs = append(attrs, s.PaddingRight(n))
		case "pb":
			attrs = append(attrs, s.PaddingBottom(n))
		case "pl":
			attrs = append(attrs, s.PaddingLeft(n))
		case "radius":
			attrs = append(attrs, s.Radius(n))
		case "opacity":
			attrs = append(attrs, s.Opacity(n))
		case "fontSize":
			attrs = append(attrs, s.FontSize(n))
		case "borderWidth":
			attrs = append(attrs, s.BorderWidth(n))
		default:
			return nil, fmt.Errorf("unknown style property %q", key)
		}
	}
	attrs = append(attrs, states...)
	return attrs, nil
}

func compileStyleSpec(spec map[string]any) (s.Attr, error) {
	attrs, err := compileStyleAttrs(spec, true)
	if err != nil {
		return s.Attr{}, &protocol.RenderError{Prop: "style", Message: err.Error()}
	}
	return s.Of(attrs...), nil
}

func styleCacheKey(spec map[string]any) string {
	b, err := json.Marshal(spec)
	if err != nil {
		return fmt.Sprint(spec)
	}
	return string(b)
}
