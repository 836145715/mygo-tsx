package mygo

import (
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/egoist/mygo/ui"
)

// Declarative keyframe loops. A style spec with `keyframes` is compiled into
// keyframe tracks (validated at style compile time, so bad props surface as
// structured RenderError) and materialized per element at build time as MyGo
// ui.Animated sequences attached with ui.LiveOpacity / ui.LivePose. MyGo runs
// the interpolation on its native frame clock; JS never sees a frame callback.
//
// ui.Animated is owned by the window/view context that creates it, so it is
// never stored in the shared compiled style cache; the style flags carry only
// a fingerprint used to decide whether a dynamic style change must rebuild
// the element (dropping the old loop and its cleanup owner).

type keyframeSpec struct {
	duration    time.Duration
	options     ui.KeyframeOptions
	tracks      map[string][]ui.Keyframe
	fingerprint string
}

var keyframeChannels = []string{"opacity", "rotate", "scale", "x", "y"}

// parseKeyframeSpec validates a keyframes style value without touching the
// window context (safe during style compilation and schema tests).
func parseKeyframeSpec(raw any) (*keyframeSpec, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("keyframes expects an object, got %T", raw)
	}
	allowed := map[string]bool{
		"duration": true, "easing": true, "repeat": true, "alternate": true,
		"delay": true, "repeatDelay": true, "nonMotion": true,
		"opacity": true, "rotate": true, "scale": true, "x": true, "y": true,
	}
	for k := range m {
		if !allowed[k] {
			return nil, fmt.Errorf("unknown keyframes option %q", k)
		}
	}
	durRaw, ok := m["duration"]
	if !ok {
		return nil, fmt.Errorf("keyframes.duration is required")
	}
	durMsF, ok := propFloatAny(durRaw)
	if !ok || math.IsNaN(durMsF) || math.IsInf(durMsF, 0) || durMsF <= 0 {
		return nil, fmt.Errorf("duration must be a positive number of milliseconds, got %v", durRaw)
	}
	if durMsF > 600000 {
		return nil, fmt.Errorf("duration is too large (max 600000 ms)")
	}
	durMs := int64(math.Round(durMsF))
	if durMs < 1 {
		return nil, fmt.Errorf("duration must be at least 1 millisecond")
	}
	spec := &keyframeSpec{
		duration: time.Duration(durMs) * time.Millisecond,
		tracks:   make(map[string][]ui.Keyframe),
	}

	var fp strings.Builder
	fmt.Fprintf(&fp, "d=%d;", durMs)

	// Default easing for frames that do not carry their own.
	var defaultEase ui.Easing
	defaultEaseKey := "linear"
	if rawEase, ok := m["easing"]; ok {
		e, key, err := keyframeEase(rawEase)
		if err != nil {
			return nil, fmt.Errorf("keyframes.easing: %w", err)
		}
		defaultEase, defaultEaseKey = e, key
	}
	fmt.Fprintf(&fp, "e=%s;", defaultEaseKey)

	// Repeat: "forever" or a non-negative integer count after the first play.
	if rawRep, ok := m["repeat"]; ok {
		switch x := rawRep.(type) {
		case string:
			if x != "forever" {
				return nil, fmt.Errorf("repeat expects \"forever\" or a non-negative integer, got %q", x)
			}
			spec.options.Repeat = ui.RepeatForever
		default:
			n, ok := propFloatAny(rawRep)
			if !ok || math.IsNaN(n) || math.IsInf(n, 0) || n < 0 || n != math.Trunc(n) || n > 1e6 {
				return nil, fmt.Errorf("repeat expects \"forever\" or a non-negative integer, got %v", rawRep)
			}
			spec.options.Repeat = int(n)
		}
	}
	if rawAlt, ok := m["alternate"]; ok {
		b, err := asBool(rawAlt)
		if err != nil {
			return nil, fmt.Errorf("keyframes.alternate: %w", err)
		}
		spec.options.Alternate = b
	}
	if rawNM, ok := m["nonMotion"]; ok {
		b, err := asBool(rawNM)
		if err != nil {
			return nil, fmt.Errorf("keyframes.nonMotion: %w", err)
		}
		spec.options.NonMotion = b
	}
	for _, key := range []string{"delay", "repeatDelay"} {
		rawDelay, ok := m[key]
		if !ok {
			continue
		}
		msF, ok := propFloatAny(rawDelay)
		if !ok || math.IsNaN(msF) || math.IsInf(msF, 0) || msF < 0 || msF > 600000 {
			return nil, fmt.Errorf("keyframes.%s expects a non-negative number of milliseconds up to 600000, got %v", key, rawDelay)
		}
		d := time.Duration(int64(math.Round(msF))) * time.Millisecond
		if key == "delay" {
			spec.options.Delay = d
		} else {
			spec.options.RepeatDelay = d
		}
	}
	fmt.Fprintf(&fp, "r=%d;a=%v;dl=%d;rd=%d;nm=%v;",
		spec.options.Repeat, spec.options.Alternate, spec.options.Delay.Milliseconds(), spec.options.RepeatDelay.Milliseconds(), spec.options.NonMotion)

	for _, ch := range keyframeChannels {
		rawTrack, ok := m[ch]
		if !ok {
			continue
		}
		frames, err := parseKeyframeTrack(ch, rawTrack, durMs, defaultEase, defaultEaseKey, &fp)
		if err != nil {
			return nil, err
		}
		spec.tracks[ch] = frames
	}
	if len(spec.tracks) == 0 {
		return nil, fmt.Errorf("keyframes expects at least one channel (opacity, rotate, scale, x or y)")
	}
	spec.fingerprint = fp.String()
	return spec, nil
}

