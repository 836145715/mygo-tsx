package mygo

import (
	"encoding/json"
	"fmt"
	"math"

	"github.com/egoist/mygo/ui"
)

// Declarative paint-time live motion (liveOpacity / livePose props).
//
// Each prop compiles into per-channel MyGo ui.Animated values created inside
// the element's view/build context and attached with ui.LiveOpacity /
// ui.LivePose(ui.AnimatedPose). MyGo advances them on the native frame clock
// (no JS frame callbacks): paint-time pose/opacity changes do not restyle the
// element or run bindings, and LivePose sets the posed paint path (glyphs are
// not LCD-pinned while the pose moves, matching reference ui.LivePose).
//
// Semantics:
//   - on mount: start at `from`, then animate to `to` (or jump straight to
//     `to` when `jump: true`)
//   - on prop update: target/timing changes retarget in place; a changed
//     `restart` scalar jumps back to `from` and plays to `to` in place
//   - reduced motion: default (nonMotion false) settles to `to` immediately,
//     matching MyGo Animated; nonMotion true keeps opacity motion running
//   - cleanup: Animated values are owned by the node's view scope and stop
//     when the node unmounts; NodeRecord drops its runtime on disposal.

const defaultLiveOpacityFrom float32 = 1

const (
	livePoseX uint8 = 1 << iota
	livePoseY
	livePoseScale
	livePoseRotate
)

type liveTiming struct {
	anim        ui.Animation
	fingerprint string
}

type liveOpacitySpec struct {
	from       float32
	to         float32
	timing     liveTiming
	jump       bool
	restartKey string
}

type livePoseValues struct {
	x, y, scale, rotate float32
}

type livePoseSpec struct {
	from       livePoseValues
	to         livePoseValues
	mask       uint8
	timing     liveTiming
	jump       bool
	restartKey string
}

type liveOpacityRuntime struct {
	spec liveOpacitySpec
	anim *ui.Animated
}

type livePoseRuntime struct {
	spec                livePoseSpec
	x, y, scale, rotate *ui.Animated
}

func identityPose() livePoseValues {
	return livePoseValues{scale: 1}
}

func isLiveTimingKey(key string) bool {
	switch key {
	case "duration", "easing", "spring", "delay", "nonMotion":
		return true
	}
	return false
}

func parseLiveTiming(m map[string]any) (liveTiming, error) {
	filtered := make(map[string]any, 5)
	for _, key := range []string{"duration", "easing", "spring", "delay", "nonMotion"} {
		if raw, ok := m[key]; ok {
			filtered[key] = raw
		}
	}
	fp, err := json.Marshal(filtered)
	if err != nil {
		return liveTiming{}, fmt.Errorf("timing: %w", err)
	}
	tr, err := compileTransition(filtered, false, nil)
	if err != nil {
		return liveTiming{}, err
	}
	anim := tr.Animation
	// MyGo's ui.Animated panics on negative durations; reject them as a
	// structured RenderError before they reach the UI thread.
	if anim.Duration < 0 {
		return liveTiming{}, fmt.Errorf("duration must not be negative")
	}
	if anim.Delay < 0 {
		return liveTiming{}, fmt.Errorf("delay must not be negative")
	}
	return liveTiming{anim: anim, fingerprint: string(fp)}, nil
}

func parseLiveRestart(m map[string]any) (string, error) {
	raw, ok := m["restart"]
	if !ok {
		return "", nil
	}
	switch x := raw.(type) {
	case nil:
		return "null", nil
	case string:
		b, err := json.Marshal(x)
		if err != nil {
			return "", err
		}
		return "s:" + string(b), nil
	case bool:
		if x {
			return "b:true", nil
		}
		return "b:false", nil
	default:
		f, ok := propFloatAny(x)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			return "", fmt.Errorf("restart expects a string, number, boolean or null, got %T", raw)
		}
		b, err := json.Marshal(x)
		if err != nil {
			return "", err
		}
		return "n:" + string(b), nil
	}
}

func parseLiveJump(m map[string]any) (bool, error) {
	raw, ok := m["jump"]
	if !ok {
		return false, nil
	}
	b, err := asBool(raw)
	if err != nil {
		return false, fmt.Errorf("jump: %w", err)
	}
	return b, nil
}

