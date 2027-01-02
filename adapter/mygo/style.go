package mygo

import (
	"encoding/json"
	"fmt"
	"math"
	"sort"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

type styleMode int

const (
	// styleModeFull compiles a base style: geometry/paint attributes, state
	// styles, Enter/Exit, Animate and Match.
	styleModeFull styleMode = iota
	// styleModeState compiles constant attributes used inside a state,
	// Enter or Exit (states and animation declarations cannot nest).
	styleModeState
)

// styleFlags are element-level style intents that MyGo exposes as Element
// methods (Selectable/Unselectable/FocusRing*) rather than style.Attr
// attributes, plus a fingerprint of the native keyframe loop spec (which is
// materialized per element at build time because ui.Animated is owned by a
// window context and cannot be shared through the style cache). They are
// collected from the top-level spec by compileStyleSpecMeta.
type styleFlags struct {
	selectable         bool
	unselectable       bool
	focusRingSet       bool
	focusRingShow      bool
	focusRingOffsetSet bool
	focusRingOffset    float32
	focusRingColor     string
	keyframesKey       string
	colorEffectKey     string
}

// compiledStyleInfo carries the non-attribute metadata of a compiled style.
type compiledStyleInfo struct {
	flags       styleFlags
	keyframes   *keyframeSpec
	colorEffect *colorEffectSpec
	// preset is the optional style layer compiled from the top-level preset
	// key. The adapter applies it before the main style so a motion preset can
	// start Enter while the main face governs Exit, as layered MyGo styles do.
	preset    s.Attr
	hasPreset bool
}

func compileStyleAttrs(spec map[string]any, mode styleMode) ([]s.Attr, error) {
	attrs, _, err := compileStyleAttrsWithFlags(spec, mode)
	return attrs, err
}

func compileStyleAttrsWithFlags(spec map[string]any, mode styleMode) ([]s.Attr, styleFlags, error) {
	attrs, info, err := compileStyleAttrsInfo(spec, mode)
	return attrs, info.flags, err
}

func compileStyleAttrsInfo(spec map[string]any, mode styleMode) ([]s.Attr, compiledStyleInfo, error) {
	var info compiledStyleInfo
	flags := &info.flags
	keys := make([]string, 0, len(spec))
	for k := range spec {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	attrs := make([]s.Attr, 0, len(keys))
	// MyGo exposes border widths as one all-edges attribute, so borderWidth
	// and the per-side border*Width keys are merged into one attr before the
	// loop. Other properties keep their sorted-key emission order.
	borderAttr, err := compileBorderWidthAttr(spec)
	if err != nil {
		return nil, info, err
	}
	if borderAttr != nil {
		attrs = append(attrs, *borderAttr)
	}
	// States are emitted last so they override base properties (MyGo later
	// attributes win).
	var states []s.Attr
	var animateSpec map[string]any
	var matchVal any
	hasMatch := false
	for _, key := range keys {
		v := spec[key]
		// The key tables and base-property dispatch below are generated from
		// schema/native/styles.json (adapter/mygo/style_generated.go). Complex
		// value encoders referenced by the schema stay hand-written in
		// style_values.go and style_encoders.go.
		if styleStateKeys[key] {
			if mode == styleModeState {
				return nil, info, fmt.Errorf("state style %q cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, info, fmt.Errorf("state style %q expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, info, fmt.Errorf("%s: %w", key, err)
			}
			if attr, ok := encodeStyleState(key, inner); ok {
				states = append(states, attr)
			}
			continue
		}
		if styleEnterExitKeys[key] {
			if mode == styleModeState {
				return nil, info, fmt.Errorf("%s cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, info, fmt.Errorf("%s expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, info, fmt.Errorf("%s: %w", key, err)
			}
			if attr, ok := encodeStyleEnterExit(key, inner); ok {
				attrs = append(attrs, attr)
			}
			continue
		}
		if key == "preset" {
			if mode == styleModeState {
				return nil, info, fmt.Errorf("preset cannot be nested")
			}
			if _, ok := v.(map[string]any); !ok {
				return nil, info, fmt.Errorf("preset expects an object")
			}
		}
		if stylePrepassKeys[key] {
			// Border widths are emitted by compileBorderWidthAttr; preset is
			// compiled once after the property loop as a separate style layer.
			continue
		}
		if styleMetaKeys[key] {
			if mode == styleModeState {
				return nil, info, fmt.Errorf("%s cannot be used inside a state, enter, exit or animate style", key)
			}
			if err := encodeStyleMetaKey(key, v, flags); err != nil {
				return nil, info, err
			}
			continue
		}
		if styleMotionKeys[key] {
			if mode == styleModeState {
				return nil, info, fmt.Errorf("%s cannot be nested", key)
			}
			switch styleMotionKind(key) {
			case "animationSpec":
				m, ok := v.(map[string]any)
				if !ok {
					return nil, info, fmt.Errorf("animate expects an object")
				}
				animateSpec = m
			case "matchId":
				matchVal = v
				hasMatch = true
			case "keyframeSpec":
				kf, err := parseKeyframeSpec(v)
				if err != nil {
					return nil, info, fmt.Errorf("%s: %w", key, err)
				}
				info.keyframes = kf
				info.flags.keyframesKey = kf.fingerprint
			case "colorEffectSpec":
				ce, err := parseColorEffectSpec(v)
				if err != nil {
					return nil, info, fmt.Errorf("%s: %w", key, err)
				}
				info.colorEffect = ce
				info.flags.colorEffectKey = ce.fingerprint
			}
			continue
		}
		attr, handled, err := encodeStyleProperty(key, v)
		if err != nil {
			return nil, info, err
		}
		if !handled {
			return nil, info, fmt.Errorf("unknown style property %q", key)
		}
		attrs = append(attrs, attr)
	}
	if rawPreset, ok := spec["preset"]; ok {
		if mode == styleModeState {
			return nil, info, fmt.Errorf("preset cannot be nested")
		}
		presetSpec, ok := rawPreset.(map[string]any)
		if !ok {
			return nil, info, fmt.Errorf("preset expects an object")
		}
		presetAttr, presetInfo, err := compileStylePresetSpec(presetSpec)
		if err != nil {
			return nil, info, fmt.Errorf("preset: %w", err)
		}
		if presetInfo.hasPreset {
			return nil, info, fmt.Errorf("preset cannot contain another preset")
		}
		info.preset = presetAttr
		info.hasPreset = true
	}
	if info.flags.selectable && info.flags.unselectable {
		return nil, info, fmt.Errorf("selectable and unselectable cannot both be true")
	}
	attrs = append(attrs, states...)
	if animateSpec != nil || hasMatch {
		tr, err := compileTransition(animateSpec, hasMatch, matchVal)
		if err != nil {
			return nil, info, fmt.Errorf("animate: %w", err)
		}
		attrs = append(attrs, ui.Animate(tr))
	}
	return attrs, info, nil
}

// encodeStyleMetaKey applies a top-level element-level flag key.
func encodeStyleMetaKey(key string, v any, flags *styleFlags) error {
	switch key {
	case "focusRing":
		return parseFocusRingMeta(v, flags)
	}
	b, err := asBool(v)
	if err != nil {
		return fmt.Errorf("%s: %w", key, err)
	}
	switch key {
	case "selectable":
		flags.selectable = b
	case "unselectable":
		flags.unselectable = b
	default:
		return fmt.Errorf("unknown style meta property %q", key)
	}
	return nil
}

// parseFocusRingMeta parses the top-level focusRing style spec into element
// ring flags: false hides the native ring, true keeps it, an object customizes
// the native ring color/offset (Element.FocusRing/FocusRingColor/FocusRingOffset).
func parseFocusRingMeta(v any, flags *styleFlags) error {
	if b, ok := v.(bool); ok {
		flags.focusRingSet = true
		flags.focusRingShow = b
		flags.focusRingOffsetSet = false
		flags.focusRingOffset = 0
		flags.focusRingColor = ""
		return nil
	}
	m, ok := v.(map[string]any)
	if !ok {
		return fmt.Errorf("focusRing expects a boolean or object, got %T", v)
	}
	flags.focusRingSet = true
	flags.focusRingShow = true
	for k, raw := range m {
		switch k {
		case "color":
			str, err := asString(raw)
			if err != nil {
				return fmt.Errorf("focusRing.color: %w", err)
			}
			if _, err := resolveColor(str); err != nil {
				return fmt.Errorf("focusRing.color: %w", err)
			}
			flags.focusRingColor = str
		case "offset":
			f, err := asFloat(raw)
			if err != nil {
				return fmt.Errorf("focusRing.offset expects a number: %w", err)
			}
			if math.IsNaN(float64(f)) || math.IsInf(float64(f), 0) {
				return fmt.Errorf("focusRing.offset must be finite")
			}
			flags.focusRingOffsetSet = true
			flags.focusRingOffset = f
		default:
			return fmt.Errorf("unknown focusRing property %q", k)
		}
	}
	return nil
}

// compileBorderWidthAttr merges borderWidth and per-side border*Width values
// into one MyGo BorderWidth attribute. Returns nil when none are present.
func compileBorderWidthAttr(spec map[string]any) (*s.Attr, error) {
	keys := []string{"borderWidth", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"}
	hasAny := false
	hasSide := false
	for _, k := range keys {
		if _, ok := spec[k]; ok {
			hasAny = true
			if k != "borderWidth" {
				hasSide = true
			}
		}
	}
	if !hasAny {
		return nil, nil
	}
	if !hasSide {
		n, err := asFloat(spec["borderWidth"])
		if err != nil {
			return nil, fmt.Errorf("borderWidth: %w", err)
		}
		if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n < 0 {
			return nil, fmt.Errorf("borderWidth must be a non-negative finite number, got %v", spec["borderWidth"])
		}
		attr := s.BorderWidth(n)
		return &attr, nil
	}
	base := float32(0)
	if raw, ok := spec["borderWidth"]; ok {
		n, err := asFloat(raw)
		if err != nil {
			return nil, fmt.Errorf("borderWidth: %w", err)
		}
		if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n < 0 {
			return nil, fmt.Errorf("borderWidth must be a non-negative finite number, got %v", raw)
		}
		base = n
	}
	sides := [4]float32{base, base, base, base}
	sideKeys := [4]string{"borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"}
	for i, k := range sideKeys {
		raw, ok := spec[k]
		if !ok {
			continue
		}
		n, err := asFloat(raw)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", k, err)
		}
		if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n < 0 {
			return nil, fmt.Errorf("%s must be a non-negative finite number, got %v", k, raw)
		}
		sides[i] = n
	}
	attr := s.BorderWidth(sides[0], sides[1], sides[2], sides[3])
	return &attr, nil
}

func compileStyleSpec(spec map[string]any) (s.Attr, error) {
	attr, _, err := compileStyleSpecMeta(spec)
	return attr, err
}

// compileStylePresetValue compiles the top-level preset style property. The
// schema references this encoder so stylegen can verify the style surface;
// compileStyleAttrsInfo handles the key before property dispatch because the
// preset lands in its own style layer instead of the main attribute bundle.
func compileStylePresetValue(v any) (s.Attr, error) {
	spec, ok := v.(map[string]any)
	if !ok {
		return s.Attr{}, fmt.Errorf("preset expects an object")
	}
	attr, info, err := compileStylePresetSpec(spec)
	if err != nil {
		return s.Attr{}, err
	}
	if info.hasPreset {
		return s.Attr{}, fmt.Errorf("preset cannot contain another preset")
	}
	return attr, nil
}

func compileStylePresetSpec(spec map[string]any) (s.Attr, compiledStyleInfo, error) {
	attrs, info, err := compileStyleAttrsInfo(spec, styleModeFull)
	if err != nil {
		return s.Attr{}, compiledStyleInfo{}, err
	}
	return s.Of(attrs...), info, nil
}

func compileStyleSpecMeta(spec map[string]any) (s.Attr, styleFlags, error) {
	attr, info, err := compileStyleSpecInfo(spec)
	return attr, info.flags, err
}

// compileStyleSpecInfo compiles a full style spec and keeps the per-element
// loop metadata that the style cache cannot share (ui.Animated lives in a
// MyGo window context). compileStyleSpecMeta keeps the older flag-only shape.
func compileStyleSpecInfo(spec map[string]any) (s.Attr, compiledStyleInfo, error) {
	attrs, info, err := compileStyleAttrsInfo(spec, styleModeFull)
	if err != nil {
		return s.Attr{}, compiledStyleInfo{}, &protocol.RenderError{Prop: "style", Message: err.Error()}
	}
	return s.Of(attrs...), info, nil
}

func styleCacheKey(spec map[string]any) string {
	b, err := json.Marshal(spec)
	if err != nil {
		return fmt.Sprint(spec)
	}
	return string(b)
}
