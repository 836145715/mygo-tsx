package mygo

import (
	"fmt"
	"math"
	"sort"
	"sync"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
	myshader "github.com/egoist/mygo/ui/shader"
)

// Whitelisted ColorEffect glyph effects. A style spec with `colorEffect`
// compiles into a small validated spec (the colors and timing are parsed at
// style compile time, so bad values surface as structured RenderError) and is
// materialized per element at build time as MyGo Element.Effect driven by the
// built-in text shimmer ColorEffect shader plus a native ui.Animated phase
// loop. No JS frame callback, timer, or custom Kage trust is involved.

// builtinTextShimmerSource is the reference-compatible glyph ColorEffect
// sweep from mygoui v0.6.0. It is compiled once from a built-in whitelisted
// source and never exposed to untrusted TSX as custom Kage.
const builtinTextShimmerSource = `package main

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

const defaultColorEffectDuration = 1800 * time.Millisecond

type colorEffectSpec struct {
	kind           string
	baseColor      s.Color
	highlightColor s.Color
	inactiveColor  s.Color
	reducedColor   s.Color
	duration       time.Duration
	repeat         int
	phase          float32
	active         bool
	fingerprint    string
}

var (
	builtinShimmerOnce   sync.Once
	builtinShimmerShader *myshader.Shader
	builtinShimmerErr    error
)

func textShimmerColorEffectShader() (*myshader.Shader, error) {
	builtinShimmerOnce.Do(func() {
		builtinShimmerShader, builtinShimmerErr = myshader.Compile(builtinTextShimmerSource)
	})
	return builtinShimmerShader, builtinShimmerErr
}

// parseColorEffectSpec validates one `colorEffect` style value without
// touching a window context (safe during style compilation and schema tests).
func parseColorEffectSpec(raw any) (*colorEffectSpec, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("colorEffect expects an object, got %T", raw)
	}
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	spec := &colorEffectSpec{
		kind:           "",
		inactiveColor:  s.Palette.Text,
		reducedColor:   s.Palette.TextMuted,
		duration:       defaultColorEffectDuration,
		repeat:         ui.RepeatForever,
		phase:          0,
		active:         true,
		baseColor:      s.Palette.TextMuted,
		highlightColor: s.Palette.Text,
	}
	baseRaw, highlightRaw := "textMuted", "text"
	inactiveRaw, reducedRaw := "fg", "muted"
	kindSeen := false
	for _, k := range keys {
		v := m[k]
		switch k {
		case "kind":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.kind: %w", err)
			}
			spec.kind = str
			kindSeen = true
		case "base":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.base: %w", err)
			}
			c, err := resolveColor(str)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.base: %w", err)
			}
			spec.baseColor = c
			baseRaw = str
		case "highlight":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.highlight: %w", err)
			}
			c, err := resolveColor(str)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.highlight: %w", err)
			}
			spec.highlightColor = c
			highlightRaw = str
		case "inactiveColor":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.inactiveColor: %w", err)
			}
			c, err := resolveColor(str)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.inactiveColor: %w", err)
			}
			spec.inactiveColor = c
			inactiveRaw = str
		case "reducedColor":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.reducedColor: %w", err)
			}
			c, err := resolveColor(str)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.reducedColor: %w", err)
			}
			spec.reducedColor = c
			reducedRaw = str
		case "duration":
			f, ok := propFloatAny(v)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f <= 0 || f > 600000 {
				return nil, fmt.Errorf("colorEffect.duration must be a positive number of milliseconds up to 600000, got %v", v)
			}
			ms := int64(math.Round(f))
			if ms < 1 {
				ms = 1
			}
			spec.duration = time.Duration(ms) * time.Millisecond
		case "repeat":
			switch x := v.(type) {
			case string:
				if x != "forever" {
					return nil, fmt.Errorf("colorEffect.repeat expects \"forever\" or a non-negative integer, got %q", x)
				}
				spec.repeat = ui.RepeatForever
			default:
				n, ok := propFloatAny(v)
				if !ok || math.IsNaN(n) || math.IsInf(n, 0) || n < 0 || n != math.Trunc(n) || n > 1e6 {
					return nil, fmt.Errorf("colorEffect.repeat expects \"forever\" or a non-negative integer, got %v", v)
				}
				spec.repeat = int(n)
			}
		case "phase":
			f, ok := propFloatAny(v)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > 1 {
				return nil, fmt.Errorf("colorEffect.phase expects a number within 0 and 1, got %v", v)
			}
			spec.phase = float32(f)
		case "active":
			b, err := asBool(v)
			if err != nil {
				return nil, fmt.Errorf("colorEffect.active: %w", err)
			}
			spec.active = b
		default:
			return nil, fmt.Errorf("unknown colorEffect option %q", k)
		}
	}
	if !kindSeen || spec.kind == "" {
		return nil, fmt.Errorf("colorEffect.kind is required")
	}
	if spec.kind != "shimmer" {
		return nil, fmt.Errorf("unknown colorEffect kind %q (only \"shimmer\" is supported)", spec.kind)
	}
	spec.fingerprint = fmt.Sprintf(
		"kind=%s;base=%s;highlight=%s;inactive=%s;reduced=%s;dur=%d;repeat=%d;phase=%.6g;active=%v",
		spec.kind, baseRaw, highlightRaw, inactiveRaw, reducedRaw,
		spec.duration.Milliseconds(), spec.repeat, spec.phase, spec.active,
	)
	return spec, nil
}

// applyColorEffect attaches the native glyph ColorEffect and its phase loop to
// the built element. It runs inside the node's build context so the animated
// loop and reactive effects are owned by the element lifetime and stop on
// unmount/close.
func (a *Adapter) applyColorEffect(el ui.Element, spec *colorEffectSpec) ui.Element {
	if !el.Valid() || spec == nil {
		return el
	}
	// Static fallback color layer: inactive uses inactiveColor (foreground by
	// default); ReduceMotion removes the effect and shows reducedColor. When
	// active with motion, returning an empty attr keeps the element's own style
	// color (whose alpha is the glyph coverage the ColorEffect paints with).
	el = el.Style(s.Dynamic(func() s.Attr {
		c := ui.Current()
		reduced := c != nil && c.Preferences().ReduceMotion
		if !spec.active {
			return s.TextColor(spec.inactiveColor)
		}
		if reduced {
			return s.TextColor(spec.reducedColor)
		}
		return s.Attr{}
	}))
	if !spec.active {
		return el
	}
	sh, err := textShimmerColorEffectShader()
	if err != nil || sh == nil {
		return el
	}
	loop := ui.NewAnimated(0, ui.Animation{})
	period := spec.duration
	if period < time.Millisecond {
		period = time.Millisecond
	}
	frames := []ui.Keyframe{
		{Value: 0},
		{At: period, Value: 1, Ease: ui.Linear},
	}
	opts := ui.KeyframeOptions{Repeat: spec.repeat}
	playing := false
	syncLoop := func(run bool) {
		if run == playing {
			return
		}
		playing = run
		if run {
			loop.Jump(0)
			loop.Play(frames, opts)
		} else {
			loop.Stop()
		}
	}

	ui.Effect(func() {
		c := ui.Current()
		reduced := c != nil && c.Preferences().ReduceMotion
		syncLoop(spec.active && !reduced)
	})
	ui.Effect(func() {
		c := ui.Current()
		reduced := c != nil && c.Preferences().ReduceMotion
		if !spec.active || reduced {
			el.Effect(nil)
			return
		}
		phase := loop.Get() + spec.phase
		if phase >= 1 || phase < 0 {
			phase -= float32(math.Floor(float64(phase)))
		}
		el.Effect(sh.Effect(myshader.Options{Uniforms: map[string]any{
			"Phase":          phase,
			"BaseColor":      spec.baseColor,
			"HighlightColor": spec.highlightColor,
		}}))
	})
	ui.OnCleanup(func() { loop.Stop() })
	return el
}