// parseLiveOpacitySpec validates a liveOpacity prop without touching the
// window context (safe during prop validation and generated schema tests).
func parseLiveOpacitySpec(v any) (liveOpacitySpec, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return liveOpacitySpec{}, fmt.Errorf("liveOpacity expects an object, got %T", v)
	}
	for key := range m {
		switch key {
		case "from", "to", "jump", "restart":
		default:
			if !isLiveTimingKey(key) {
				return liveOpacitySpec{}, fmt.Errorf("unknown liveOpacity option %q", key)
			}
		}
	}
	toRaw, ok := m["to"]
	if !ok {
		return liveOpacitySpec{}, fmt.Errorf("liveOpacity.to is required")
	}
	to, err := liveFiniteNumber(toRaw, "liveOpacity.to")
	if err != nil {
		return liveOpacitySpec{}, err
	}
	from := defaultLiveOpacityFrom
	if raw, ok := m["from"]; ok {
		from, err = liveFiniteNumber(raw, "liveOpacity.from")
		if err != nil {
			return liveOpacitySpec{}, err
		}
	}
	timing, err := parseLiveTiming(m)
	if err != nil {
		return liveOpacitySpec{}, fmt.Errorf("liveOpacity: %w", err)
	}
	jump, err := parseLiveJump(m)
	if err != nil {
		return liveOpacitySpec{}, fmt.Errorf("liveOpacity.%w", err)
	}
	restart, err := parseLiveRestart(m)
	if err != nil {
		return liveOpacitySpec{}, fmt.Errorf("liveOpacity.%w", err)
	}
	return liveOpacitySpec{
		from:       from,
		to:         to,
		timing:     timing,
		jump:       jump,
		restartKey: restart,
	}, nil
}

func parseLivePoseValues(v any, name string) (livePoseValues, uint8, error) {
	vals := identityPose()
	rawMap, ok := v.(map[string]any)
	if !ok {
		return vals, 0, fmt.Errorf("%s expects an object with x/y/scale/rotate, got %T", name, v)
	}
	for key := range rawMap {
		switch key {
		case "x", "y", "scale", "rotate":
		default:
			return vals, 0, fmt.Errorf("%s: unknown pose property %q", name, key)
		}
	}
	var mask uint8
	for _, ch := range []struct {
		key string
		bit uint8
	}{{"x", livePoseX}, {"y", livePoseY}, {"scale", livePoseScale}, {"rotate", livePoseRotate}} {
		raw, ok := rawMap[ch.key]
		if !ok {
			continue
		}
		f, err := liveFiniteNumber(raw, name+"."+ch.key)
		if err != nil {
			return vals, 0, err
		}
		switch ch.bit {
		case livePoseX:
			vals.x = f
		case livePoseY:
			vals.y = f
		case livePoseScale:
			vals.scale = f
		case livePoseRotate:
			vals.rotate = f
		}
		mask |= ch.bit
	}
	return vals, mask, nil
}

// parseLivePoseSpec validates a livePose prop without touching the window.
func parseLivePoseSpec(v any) (livePoseSpec, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return livePoseSpec{}, fmt.Errorf("livePose expects an object, got %T", v)
	}
	for key := range m {
		switch key {
		case "from", "to", "jump", "restart":
		default:
			if !isLiveTimingKey(key) {
				return livePoseSpec{}, fmt.Errorf("unknown livePose option %q", key)
			}
		}
	}
	spec := livePoseSpec{from: identityPose(), to: identityPose()}
	var fromMask, toMask uint8
	if raw, ok := m["from"]; ok {
		vals, mask, err := parseLivePoseValues(raw, "livePose.from")
		if err != nil {
			return livePoseSpec{}, err
		}
		spec.from, fromMask = vals, mask
	}
	if raw, ok := m["to"]; ok {
		vals, mask, err := parseLivePoseValues(raw, "livePose.to")
		if err != nil {
			return livePoseSpec{}, err
		}
		spec.to, toMask = vals, mask
	}
	spec.mask = fromMask | toMask
	if spec.mask == 0 {
		return livePoseSpec{}, fmt.Errorf("livePose needs at least one pose channel (x, y, scale, rotate) in from or to")
	}
	timing, err := parseLiveTiming(m)
	if err != nil {
		return livePoseSpec{}, fmt.Errorf("livePose: %w", err)
	}
	jump, err := parseLiveJump(m)
	if err != nil {
		return livePoseSpec{}, fmt.Errorf("livePose.%w", err)
	}
	restart, err := parseLiveRestart(m)
	if err != nil {
		return livePoseSpec{}, fmt.Errorf("livePose.%w", err)
	}
	spec.timing = timing
	spec.jump = jump
	spec.restartKey = restart
	return spec, nil
}

