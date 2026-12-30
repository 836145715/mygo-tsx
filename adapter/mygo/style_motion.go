package mygo

import (
	"fmt"
	"math"
	"strconv"
	"time"

	"github.com/egoist/mygo/ui"
)

// matchID is the adapter's own private type for Transition.Match identities,
// so a matchId can never accidentally equal another app's Match identity.
type matchID string

// compileTransition maps the declarative animate/matchId spec onto MyGo's
// ui.Transition / ui.Animation. Aliasing the supported fields keeps this
// mapping honest: no frame-by-frame interpolation is exposed to JS.
func compileTransition(spec map[string]any, hasMatch bool, matchVal any) (*ui.Transition, error) {
	tr := &ui.Transition{}
	if hasMatch {
		switch x := matchVal.(type) {
		case string:
			if x == "" {
				return nil, fmt.Errorf("matchId must not be empty")
			}
			tr.Match = matchID(x)
		case float64:
			tr.Match = matchID(strconv.FormatFloat(x, 'f', -1, 64))
		case int:
			tr.Match = matchID(strconv.Itoa(x))
		default:
			return nil, fmt.Errorf("matchId expects a string or number, got %T", matchVal)
		}
	}
	if spec == nil {
		return tr, nil
	}
	// Animation configuration: either a curve (duration/easing) or a spring.
	var anim ui.Animation
	hasCurve := false
	hasSpring := false
	if raw, ok := spec["duration"]; ok {
		ms, err := transitionDuration(raw, "duration")
		if err != nil {
			return nil, err
		}
		anim.Duration = ms
		hasCurve = true
	}
	if raw, ok := spec["easing"]; ok {
		ease, err := compileEasing(raw)
		if err != nil {
			return nil, err
		}
		anim.Ease = ease
	}
	if raw, ok := spec["spring"]; ok {
		so, err := compileSpring(raw)
		if err != nil {
			return nil, err
		}
		anim.Spring = so
		hasSpring = true
	}
	if hasCurve && hasSpring {
		return nil, fmt.Errorf("use either duration or spring, not both")
	}
	if raw, ok := spec["delay"]; ok {
		ms, err := transitionDuration(raw, "delay")
		if err != nil {
			return nil, err
		}
		if ms < 0 {
			return nil, fmt.Errorf("delay must not be negative")
		}
		anim.Delay = ms
	}
	if raw, ok := spec["nonMotion"]; ok {
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("nonMotion expects a boolean")
		}
		anim.NonMotion = b
	}
	if raw, ok := spec["oklab"]; ok {
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("oklab expects a boolean")
		}
		anim.Oklab = b
	}
	tr.Animation = anim

	boolKeys := map[string]*bool{
		"colors":       &tr.Colors,
		"opacity":      &tr.Opacity,
		"radius":       &tr.Radius,
		"shadow":       &tr.Shadow,
		"pose":         &tr.Pose,
		"position":     &tr.Position,
		"size":         &tr.Size,
		"width":        &tr.Width,
		"height":       &tr.Height,
		"clipInset":    &tr.ClipInset,
		"afterExits":   &tr.AfterExits,
		"flip":         &tr.Flip,
		"fly":          &tr.Fly,
		"scaleContent": &tr.ScaleContent,
	}
	for key, target := range boolKeys {
		raw, ok := spec[key]
		if !ok {
			continue
		}
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("%s expects a boolean", key)
		}
		*target = b
	}
	if raw, ok := spec["exitDuration"]; ok {
		ms, err := transitionDuration(raw, "exitDuration")
		if err != nil {
			return nil, err
		}
		tr.ExitDuration = ms
	}
	if raw, ok := spec["exitEasing"]; ok {
		ease, err := compileEasing(raw)
		if err != nil {
			return nil, fmt.Errorf("exitEasing: %w", err)
		}
		tr.ExitEase = ease
	}
	if raw, ok := spec["exitDelay"]; ok {
		ms, err := transitionDuration(raw, "exitDelay")
		if err != nil {
			return nil, err
		}
		tr.ExitDelay = ms
	}
	for key := range spec {
		switch key {
		case "duration", "easing", "spring", "delay", "nonMotion", "oklab",
			"exitDuration", "exitEasing", "exitDelay":
			continue
		}
		if _, ok := boolKeys[key]; !ok {
			return nil, fmt.Errorf("unknown animation option %q", key)
		}
	}
	return tr, nil
}

func transitionDuration(v any, key string) (time.Duration, error) {
	f, ok := propFloatAny(v)
	if !ok {
		return 0, fmt.Errorf("%s expects a number of milliseconds, got %T", key, v)
	}
	if math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s must be finite", key)
	}
	ms := math.Round(f)
	if math.Abs(ms) > float64(10*time.Minute/time.Millisecond) {
		return 0, fmt.Errorf("%s is too large", key)
	}
	return time.Duration(ms) * time.Millisecond, nil
}

