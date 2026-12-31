package mygo

import (
	"fmt"
	"math"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Gradient style encoders: bgGradient maps to ui.GradientFill and
// borderGradient to ui.BorderGradient. Both paint over the element's
// Background/BorderColor and clip to its corner radii inside MyGo.
//
// Stop colors are resolved through the same token/hex parser as bg/fg, so
// gradients follow ThemeProvider palettes and light/dark pairs.

const maxGradientStops = 32

func encodeStyleBgGradient(key string, v any) (s.Attr, error) {
	g, err := parseGradientSpec(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return ui.GradientFill(g), nil
}

func encodeStyleBorderGradient(key string, v any) (s.Attr, error) {
	g, err := parseGradientSpec(v)
	if err != nil {
		return s.Attr{}, fmt.Errorf("%s: %w", key, err)
	}
	return ui.BorderGradient(g), nil
}

func parseGradientSpec(v any) (ui.Gradient, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("gradient expects an object, got %T", v)
	}
	kind, err := asString(m["kind"])
	if err != nil {
		return nil, fmt.Errorf("gradient.kind: %w", err)
	}
	switch kind {
	case "linear":
		return parseLinearGradient(m)
	case "radial":
		return parseRadialGradient(m)
	case "conic":
		return parseConicGradient(m)
	default:
		return nil, fmt.Errorf("unknown gradient kind %q (want linear, radial or conic)", kind)
	}
}

func parseLinearGradient(m map[string]any) (ui.Gradient, error) {
	lg := ui.LinearGradient{Angle: 180}
	if raw, ok := m["angle"]; ok {
		f, err := gradientFloat(raw, "angle")
		if err != nil {
			return nil, err
		}
		lg.Angle = f
	}
	if raw, ok := m["start"]; ok {
		f, err := gradientUnit(raw, "start")
		if err != nil {
			return nil, err
		}
		lg.Start = f
	}
	if raw, ok := m["end"]; ok {
		f, err := gradientUnit(raw, "end")
		if err != nil {
			return nil, err
		}
		lg.End = f
	}
	if raw, ok := m["oklab"]; ok {
		b, err := asBool(raw)
		if err != nil {
			return nil, fmt.Errorf("gradient.oklab: %w", err)
		}
		lg.Oklab = b
	}
	_, hasStops := m["stops"]
	_, hasFrom := m["from"]
	_, hasTo := m["to"]
	if hasStops {
		if hasFrom || hasTo {
			return nil, fmt.Errorf("linear gradient uses either stops or from and to, not both")
		}
		stops, err := parseGradientStops(m["stops"])
		if err != nil {
			return nil, err
		}
		lg.Stops = stops
	} else {
		if !hasFrom || !hasTo {
			return nil, fmt.Errorf("linear gradient needs stops or from and to")
		}
		from, err := resolveColor(m["from"])
		if err != nil {
			return nil, fmt.Errorf("gradient.from: %w", err)
		}
		to, err := resolveColor(m["to"])
		if err != nil {
			return nil, fmt.Errorf("gradient.to: %w", err)
		}
		lg.From, lg.To = from, to
	}
	for k := range m {
		switch k {
		case "kind", "angle", "from", "to", "start", "end", "oklab", "stops":
		default:
			return nil, fmt.Errorf("unknown gradient property %q", k)
		}
	}
	return lg, nil
}

func parseRadialGradient(m map[string]any) (ui.Gradient, error) {
	rg := ui.RadialGradient{Center: ui.Point{X: 0.5, Y: 0.5}}
	if raw, ok := m["centerX"]; ok {
		f, err := gradientUnit(raw, "centerX")
		if err != nil {
			return nil, err
		}
		rg.Center.X = f
	}
	if raw, ok := m["centerY"]; ok {
		f, err := gradientUnit(raw, "centerY")
		if err != nil {
			return nil, err
		}
		rg.Center.Y = f
	}
	if raw, ok := m["radius"]; ok {
		f, err := gradientFloat(raw, "radius")
		if err != nil {
			return nil, err
		}
		if f < 0 {
			return nil, fmt.Errorf("gradient.radius must be non-negative, got %v", raw)
		}
		rg.Radius = f
	}
	if raw, ok := m["oklab"]; ok {
		b, err := asBool(raw)
		if err != nil {
			return nil, fmt.Errorf("gradient.oklab: %w", err)
		}
		rg.Oklab = b
	}
	raw, ok := m["stops"]
	if !ok {
		return nil, fmt.Errorf("radial gradient needs at least two stops")
	}
	stops, err := parseGradientStops(raw)
	if err != nil {
		return nil, err
	}
	rg.Stops = stops
	for k := range m {
		switch k {
		case "kind", "centerX", "centerY", "radius", "oklab", "stops":
		default:
			return nil, fmt.Errorf("unknown gradient property %q", k)
		}
	}
	return rg, nil
}

func parseConicGradient(m map[string]any) (ui.Gradient, error) {
	cg := ui.ConicGradient{Center: ui.Point{X: 0.5, Y: 0.5}}
	if raw, ok := m["centerX"]; ok {
		f, err := gradientUnit(raw, "centerX")
		if err != nil {
			return nil, err
		}
		cg.Center.X = f
	}
	if raw, ok := m["centerY"]; ok {
		f, err := gradientUnit(raw, "centerY")
		if err != nil {
			return nil, err
		}
		cg.Center.Y = f
	}
	if raw, ok := m["angle"]; ok {
		f, err := gradientFloat(raw, "angle")
		if err != nil {
			return nil, err
		}
		cg.Angle = f
	}
	if raw, ok := m["oklab"]; ok {
		b, err := asBool(raw)
		if err != nil {
			return nil, fmt.Errorf("gradient.oklab: %w", err)
		}
		cg.Oklab = b
	}
	raw, ok := m["stops"]
	if !ok {
		return nil, fmt.Errorf("conic gradient needs at least two stops")
	}
	stops, err := parseGradientStops(raw)
	if err != nil {
		return nil, err
	}
	cg.Stops = stops
	for k := range m {
		switch k {
		case "kind", "centerX", "centerY", "angle", "oklab", "stops":
		default:
			return nil, fmt.Errorf("unknown gradient property %q", k)
		}
	}
	return cg, nil
}

func parseGradientStops(raw any) ([]ui.GradientStop, error) {
	arr, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("gradient.stops expects an array, got %T", raw)
	}
	if len(arr) < 2 {
		return nil, fmt.Errorf("gradient needs at least two stops, got %d", len(arr))
	}
	if len(arr) > maxGradientStops {
		return nil, fmt.Errorf("gradient supports at most %d stops, got %d", maxGradientStops, len(arr))
	}
	stops := make([]ui.GradientStop, 0, len(arr))
	prev := float32(-1)
	for i, item := range arr {
		m, ok := item.(map[string]any)
		if !ok {
			return nil, fmt.Errorf("gradient stop %d expects an object, got %T", i, item)
		}
		atRaw, ok := m["at"]
		if !ok {
			return nil, fmt.Errorf("gradient stop %d is missing at", i)
		}
		at, err := gradientUnit(atRaw, fmt.Sprintf("stops[%d].at", i))
		if err != nil {
			return nil, err
		}
		if at < prev {
			return nil, fmt.Errorf("gradient stop %d at %v must not be before the previous stop %v", i, at, prev)
		}
		colorRaw, ok := m["color"]
		if !ok {
			return nil, fmt.Errorf("gradient stop %d is missing color", i)
		}
		c, err := resolveColor(colorRaw)
		if err != nil {
			return nil, fmt.Errorf("gradient stop %d color: %w", i, err)
		}
		for k := range m {
			switch k {
			case "at", "color":
			default:
				return nil, fmt.Errorf("unknown gradient stop property %q", k)
			}
		}
		stops = append(stops, ui.GradientStop{Color: c, At: at})
		prev = at
	}
	return stops, nil
}

func gradientFloat(raw any, name string) (float32, error) {
	f, ok := propFloatAny(raw)
	if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("gradient.%s expects a finite number, got %v", name, raw)
	}
	return float32(f), nil
}

func gradientUnit(raw any, name string) (float32, error) {
	f, err := gradientFloat(raw, name)
	if err != nil {
		return 0, err
	}
	if f < 0 || f > 1 {
		return 0, fmt.Errorf("gradient.%s must be within 0 and 1, got %v", name, f)
	}
	return f, nil
}
