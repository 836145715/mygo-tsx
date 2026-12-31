package mygo

import (
	"fmt"
	"math"
	"strings"

	s "github.com/egoist/mygo/style"
)

// Complex style encoders added for reference parity: size shorthand,
// clip-path inset, hit slop, transform origin/translate-percent and attach.

func encodeStyleSize(key string, v any) (s.Attr, error) {
	switch x := v.(type) {
	case []any:
		if len(x) != 2 {
			return s.Attr{}, fmt.Errorf("%s expects 2 lengths [width, height], got %d", key, len(x))
		}
		w, err := asLength(x[0])
		if err != nil {
			return s.Attr{}, fmt.Errorf("%s[0]: %w", key, err)
		}
		h, err := asLength(x[1])
		if err != nil {
			return s.Attr{}, fmt.Errorf("%s[1]: %w", key, err)
		}
		return s.Size(w, h), nil
	case map[string]any:
		attrs := make([]s.Attr, 0, 2)
		for k, raw := range x {
			switch k {
			case "w":
				w, err := asLength(raw)
				if err != nil {
					return s.Attr{}, fmt.Errorf("%s.w: %w", key, err)
				}
				attrs = append(attrs, s.Width(w))
			case "h":
				h, err := asLength(raw)
				if err != nil {
					return s.Attr{}, fmt.Errorf("%s.h: %w", key, err)
				}
				attrs = append(attrs, s.Height(h))
			default:
				return s.Attr{}, fmt.Errorf("%s: unknown size property %q", key, k)
			}
		}
		if len(attrs) == 0 {
			return s.Attr{}, fmt.Errorf("%s expects a length, [width, height] or {w?, h?}", key)
		}
		return s.Of(attrs...), nil
	default:
		ln, err := asLength(v)
		if err != nil {
			return s.Attr{}, fmt.Errorf("%s: %w", key, err)
		}
		return s.Size(ln), nil
	}
}

func encodeStyleClipInset(key string, v any) (s.Attr, error) {
	inset := s.Inset{}
	switch x := v.(type) {
	case map[string]any:
		for k, raw := range x {
			switch k {
			case "top", "right", "bottom", "left":
				f, err := finiteStyleNumber(raw, key+"."+k)
				if err != nil {
					return s.Attr{}, err
				}
				switch k {
				case "top":
					inset.Top = f
				case "right":
					inset.Right = f
				case "bottom":
					inset.Bottom = f
				case "left":
					inset.Left = f
				}
			case "percent":
				b, err := asBool(raw)
				if err != nil {
					return s.Attr{}, fmt.Errorf("%s.percent: %w", key, err)
				}
				inset.Percent = b
			case "radius":
				f, err := finiteStyleNumber(raw, key+".radius")
				if err != nil {
					return s.Attr{}, err
				}
				if f < 0 {
					return s.Attr{}, fmt.Errorf("%s.radius must be non-negative, got %v", key, raw)
				}
				inset.Radius = f
			default:
				return s.Attr{}, fmt.Errorf("%s: unknown inset property %q", key, k)
			}
		}
	case []any:
		if len(x) != 4 {
			return s.Attr{}, fmt.Errorf("%s expects 4 numbers [top, right, bottom, left], got %d", key, len(x))
		}
		vals := [4]float32{}
		for i, raw := range x {
			f, err := finiteStyleNumber(raw, key)
			if err != nil {
				return s.Attr{}, err
			}
			vals[i] = f
		}
		inset.Top, inset.Right, inset.Bottom, inset.Left = vals[0], vals[1], vals[2], vals[3]
	default:
		f, err := finiteStyleNumber(v, key)
		if err != nil {
			return s.Attr{}, fmt.Errorf("%s: %w", key, err)
		}
		inset.Top, inset.Right, inset.Bottom, inset.Left = f, f, f, f
	}
	return s.ClipInset(inset), nil
}

func encodeStyleHitSlop(key string, v any) (s.Attr, error) {
	switch x := v.(type) {
	case map[string]any:
		attrs := make([]s.Attr, 0, len(x))
		// Deterministic emission: base, sides, axes, logical sides.
		order := []string{"all", "top", "right", "bottom", "left", "x", "y", "start", "end"}
		for _, name := range order {
			raw, ok := x[name]
			if !ok {
				continue
			}
			f, err := finiteStyleNumber(raw, key+"."+name)
			if err != nil {
				return s.Attr{}, err
			}
			switch name {
			case "all":
				attrs = append(attrs, s.HitSlop(f))
			case "top":
				attrs = append(attrs, s.HitSlopTop(f))
			case "right":
				attrs = append(attrs, s.HitSlopRight(f))
			case "bottom":
				attrs = append(attrs, s.HitSlopBottom(f))
			case "left":
				attrs = append(attrs, s.HitSlopLeft(f))
			case "x":
				attrs = append(attrs, s.HitSlopX(f))
			case "y":
				attrs = append(attrs, s.HitSlopY(f))
			case "start":
				attrs = append(attrs, s.HitSlopStart(f))
			case "end":
				attrs = append(attrs, s.HitSlopEnd(f))
			}
		}
		for k := range x {
			switch k {
			case "all", "top", "right", "bottom", "left", "x", "y", "start", "end":
			default:
				return s.Attr{}, fmt.Errorf("%s: unknown hitSlop property %q", key, k)
			}
		}
		if len(attrs) == 0 {
			return s.Attr{}, fmt.Errorf("%s expects a number, [top, right, bottom, left] or hitSlop object", key)
		}
		return s.Of(attrs...), nil
	case []any:
		if len(x) != 4 {
			return s.Attr{}, fmt.Errorf("%s expects 4 numbers [top, right, bottom, left], got %d", key, len(x))
		}
		vals := [4]float32{}
		for i, raw := range x {
			f, err := finiteStyleNumber(raw, key)
			if err != nil {
				return s.Attr{}, err
			}
			vals[i] = f
		}
		return s.HitSlop(vals[0], vals[1], vals[2], vals[3]), nil
	default:
		f, err := finiteStyleNumber(v, key)
		if err != nil {
			return s.Attr{}, fmt.Errorf("%s expects a number, [top, right, bottom, left] or hitSlop object, got %T", key, v)
		}
		return s.HitSlop(f), nil
	}
}

