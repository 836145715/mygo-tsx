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
// methods (Selectable/Unselectable) rather than style.Attr attributes. They
// are collected from the top-level spec by compileStyleSpecMeta.
type styleFlags struct {
	selectable   bool
	unselectable bool
}

func compileStyleAttrs(spec map[string]any, mode styleMode) ([]s.Attr, error) {
	attrs, _, err := compileStyleAttrsWithFlags(spec, mode)
	return attrs, err
}

func compileStyleAttrsWithFlags(spec map[string]any, mode styleMode) ([]s.Attr, styleFlags, error) {
	var flags styleFlags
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
		return nil, flags, err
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
				return nil, flags, fmt.Errorf("state style %q cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, flags, fmt.Errorf("state style %q expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			if attr, ok := encodeStyleState(key, inner); ok {
				states = append(states, attr)
			}
			continue
		}
		if styleEnterExitKeys[key] {
			if mode == styleModeState {
				return nil, flags, fmt.Errorf("%s cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, flags, fmt.Errorf("%s expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			if attr, ok := encodeStyleEnterExit(key, inner); ok {
				attrs = append(attrs, attr)
			}
			continue
		}
		if stylePrepassKeys[key] {
			// Emitted by compileBorderWidthAttr.
			continue
		}
		if styleMetaKeys[key] {
			if mode == styleModeState {
				return nil, flags, fmt.Errorf("%s cannot be used inside a state, enter, exit or animate style", key)
			}
			if err := encodeStyleMetaKey(key, v, &flags); err != nil {
				return nil, flags, err
			}
			continue
		}
		if styleMotionKeys[key] {
			if mode == styleModeState {
				return nil, flags, fmt.Errorf("%s cannot be nested", key)
			}
			switch styleMotionKind(key) {
			case "animationSpec":
				m, ok := v.(map[string]any)
				if !ok {
					return nil, flags, fmt.Errorf("animate expects an object")
				}
				animateSpec = m
			case "matchId":
				matchVal = v
				hasMatch = true
			}
			continue
		}
		attr, handled, err := encodeStyleProperty(key, v)
		if err != nil {
			return nil, flags, err
		}
		if !handled {
			return nil, flags, fmt.Errorf("unknown style property %q", key)
		}
		attrs = append(attrs, attr)
	}
	if flags.selectable && flags.unselectable {
		return nil, flags, fmt.Errorf("selectable and unselectable cannot both be true")
	}
	attrs = append(attrs, states...)
	if animateSpec != nil || hasMatch {
		tr, err := compileTransition(animateSpec, hasMatch, matchVal)
		if err != nil {
			return nil, flags, fmt.Errorf("animate: %w", err)
		}
		attrs = append(attrs, ui.Animate(tr))
	}
	return attrs, flags, nil
}

// encodeStyleMetaKey applies a top-level element-level flag key.
func encodeStyleMetaKey(key string, v any, flags *styleFlags) error {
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

func compileStyleSpecMeta(spec map[string]any) (s.Attr, styleFlags, error) {
	attrs, flags, err := compileStyleAttrsWithFlags(spec, styleModeFull)
	if err != nil {
		return s.Attr{}, styleFlags{}, &protocol.RenderError{Prop: "style", Message: err.Error()}
	}
	return s.Of(attrs...), flags, nil
}

func styleCacheKey(spec map[string]any) string {
	b, err := json.Marshal(spec)
	if err != nil {
		return fmt.Sprint(spec)
	}
	return string(b)
}