func springPreset(name string) (ui.SpringOptions, bool) {
	switch name {
	case "smooth":
		return ui.SpringOptions{Duration: 400 * time.Millisecond}, true
	case "snappy":
		return ui.SpringOptions{Duration: 260 * time.Millisecond}, true
	case "morph":
		return ui.SpringOptions{Duration: 420 * time.Millisecond}, true
	case "bouncy":
		return ui.Bouncy.Spring, true
	default:
		return ui.SpringOptions{}, false
	}
}

func compileSpring(v any) (ui.SpringOptions, error) {
	switch x := v.(type) {
	case string:
		if so, ok := springPreset(x); ok {
			return so, nil
		}
		return ui.SpringOptions{}, fmt.Errorf("unknown spring preset %q (want smooth, snappy, morph or bouncy)", x)
	case map[string]any:
		so, _ := springPreset("smooth")
		preset := ""
		if raw, ok := x["preset"]; ok {
			s, ok := raw.(string)
			if !ok {
				return ui.SpringOptions{}, fmt.Errorf("spring.preset expects a string")
			}
			preset = s
			if p, ok := springPreset(s); ok {
				so = p
			} else {
				return ui.SpringOptions{}, fmt.Errorf("unknown spring preset %q (want smooth, snappy, morph or bouncy)", s)
			}
		}
		physical := false
		if raw, ok := x["stiffness"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.stiffness expects a non-negative number")
			}
			so.Stiffness = f
			physical = true
		}
		if raw, ok := x["damping"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.damping expects a non-negative number")
			}
			so.Damping = f
			physical = true
		}
		if raw, ok := x["mass"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.mass expects a non-negative number")
			}
			so.Mass = f
		}
		if raw, ok := x["duration"]; ok {
			ms, err := transitionDuration(raw, "spring.duration")
			if err != nil {
				return ui.SpringOptions{}, err
			}
			if ms < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.duration must not be negative")
			}
			so.Duration = ms
		}
		if raw, ok := x["bounce"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f <= -1 || f >= 1 {
				return ui.SpringOptions{}, fmt.Errorf("spring.bounce must be between -1 and 1")
			}
			so.Bounce = f
		}
		if raw, ok := x["precision"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.precision expects a non-negative number")
			}
			so.Precision = f
		}
		if _, ok := x["delay"]; ok {
			return ui.SpringOptions{}, fmt.Errorf("spring.delay is not supported; use animate.delay")
		}
		// MyGo panics when Duration/Bounce are combined with physical
		// stiffness/damping. Reject the invalid combination here as a
		// structured RenderError instead of panicking on the UI thread.
		if physical {
			if preset != "" {
				return ui.SpringOptions{}, fmt.Errorf("spring.preset cannot be combined with stiffness/damping")
			}
			if _, hasDur := x["duration"]; hasDur {
				return ui.SpringOptions{}, fmt.Errorf("spring.duration cannot be combined with stiffness/damping")
			}
			if _, hasBounce := x["bounce"]; hasBounce {
				return ui.SpringOptions{}, fmt.Errorf("spring.bounce cannot be combined with stiffness/damping")
			}
			so.Duration = 0
			so.Bounce = 0
		}
		for key := range x {
			switch key {
			case "preset", "duration", "bounce", "mass", "stiffness", "damping", "precision":
			default:
				return ui.SpringOptions{}, fmt.Errorf("unknown spring option %q", key)
			}
		}
		return so, nil
	default:
		return ui.SpringOptions{}, fmt.Errorf("spring expects a preset string or an object, got %T", v)
	}
}

func compileEasing(v any) (ui.Easing, error) {
	switch x := v.(type) {
	case string:
		switch x {
		case "linear":
			return ui.Linear, nil
		case "easeIn", "ease-in":
			return ui.EaseIn, nil
		case "easeOut", "ease-out":
			return ui.EaseOut, nil
		case "easeInOut", "ease-in-out", "ease":
			return ui.EaseInOut, nil
		case "bounce":
			return ui.Bounce(ui.EaseOut), nil
		default:
			return nil, fmt.Errorf("unknown easing %q (want linear, easeIn, easeOut, easeInOut, bounce or [x1,y1,x2,y2])", x)
		}
	case []any:
		if len(x) != 4 {
			return nil, fmt.Errorf("cubic bezier easing expects [x1, y1, x2, y2]")
		}
		vals := make([]float64, 4)
		for i, raw := range x {
			f, ok := propFloatAny(raw)
			if !ok {
				return nil, fmt.Errorf("cubic bezier easing expects numbers")
			}
			vals[i] = f
		}
		if vals[0] < 0 || vals[0] > 1 || vals[2] < 0 || vals[2] > 1 {
			return nil, fmt.Errorf("cubic bezier x1 and x2 must be within 0 and 1")
		}
		return ui.CubicBezier(float32(vals[0]), float32(vals[1]), float32(vals[2]), float32(vals[3])), nil
	default:
		return nil, fmt.Errorf("easing expects a name or [x1,y1,x2,y2], got %T", v)
	}
}