func parseKeyframeTrack(channel string, raw any, durMs int64, defaultEase ui.Easing, defaultEaseKey string, fp *strings.Builder) ([]ui.Keyframe, error) {
	arr, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("keyframes.%s expects an array of values or {at, value} frames, got %T", channel, raw)
	}
	if len(arr) < 2 {
		return nil, fmt.Errorf("keyframes.%s needs at least two frames, got %d", channel, len(arr))
	}
	_, explicit := arr[0].(map[string]any)
	if explicit {
		return parseExplicitKeyframeTrack(channel, arr, durMs, defaultEase, defaultEaseKey, fp)
	}
	vals := make([]float64, len(arr))
	for i, rawV := range arr {
		f, ok := propFloatAny(rawV)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			if _, isMap := rawV.(map[string]any); isMap {
				return nil, fmt.Errorf("keyframes.%s mixes numbers and frame objects", channel)
			}
			return nil, fmt.Errorf("keyframes.%s value %d expects a finite number, got %T", channel, i, rawV)
		}
		vals[i] = f
	}
	frames := make([]ui.Keyframe, len(arr))
	prevAt := int64(-1)
	for i, val := range vals {
		var at int64
		if i == len(arr)-1 {
			at = durMs
		} else {
			at = int64(math.Round(float64(durMs) * float64(i) / float64(len(arr)-1)))
		}
		if at <= prevAt {
			return nil, fmt.Errorf("keyframes.%s frames are too dense for duration %dms (keyframe times must be at least 1ms apart)", channel, durMs)
		}
		prevAt = at
		frames[i] = ui.Keyframe{At: time.Duration(at) * time.Millisecond, Value: float32(val), Ease: defaultEase}
		fmt.Fprintf(fp, "%s:%d=%v@%s;", channel, at, val, defaultEaseKey)
	}
	return frames, nil
}

