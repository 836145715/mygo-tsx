package mygo

import (
	"fmt"
	"math"
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Generic ScrollView edge fading. MyGo 1.0 beta.17 has no native FadeEdges
// API: Element.Mask applies a gradient mask to the element and its children,
// revealing the surface underneath. The adapter derives per-edge fade depths
// either from the reachable scroll distances ("reachable", default) or keeps
// the requested edges faded regardless of overflow ("always").

const defaultScrollFadeSize float32 = 28

type scrollFadeConfig struct {
	Enabled bool
	Size    float32
	// Mode is "reachable" (fade only when content lies beyond the edge) or
	// "always" (static fade along the configured edges).
	Mode        string
	AllowTop    bool
	AllowBottom bool
	AllowLeft   bool
	AllowRight  bool
}

func fullScrollFadeConfig() scrollFadeConfig {
	return scrollFadeConfig{
		Enabled:     true,
		Size:        defaultScrollFadeSize,
		Mode:        "reachable",
		AllowTop:    true,
		AllowBottom: true,
		AllowLeft:   true,
		AllowRight:  true,
	}
}

func parseScrollFade(raw any) (scrollFadeConfig, error) {
	disabled := scrollFadeConfig{}
	switch v := raw.(type) {
	case bool:
		if !v {
			return disabled, nil
		}
		return fullScrollFadeConfig(), nil
	case string:
		switch strings.ToLower(strings.TrimSpace(v)) {
		case "always":
			cfg := fullScrollFadeConfig()
			cfg.Mode = "always"
			return cfg, nil
		case "reachable", "auto", "true":
			return fullScrollFadeConfig(), nil
		case "none", "off", "false", "":
			return disabled, nil
		case "vertical":
			cfg := fullScrollFadeConfig()
			cfg.AllowLeft, cfg.AllowRight = false, false
			return cfg, nil
		case "horizontal":
			cfg := fullScrollFadeConfig()
			cfg.AllowTop, cfg.AllowBottom = false, false
			return cfg, nil
		default:
			return disabled, fmt.Errorf("fadeEdges mode %q is not supported (want reachable, always, vertical, horizontal or none)", v)
		}
	case map[string]any:
		cfg := fullScrollFadeConfig()
		if enabled, ok := v["enabled"]; ok {
			b, ok := enabled.(bool)
			if !ok {
				return disabled, fmt.Errorf("fadeEdges.enabled expects a boolean")
			}
			if !b {
				return disabled, nil
			}
		}
		if size, ok := v["size"]; ok {
			f, ok := propFloatAny(size)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
				return disabled, fmt.Errorf("fadeEdges.size expects a non-negative number")
			}
			if f > 0 {
				cfg.Size = float32(f)
			}
		}
		if mode, ok := v["mode"]; ok {
			m, ok := mode.(string)
			if !ok {
				return disabled, fmt.Errorf("fadeEdges.mode expects a string")
			}
			switch strings.ToLower(strings.TrimSpace(m)) {
			case "", "reachable", "auto":
				cfg.Mode = "reachable"
			case "always":
				cfg.Mode = "always"
			default:
				return disabled, fmt.Errorf("fadeEdges.mode %q is not supported (want reachable or always)", m)
			}
		}
		if edges, ok := v["edges"]; ok {
			top, bottom, left, right, err := parseScrollFadeEdges(edges)
			if err != nil {
				return disabled, err
			}
			cfg.AllowTop, cfg.AllowBottom, cfg.AllowLeft, cfg.AllowRight = top, bottom, left, right
		}
		if !cfg.AllowTop && !cfg.AllowBottom && !cfg.AllowLeft && !cfg.AllowRight {
			return disabled, nil
		}
		return cfg, nil
	default:
		if f, ok := propFloatAny(raw); ok {
			if math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
				return disabled, fmt.Errorf("fadeEdges expects a positive number")
			}
			if f <= 0 {
				return disabled, nil
			}
			cfg := fullScrollFadeConfig()
			cfg.Size = float32(f)
			return cfg, nil
		}
		return disabled, fmt.Errorf("fadeEdges expects a boolean, number, mode string or object")
	}
}

func parseScrollFadeEdges(raw any) (top, bottom, left, right bool, err error) {
	switch v := raw.(type) {
	case string:
		switch strings.ToLower(strings.TrimSpace(v)) {
		case "all", "":
			return true, true, true, true, nil
		case "none", "off":
			return false, false, false, false, nil
		case "vertical":
			return true, true, false, false, nil
		case "horizontal":
			return false, false, true, true, nil
		default:
			return false, false, false, false, fmt.Errorf("fadeEdges.edges %q is not supported", v)
		}
	case []any:
		for _, item := range v {
			name, ok := item.(string)
			if !ok {
				return false, false, false, false, fmt.Errorf("fadeEdges.edges entries expect strings")
			}
			switch strings.ToLower(strings.TrimSpace(name)) {
			case "all":
				top, bottom, left, right = true, true, true, true
			case "vertical":
				top, bottom = true, true
			case "horizontal":
				left, right = true, true
			case "top":
				top = true
			case "bottom":
				bottom = true
			case "left":
				left = true
			case "right":
				right = true
			default:
				return false, false, false, false, fmt.Errorf("fadeEdges.edges entry %q is not supported", name)
			}
		}
		return top, bottom, left, right, nil
	case []string:
		items := make([]any, len(v))
		for i, x := range v {
			items[i] = x
		}
		return parseScrollFadeEdges(items)
	default:
		return false, false, false, false, fmt.Errorf("fadeEdges.edges expects a string or array of edge names")
	}
}

