package mygo

import (
	"fmt"
	"math"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// overlayArrow is the parsed optional arrow configuration.
type overlayArrow struct {
	enabled  bool
	size     float32
	color    s.Color
	hasColor bool
	offset   float32
}

func parseOverlayArrow(raw any) (overlayArrow, error) {
	a := overlayArrow{}
	if raw == nil {
		return a, nil
	}
	switch v := raw.(type) {
	case bool:
		if !v {
			return a, nil
		}
		a.enabled = true
		a.size = 6
		a.color = s.Palette.Surface
		return a, nil
	case map[string]any:
		a.enabled = true
		a.size = 6
		a.color = s.Palette.Surface
		for key, val := range v {
			switch key {
			case "size":
				f, ok := propFloatAny(val)
				if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f <= 0 || f > 64 {
					return a, fmt.Errorf("size expects a finite number in (0, 64], got %v", val)
				}
				a.size = float32(f)
			case "color":
				c, err := resolveColor(val)
				if err != nil {
					return a, err
				}
				a.color = c
				a.hasColor = true
			case "offset":
				f, ok := propFloatAny(val)
				if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
					return a, fmt.Errorf("offset expects a finite number, got %v", val)
				}
				a.offset = float32(f)
			default:
				return a, fmt.Errorf("unknown arrow property %q", key)
			}
		}
		return a, nil
	default:
		return a, fmt.Errorf("arrow expects a boolean or object, got %T", raw)
	}
}

// compileOverlayMotion compiles the generic overlay motion prop into a MyGo
// transition plus enter/exit pose attributes. MyGo's Transition already skips
// pose motion when the desktop/theme requests reduced motion while keeping
// opacity/color fades; no JS frame loop is involved.
func compileOverlayMotion(raw any) (s.Attr, error) {
	if raw == nil {
		return s.Attr{}, fmt.Errorf("motion expects an object")
	}
	m, ok := raw.(map[string]any)
	if !ok {
		return s.Attr{}, fmt.Errorf("motion expects an object, got %T", raw)
	}
	trans := map[string]any{
		"pose":    true,
		"opacity": true,
		"flip":    true,
	}
	// Enter/exit pose values (generic defaults; overridable per key).
	enterScale := float32(0.96)
	enterX := float32(0)
	enterY := float32(4)
	enterOpacity := float32(0)
	exitScale := float32(0.98)
	exitX := float32(0)
	exitY := float32(2)
	exitOpacity := float32(0)
	readNum := func(key string, dst *float32) error {
		val, ok := m[key]
		if !ok {
			return nil
		}
		f, ok := propFloatAny(val)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			return fmt.Errorf("%s expects a finite number, got %v", key, val)
		}
		*dst = float32(f)
		return nil
	}
	for key, dst := range map[string]*float32{
		"scale": &enterScale, "x": &enterX, "y": &enterY, "opacity": &enterOpacity,
		"exitScale": &exitScale, "exitX": &exitX, "exitY": &exitY, "exitOpacity": &exitOpacity,
	} {
		if err := readNum(key, dst); err != nil {
			return s.Attr{}, err
		}
	}
	if v, ok := m["flip"]; ok {
		b, ok := v.(bool)
		if !ok {
			return s.Attr{}, fmt.Errorf("flip expects a boolean")
		}
		trans["flip"] = b
	}
	for key, val := range m {
		switch key {
		case "duration", "easing", "spring", "delay", "exitDuration", "exitEasing", "exitDelay",
			"nonMotion", "oklab":
			trans[key] = val
		case "scale", "x", "y", "opacity", "exitScale", "exitX", "exitY", "exitOpacity", "flip":
		case "colors", "shadow", "radius", "position", "size", "width", "height", "clipInset",
			"afterExits", "fly", "scaleContent":
			b, ok := val.(bool)
			if !ok {
				return s.Attr{}, fmt.Errorf("%s expects a boolean", key)
			}
			trans[key] = b
		default:
			return s.Attr{}, fmt.Errorf("unknown motion property %q", key)
		}
	}
	tr, err := compileTransition(trans, false, nil)
	if err != nil {
		return s.Attr{}, err
	}
	enter := s.Of(s.Scale(enterScale), s.X(enterX), s.Y(enterY), s.Opacity(enterOpacity))
	exit := s.Of(s.Scale(exitScale), s.X(exitX), s.Y(exitY), s.Opacity(exitOpacity))
	return s.Of(ui.Animate(tr), s.Enter(enter), s.Exit(exit)), nil
}