func parseExplicitKeyframeTrack(channel string, arr []any, durMs int64, defaultEase ui.Easing, defaultEaseKey string, fp *strings.Builder) ([]ui.Keyframe, error) {
	frames := make([]ui.Keyframe, 0, len(arr))
	prevAtF := -1.0
	prevAtMs := int64(-1)
	for i, item := range arr {
		m, ok := item.(map[string]any)
		if !ok {
			return nil, fmt.Errorf("keyframes.%s mixes numbers and frame objects", channel)
		}
		for k := range m {
			switch k {
			case "at", "value", "easing":
			default:
				return nil, fmt.Errorf("unknown keyframe frame property %q", k)
			}
		}
		atRaw, ok := m["at"]
		if !ok {
			return nil, fmt.Errorf("keyframes.%s frame %d is missing at", channel, i)
		}
		atF, ok := propFloatAny(atRaw)
		if !ok || math.IsNaN(atF) || math.IsInf(atF, 0) || atF < 0 || atF > 1 {
			return nil, fmt.Errorf("keyframes.%s frame %d at expects a number within 0 and 1, got %v", channel, i, atRaw)
		}
		if i == 0 && atF != 0 {
			return nil, fmt.Errorf("keyframes.%s first frame at must be 0, got %v", channel, atF)
		}
		if i == len(arr)-1 && atF != 1 {
			return nil, fmt.Errorf("keyframes.%s last frame at must be 1, got %v", channel, atF)
		}
		if i > 0 && atF <= prevAtF {
			return nil, fmt.Errorf("keyframes.%s frame %d at %v must be after the previous frame %v", channel, i, atF, prevAtF)
		}
		prevAtF = atF
		valRaw, ok := m["value"]
		if !ok {
			return nil, fmt.Errorf("keyframes.%s frame %d is missing value", channel, i)
		}
		val, ok := propFloatAny(valRaw)
		if !ok || math.IsNaN(val) || math.IsInf(val, 0) {
			return nil, fmt.Errorf("keyframes.%s frame %d value expects a finite number, got %v", channel, i, valRaw)
		}
		ease := defaultEase
		easeKey := defaultEaseKey
		if rawEase, ok := m["easing"]; ok {
			e, key, err := keyframeEase(rawEase)
			if err != nil {
				return nil, fmt.Errorf("keyframes.%s frame %d easing: %w", channel, i, err)
			}
			ease, easeKey = e, key
		}
		atMs := int64(math.Round(float64(durMs) * atF))
		if atMs <= prevAtMs {
			return nil, fmt.Errorf("keyframes.%s frame %d times are too dense for duration %dms (at least 1ms apart)", channel, i, durMs)
		}
		prevAtMs = atMs
		frames = append(frames, ui.Keyframe{At: time.Duration(atMs) * time.Millisecond, Value: float32(val), Ease: ease})
		fmt.Fprintf(fp, "%s:%d=%v@%s;", channel, atMs, val, easeKey)
	}
	return frames, nil
}

func keyframeEase(raw any) (ui.Easing, string, error) {
	e, err := compileEasing(raw)
	if err != nil {
		return nil, "", err
	}
	return e, keyframeEaseKey(raw), nil
}

func keyframeEaseKey(raw any) string {
	switch x := raw.(type) {
	case nil:
		return "linear"
	case string:
		return x
	case []any:
		return fmt.Sprintf("%v", x)
	case []float64:
		return fmt.Sprintf("%v", x)
	default:
		return fmt.Sprint(raw)
	}
}

// applyKeyframes materializes the native animated values for one element.
// It must run inside a MyGo view/build context (inside buildNode): the
// animated sequences register their cleanup with the current owner, so
// unmounting the node/branch stops the loop and releases its frame requests.
func applyKeyframes(el ui.Element, spec *keyframeSpec) ui.Element {
	if !el.Valid() || spec == nil {
		return el
	}
	if frames, ok := spec.tracks["opacity"]; ok {
		el = el.Style(ui.LiveOpacity(ui.Keyframes(frames, spec.options)))
	}
	var pose ui.AnimatedPose
	hasPose := false
	if frames, ok := spec.tracks["x"]; ok {
		pose.X = ui.Keyframes(frames, spec.options)
		hasPose = true
	}
	if frames, ok := spec.tracks["y"]; ok {
		pose.Y = ui.Keyframes(frames, spec.options)
		hasPose = true
	}
	if frames, ok := spec.tracks["scale"]; ok {
		pose.Scale = ui.Keyframes(frames, spec.options)
		hasPose = true
	}
	if frames, ok := spec.tracks["rotate"]; ok {
		pose.Rotate = ui.Keyframes(frames, spec.options)
		hasPose = true
	}
	if hasPose {
		el = el.Style(ui.LivePose(pose))
	}
	return el
}