func liveFiniteNumber(raw any, name string) (float32, error) {
	f, ok := propFloatAny(raw)
	if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s expects a finite number, got %v", name, raw)
	}
	return float32(f), nil
}

// buildLiveOpacityRuntime creates the native Animated for a node being built
// inside its view context and starts the initial play.
func buildLiveOpacityRuntime(spec liveOpacitySpec) *liveOpacityRuntime {
	anim := ui.NewAnimated(spec.from, ui.Animation{})
	rt := &liveOpacityRuntime{spec: spec, anim: anim}
	if spec.jump {
		anim.Jump(spec.to)
	} else {
		anim.Animate(spec.to, spec.timing.anim)
	}
	return rt
}

func (r *liveOpacityRuntime) update(next liveOpacitySpec) {
	prev := r.spec
	r.spec = next
	switch {
	case next.jump:
		r.anim.Jump(next.to)
	case prev.restartKey != next.restartKey:
		r.anim.Jump(next.from)
		r.anim.Animate(next.to, next.timing.anim)
	case prev.to != next.to || prev.timing.fingerprint != next.timing.fingerprint:
		r.anim.Animate(next.to, next.timing.anim)
	}
}

// buildLivePoseRuntime creates one native Animated per pose channel used by
// the spec and attaches them through ui.LivePose(ui.AnimatedPose).
func buildLivePoseRuntime(spec livePoseSpec) *livePoseRuntime {
	rt := &livePoseRuntime{spec: spec}
	if spec.mask&livePoseX != 0 {
		rt.x = ui.NewAnimated(spec.from.x, ui.Animation{})
	}
	if spec.mask&livePoseY != 0 {
		rt.y = ui.NewAnimated(spec.from.y, ui.Animation{})
	}
	if spec.mask&livePoseScale != 0 {
		rt.scale = ui.NewAnimated(spec.from.scale, ui.Animation{})
	}
	if spec.mask&livePoseRotate != 0 {
		rt.rotate = ui.NewAnimated(spec.from.rotate, ui.Animation{})
	}
	rt.each(func(anim *ui.Animated, from, to float32) {
		if spec.jump {
			anim.Jump(to)
		} else {
			anim.Animate(to, spec.timing.anim)
		}
	})
	return rt
}

func (r *livePoseRuntime) each(fn func(anim *ui.Animated, from, to float32)) {
	if r.x != nil {
		fn(r.x, r.spec.from.x, r.spec.to.x)
	}
	if r.y != nil {
		fn(r.y, r.spec.from.y, r.spec.to.y)
	}
	if r.scale != nil {
		fn(r.scale, r.spec.from.scale, r.spec.to.scale)
	}
	if r.rotate != nil {
		fn(r.rotate, r.spec.from.rotate, r.spec.to.rotate)
	}
}

func (r *livePoseRuntime) animatedPose() ui.AnimatedPose {
	return ui.AnimatedPose{X: r.x, Y: r.y, Scale: r.scale, Rotate: r.rotate}
}

func (r *livePoseRuntime) update(next livePoseSpec) {
	prev := r.spec
	r.spec = next
	if next.mask != prev.mask {
		// The caller rebuilds the node when the channel set changes so the
		// AnimatedPose composition is reattached.
		return
	}
	switch {
	case next.jump:
		r.each(func(anim *ui.Animated, _, to float32) { anim.Jump(to) })
	case prev.restartKey != next.restartKey:
		r.each(func(anim *ui.Animated, from, to float32) {
			anim.Jump(from)
			anim.Animate(to, next.timing.anim)
		})
	case prev.to != next.to || prev.timing.fingerprint != next.timing.fingerprint:
		r.each(func(anim *ui.Animated, _, to float32) { anim.Animate(to, next.timing.anim) })
	}
}