func encodeStyleOrigin(key string, v any) (s.Attr, error) {
	x, y, err := parsePointSpec(key, v, true)
	if err != nil {
		return s.Attr{}, err
	}
	if x < 0 || x > 1 || y < 0 || y > 1 {
		return s.Attr{}, fmt.Errorf("%s expects fractions within 0 and 1, got (%v, %v)", key, x, y)
	}
	return s.Origin(x, y), nil
}

func encodeStyleTranslatePercent(key string, v any) (s.Attr, error) {
	x, y, err := parsePointSpec(key, v, false)
	if err != nil {
		return s.Attr{}, err
	}
	return s.TranslatePercent(x, y), nil
}

func parsePointSpec(key string, v any, requireBoth bool) (float32, float32, error) {
	switch x := v.(type) {
	case []any:
		if len(x) != 2 {
			return 0, 0, fmt.Errorf("%s expects 2 numbers [x, y], got %d", key, len(x))
		}
		px, err := finiteStyleNumber(x[0], key+".x")
		if err != nil {
			return 0, 0, err
		}
		py, err := finiteStyleNumber(x[1], key+".y")
		if err != nil {
			return 0, 0, err
		}
		return px, py, nil
	case map[string]any:
		for k := range x {
			if k != "x" && k != "y" {
				return 0, 0, fmt.Errorf("%s: unknown point property %q", key, k)
			}
		}
		var px, py float32
		if raw, ok := x["x"]; ok {
			f, err := finiteStyleNumber(raw, key+".x")
			if err != nil {
				return 0, 0, err
			}
			px = f
		} else if requireBoth {
			return 0, 0, fmt.Errorf("%s needs both x and y", key)
		}
		if raw, ok := x["y"]; ok {
			f, err := finiteStyleNumber(raw, key+".y")
			if err != nil {
				return 0, 0, err
			}
			py = f
		} else if requireBoth {
			return 0, 0, fmt.Errorf("%s needs both x and y", key)
		}
		return px, py, nil
	default:
		return 0, 0, fmt.Errorf("%s expects 2 numbers [x, y] or {x, y}, got %T", key, v)
	}
}

func encodeStyleAttach(key string, v any) (s.Attr, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return s.Attr{}, fmt.Errorf("%s expects an object {at, self?}, got %T", key, v)
	}
	for k := range m {
		if k != "at" && k != "self" {
			return s.Attr{}, fmt.Errorf("%s: unknown attach property %q", key, k)
		}
	}
	atRaw, ok := m["at"]
	if !ok {
		return s.Attr{}, fmt.Errorf("%s.at is required", key)
	}
	atName, err := asString(atRaw)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s.at: %w", key, err)
	}
	at, ok := parseAnchor(atName)
	if !ok {
		return s.Attr{}, fmt.Errorf("%s: unknown anchor %q", key, atName)
	}
	self := s.AnchorCenter
	if raw, ok := m["self"]; ok {
		selfName, err := asString(raw)
		if err != nil {
			return s.Attr{}, fmt.Errorf("%s.self: %w", key, err)
		}
		parsed, ok := parseAnchor(selfName)
		if !ok {
			return s.Attr{}, fmt.Errorf("%s: unknown anchor %q", key, selfName)
		}
		self = parsed
	}
	return s.Attach(at, self), nil
}

func parseAnchor(name string) (s.Anchor, bool) {
	norm := strings.ToLower(name)
	norm = strings.NewReplacer("-", "", "_", "", " ", "").Replace(norm)
	switch norm {
	case "topleft":
		return s.AnchorTopLeft, true
	case "top", "topcenter":
		return s.AnchorTop, true
	case "topright":
		return s.AnchorTopRight, true
	case "center", "middle":
		return s.AnchorCenter, true
	case "bottomleft":
		return s.AnchorBottomLeft, true
	case "bottom", "bottomcenter":
		return s.AnchorBottom, true
	case "bottomright":
		return s.AnchorBottomRight, true
	case "topstart":
		return s.AnchorTopStart, true
	case "start", "left":
		return s.AnchorStart, true
	case "bottomstart":
		return s.AnchorBottomStart, true
	case "topend":
		return s.AnchorTopEnd, true
	case "end", "right":
		return s.AnchorEnd, true
	case "bottomend":
		return s.AnchorBottomEnd, true
	default:
		return 0, false
	}
}

func finiteStyleNumber(raw any, name string) (float32, error) {
	f, ok := propFloatAny(raw)
	if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s expects a finite number, got %v", name, raw)
	}
	return float32(f), nil
}