// applyScrollProp handles the ScrollView-only scroll props that update reactive
// record state (fadeEdges, followEnd). It returns handled=false for other keys.
func (a *Adapter) applyScrollProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "scrollbarInsets":
		if rec.Type != "ScrollView" {
			return true, fail("scrollbarInsets is only supported on ScrollView")
		}
		edges, err := parseScrollbarInsets(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.ScrollbarInsets(edges)
		}
		return true, nil
	case "scrollbars":
		if rec.Type != "ScrollView" {
			return true, fail("scrollbars is only supported on ScrollView")
		}
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.Scrollbars(b)
		}
		return true, nil
	case "scrollSnap":
		if rec.Type != "ScrollView" {
			return true, fail("scrollSnap is only supported on ScrollView")
		}
		mode, err := parseScrollSnap(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.ScrollSnap(mode)
		}
		return true, nil
	case "fadeEdges":
		if rec.Type != "ScrollView" {
			return true, fail("fadeEdges is only supported on ScrollView")
		}
		cfg, err := parseScrollFade(value)
		if err != nil {
			rec.scrollFade().Set(scrollFadeConfig{})
			return true, fail(err.Error())
		}
		rec.scrollFade().Set(cfg)
		return true, nil
	case "followEnd":
		if rec.Type != "ScrollView" {
			return true, fail("followEnd is only supported on ScrollView")
		}
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		// FollowEnd is a one-way native intent; enabling it after the node was
		// built binds it to the existing element. Disabling requires a remount.
		if b && rec.built && rec.element.Valid() {
			rec.element.FollowEnd()
		}
		return true, nil
	}
	return false, nil
}

type scrollFadeDepths struct {
	top, bottom, left, right float32
}

func (d scrollFadeDepths) any() bool {
	return d.top > 0 || d.bottom > 0 || d.left > 0 || d.right > 0
}

func scrollFadeDepthsFor(cfg scrollFadeConfig, m adapterScrollMetrics) scrollFadeDepths {
	if !cfg.Enabled || cfg.Size <= 0 {
		return scrollFadeDepths{}
	}
	vw, vh := float32(m.ViewportW), float32(m.ViewportH)
	if vw <= 0 || vh <= 0 {
		return scrollFadeDepths{}
	}
	distance := func(allowed bool, reachable float64) float32 {
		if !allowed {
			return 0
		}
		if cfg.Mode == "always" {
			return math.MaxFloat32
		}
		return float32(reachable)
	}
	fadeDepth := func(dist, span float32) float32 {
		if span <= 0 || dist <= 0.5 {
			return 0
		}
		d := cfg.Size
		if half := span / 2; d > half {
			d = half
		}
		if d > dist {
			d = dist
		}
		if d <= 0.5 {
			return 0
		}
		return d
	}
	return scrollFadeDepths{
		top:    fadeDepth(distance(cfg.AllowTop, m.Y), vh),
		bottom: fadeDepth(distance(cfg.AllowBottom, m.MaxY-m.Y), vh),
		left:   fadeDepth(distance(cfg.AllowLeft, m.X), vw),
		right:  fadeDepth(distance(cfg.AllowRight, m.MaxX-m.X), vw),
	}
}

// scrollFadeLayers builds the MyGo gradient masks for the current fade depths.
// Both axes intersect as two mask layers; a single active axis uses one layer
// (the fast single-gradient mask path in MyGo).
func scrollFadeLayers(d scrollFadeDepths, m adapterScrollMetrics) []ui.Mask {
	if !d.any() {
		return nil
	}
	var layers []ui.Mask
	if d.top > 0 || d.bottom > 0 {
		grad := ui.LinearGradient{
			Angle: 180,
			Stops: scrollFadeStops(d.top, d.bottom, float32(m.ViewportH)),
		}
		layers = append(layers, ui.Mask{Image: grad})
	}
	if d.left > 0 || d.right > 0 {
		grad := ui.LinearGradient{
			Angle: 90,
			Stops: scrollFadeStops(d.left, d.right, float32(m.ViewportW)),
		}
		if len(layers) > 0 {
			layers[0].Composite = ui.MaskIntersect
		}
		layers = append(layers, ui.Mask{Image: grad})
	}
	return layers
}

func scrollFadeStops(lead, trail, span float32) []ui.GradientStop {
	// Match the reference ScrollFade profile: smoothstep(0..1) over the fade
	// depth (9 sampled stops) instead of a linear ramp.
	black := s.RGB(0, 0, 0)
	smooth := func(q float32) float32 { return q * q * (3 - 2*q) }
	stops := make([]ui.GradientStop, 0, 18)
	leadFrac, trailFrac := float32(0), float32(0)
	if lead > 0 && span > 0 {
		leadFrac = lead / span
		if leadFrac > 1 {
			leadFrac = 1
		}
		for i := 0; i <= 8; i++ {
			q := float32(i) / 8
			stops = append(stops, ui.GradientStop{Color: black.Alpha(smooth(q)), At: q * leadFrac})
		}
	} else {
		stops = append(stops, ui.GradientStop{Color: black, At: 0})
	}
	if trail > 0 && span > 0 {
		trailFrac = trail / span
		if trailFrac > 1 {
			trailFrac = 1
		}
		for i := 8; i >= 0; i-- {
			q := float32(i) / 8
			stops = append(stops, ui.GradientStop{Color: black.Alpha(smooth(q)), At: 1 - q*trailFrac})
		}
	} else {
		stops = append(stops, ui.GradientStop{Color: black, At: 1})
	}
	_ = leadFrac
	_ = trailFrac
	return stops
}
