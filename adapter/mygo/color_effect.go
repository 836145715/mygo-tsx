package mygo

import (
	"fmt"
	"math"
	"sync"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
	myshader "github.com/egoist/mygo/ui/shader"
)

// Native text color effect ("shimmer"): a ColorEffect shader sweeps a
// highlight band across the element's painted glyphs on a native repeating
// animation loop. JS only declares the effect config; interpolation and
// frame scheduling stay in Go/MyGo (no JS frame callback).

const colorEffectShaderSource = `package main

var Phase float
var BaseColor vec4
var HighlightColor vec4

func ColorEffect(pos vec2, color vec4) vec4 {
	if color.a <= 0.0 {
		return color
	}
	w := max(rectSize().x, 1.0)
	u := pos.x / w
	center := Phase*1.6 - 0.3
	dist := abs(u - center)
	band := 1.0 - smoothstep(0.0, 0.24, dist)
	rgb := mix(BaseColor.rgb, HighlightColor.rgb, band)
	return vec4(rgb * color.a, color.a)
}
`

type colorEffectSpec struct {
	Kind           string
	Active         bool
	Duration       time.Duration
	BaseColor      s.Color
	HighlightColor s.Color
}

var (
	colorEffectShaderOnce sync.Once
	colorEffectShader     *myshader.Shader
	colorEffectShaderErr  error
)

func compiledColorEffectShader() (*myshader.Shader, error) {
	colorEffectShaderOnce.Do(func() {
		colorEffectShader, colorEffectShaderErr = myshader.Compile(colorEffectShaderSource)
	})
	return colorEffectShader, colorEffectShaderErr
}

func parseColorEffect(raw any) (*colorEffectSpec, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("colorEffect expects an object, got %T", raw)
	}
	allowed := map[string]bool{
		"kind": true, "active": true, "duration": true, "baseColor": true, "highlightColor": true,
	}
	for k := range m {
		if !allowed[k] {
			return nil, fmt.Errorf("unknown colorEffect field %q", k)
		}
	}
	kind := "shimmer"
	if v, ok := m["kind"]; ok {
		str, ok := v.(string)
		if !ok || str != "shimmer" {
			return nil, fmt.Errorf("colorEffect.kind must be \"shimmer\", got %v", v)
		}
		kind = str
	}
	active := true
	if v, ok := m["active"]; ok {
		b, ok := v.(bool)
		if !ok {
			return nil, fmt.Errorf("colorEffect.active expects a boolean, got %T", v)
		}
		active = b
	}
	dur := 1800 * time.Millisecond
	if v, ok := m["duration"]; ok {
		ms, ok := propFloatAny(v)
		if !ok || math.IsNaN(ms) || math.IsInf(ms, 0) || ms <= 0 || ms > 600000 {
			return nil, fmt.Errorf("colorEffect.duration expects a positive number of milliseconds, got %v", v)
		}
		dur = time.Duration(int64(math.Round(ms))) * time.Millisecond
	}
	resolve := func(key string) (s.Color, error) {
		rawV, ok := m[key]
		if !ok {
			return s.Color{}, fmt.Errorf("colorEffect.%s is required", key)
		}
		c, err := resolveColor(rawV)
		if err != nil {
			return s.Color{}, fmt.Errorf("colorEffect.%s: %w", key, err)
		}
		return c, nil
	}
	// Active shimmer requires both endpoints; inactive effects may omit them
	// (UIArcTextShimmer sends {kind, active:false} to strip the sweep).
	var base, highlight s.Color
	var err error
	if _, ok := m["baseColor"]; ok || active {
		base, err = resolve("baseColor")
		if err != nil {
			return nil, err
		}
	}
	if _, ok := m["highlightColor"]; ok || active {
		highlight, err = resolve("highlightColor")
		if err != nil {
			return nil, err
		}
	}
	return &colorEffectSpec{
		Kind: kind, Active: active, Duration: dur, BaseColor: base, HighlightColor: highlight,
	}, nil
}

// applyColorEffect attaches the native color-effect shader (when active) to
// a built Text element.
func (a *Adapter) applyColorEffect(rec *NodeRecord, el ui.Element) ui.Element {
	if rec.Type != "Text" {
		return el
	}
	// Rebuilds re-run capability application; stop the previous sweep before
	// starting a replacement so inactive/theme updates do not leave orphan
	// animation loops running.
	if rec.colorEffectStop != nil {
		rec.colorEffectStop()
		rec.colorEffectStop = nil
	}
	raw, ok := rec.props["colorEffect"]
	if !ok {
		return el
	}
	spec, err := parseColorEffect(raw)
	if err != nil || !spec.Active || spec.Kind != "shimmer" {
		return el
	}
	sh, err := compiledColorEffectShader()
	if err != nil {
		return el
	}
	loop := ui.NewAnimated(0, ui.Animation{})
	frames := []ui.Keyframe{
		{Value: 0},
		{At: max(spec.Duration, time.Millisecond), Value: 1, Ease: ui.Linear},
	}
	loop.Play(frames, ui.KeyframeOptions{Repeat: ui.RepeatForever})
	rec.colorEffectStop = func() { loop.Stop() }
	if !rec.colorEffectDisposer {
		rec.colorEffectDisposer = true
		rec.disposers = append(rec.disposers, func() {
			if rec.colorEffectStop != nil {
				rec.colorEffectStop()
			}
		})
	}
	base, highlight := spec.BaseColor, spec.HighlightColor
	ui.Effect(func() {
		phase := loop.Get()
		el.Effect(sh.Effect(myshader.Options{
			Uniforms: map[string]any{
				"Phase":          phase,
				"BaseColor":      base,
				"HighlightColor": highlight,
			},
		}))
	})
	return el
}
