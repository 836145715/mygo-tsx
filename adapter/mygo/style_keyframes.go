package mygo

import (
	"fmt"
	"math"
	"strings"
	"time"

	s "github.com/egoist/mygo/style"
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
	colorTracks map[string]*keyframeColorTrack
	gradTracks  map[string]*keyframeGradientTrack
	oklab       bool
	fingerprint string
}

type colorStop struct {
	at    float32
	color s.Color
}

type keyframeColorTrack struct {
	progress []ui.Keyframe
	stops    []colorStop
}

type gradientFrame struct {
	at       float32
	gradient gradientTrackData
}

type keyframeGradientTrack struct {
	progress []ui.Keyframe
	frames   []gradientFrame
}

type gradientTrackData struct {
	kind    string
	stops   []ui.GradientStop
	angle   float32
	centerX float32
	centerY float32
	radius  float32
	oklab   bool
}

var keyframeChannels = []string{"opacity", "rotate", "scale", "x", "y"}
var keyframeColorChannels = []string{"bg", "fg", "borderColor"}
var keyframeGradientChannels = []string{"bgGradient", "borderGradient"}

// parseKeyframeSpec validates a keyframes style value without touching the
// window context (safe during style compilation and schema tests).
func parseKeyframeSpec(raw any) (*keyframeSpec, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("keyframes expects an object, got %T", raw)
	}
	allowed := map[string]bool{
		"duration": true, "easing": true, "repeat": true, "alternate": true,
		"delay": true, "repeatDelay": true, "nonMotion": true, "oklab": true,
		"opacity": true, "rotate": true, "scale": true, "x": true, "y": true,
		"bg": true, "fg": true, "borderColor": true,
		"bgGradient": true, "borderGradient": true,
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
		duration:    time.Duration(durMs) * time.Millisecond,
		tracks:      make(map[string][]ui.Keyframe),
		colorTracks: make(map[string]*keyframeColorTrack),
		gradTracks:  make(map[string]*keyframeGradientTrack),
	}

	var fp strings.Builder
	fmt.Fprintf(&fp, "d=%d;", durMs)
	if rawOklab, ok := m["oklab"]; ok {
		b, err := asBool(rawOklab)
		if err != nil {
			return nil, fmt.Errorf("keyframes.oklab: %w", err)
		}
		spec.oklab = b
	}
	fmt.Fprintf(&fp, "ok=%v;", spec.oklab)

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
	for _, ch := range keyframeColorChannels {
		rawTrack, ok := m[ch]
		if !ok {
			continue
		}
		track, err := parseColorKeyframeTrack(ch, rawTrack, durMs, defaultEase, defaultEaseKey, &fp)
		if err != nil {
			return nil, err
		}
		spec.colorTracks[ch] = track
	}
	for _, ch := range keyframeGradientChannels {
		rawTrack, ok := m[ch]
		if !ok {
			continue
		}
		track, err := parseGradientKeyframeTrack(ch, rawTrack, durMs, defaultEase, defaultEaseKey, &fp)
		if err != nil {
			return nil, err
		}
		spec.gradTracks[ch] = track
	}
	if len(spec.tracks) == 0 && len(spec.colorTracks) == 0 && len(spec.gradTracks) == 0 {
		return nil, fmt.Errorf("keyframes expects at least one channel (opacity, rotate, scale, x, y, bg, fg, borderColor, bgGradient or borderGradient)")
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

func parseColorKeyframeTrack(channel string, raw any, durMs int64, defaultEase ui.Easing, defaultEaseKey string, fp *strings.Builder) (*keyframeColorTrack, error) {
	arr, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("keyframes.%s expects an array of colors or {at, color} frames, got %T", channel, raw)
	}
	if len(arr) < 2 {
		return nil, fmt.Errorf("keyframes.%s needs at least two frames, got %d", channel, len(arr))
	}
	explicit := false
	if _, ok := arr[0].(map[string]any); ok {
		explicit = true
	}
	track := &keyframeColorTrack{}
	prevAtF := -1.0
	prevMs := int64(-1)
	for i, item := range arr {
		var atF float64
		var color s.Color
		var ease ui.Easing = defaultEase
		easeKey := defaultEaseKey
		if explicit {
			m, ok := item.(map[string]any)
			if !ok {
				return nil, fmt.Errorf("keyframes.%s mixes colors and frame objects", channel)
			}
			for k := range m {
				switch k {
				case "at", "color", "easing":
				default:
					return nil, fmt.Errorf("unknown keyframe color frame property %q", k)
				}
			}
			atRaw, ok := m["at"]
			if !ok {
				return nil, fmt.Errorf("keyframes.%s frame %d is missing at", channel, i)
			}
			f, ok := propFloatAny(atRaw)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > 1 {
				return nil, fmt.Errorf("keyframes.%s frame %d at expects a number within 0 and 1, got %v", channel, i, atRaw)
			}
			if i == 0 && f != 0 {
				return nil, fmt.Errorf("keyframes.%s first frame at must be 0, got %v", channel, f)
			}
			if i == len(arr)-1 && f != 1 {
				return nil, fmt.Errorf("keyframes.%s last frame at must be 1, got %v", channel, f)
			}
			if i > 0 && f <= prevAtF {
				return nil, fmt.Errorf("keyframes.%s frame %d at %v must be after the previous frame %v", channel, i, f, prevAtF)
			}
			atF = f
			prevAtF = f
			colorRaw, ok := m["color"]
			if !ok {
				return nil, fmt.Errorf("keyframes.%s frame %d is missing color", channel, i)
			}
			c, err := resolveColor(colorRaw)
			if err != nil {
				return nil, fmt.Errorf("keyframes.%s frame %d color: %w", channel, i, err)
			}
			color = c
			if rawEase, ok := m["easing"]; ok {
				e, key, err := keyframeEase(rawEase)
				if err != nil {
					return nil, fmt.Errorf("keyframes.%s frame %d easing: %w", channel, i, err)
				}
				ease, easeKey = e, key
			}
		} else {
			c, err := resolveColor(item)
			if err != nil {
				if _, isMap := item.(map[string]any); isMap {
					return nil, fmt.Errorf("keyframes.%s mixes colors and frame objects", channel)
				}
				return nil, fmt.Errorf("keyframes.%s color %d: %w", channel, i, err)
			}
			color = c
			if i == len(arr)-1 {
				atF = 1
			} else {
				atF = float64(i) / float64(len(arr)-1)
			}
			if i > 0 && atF <= prevAtF {
				return nil, fmt.Errorf("keyframes.%s frames are too dense for duration %dms", channel, durMs)
			}
			prevAtF = atF
		}
		atMs := int64(math.Round(float64(durMs) * atF))
		if atMs <= prevMs {
			return nil, fmt.Errorf("keyframes.%s frames are too dense for duration %dms (keyframe times must be at least 1ms apart)", channel, durMs)
		}
		prevMs = atMs
		track.progress = append(track.progress, ui.Keyframe{At: time.Duration(atMs) * time.Millisecond, Value: float32(atF), Ease: ease})
		track.stops = append(track.stops, colorStop{at: float32(atF), color: color})
		fmt.Fprintf(fp, "%s:%d=%v@%s;", channel, atMs, color, easeKey)
	}
	return track, nil
}

func parseGradientKeyframeTrack(channel string, raw any, durMs int64, defaultEase ui.Easing, defaultEaseKey string, fp *strings.Builder) (*keyframeGradientTrack, error) {
	arr, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("keyframes.%s expects an array of gradients or {at, gradient} frames, got %T", channel, raw)
	}
	if len(arr) < 2 {
		return nil, fmt.Errorf("keyframes.%s needs at least two frames, got %d", channel, len(arr))
	}
	firstMap, _ := arr[0].(map[string]any)
	explicit := firstMap != nil && (firstMap["gradient"] != nil || firstMap["at"] != nil)
	track := &keyframeGradientTrack{}
	prevAtF := -1.0
	prevMs := int64(-1)
	var firstKind string
	var firstStops int
	for i, item := range arr {
		var atF float64
		var gradRaw any
		var ease ui.Easing = defaultEase
		easeKey := defaultEaseKey
		if explicit {
			m, ok := item.(map[string]any)
			if !ok {
				return nil, fmt.Errorf("keyframes.%s mixes gradients and frame objects", channel)
			}
			for k := range m {
				switch k {
				case "at", "gradient", "easing":
				default:
					return nil, fmt.Errorf("unknown keyframe gradient frame property %q", k)
				}
			}
			atRaw, ok := m["at"]
			if !ok {
				return nil, fmt.Errorf("keyframes.%s frame %d is missing at", channel, i)
			}
			f, ok := propFloatAny(atRaw)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 || f > 1 {
				return nil, fmt.Errorf("keyframes.%s frame %d at expects a number within 0 and 1, got %v", channel, i, atRaw)
			}
			if i == 0 && f != 0 {
				return nil, fmt.Errorf("keyframes.%s first frame at must be 0, got %v", channel, f)
			}
			if i == len(arr)-1 && f != 1 {
				return nil, fmt.Errorf("keyframes.%s last frame at must be 1, got %v", channel, f)
			}
			if i > 0 && f <= prevAtF {
				return nil, fmt.Errorf("keyframes.%s frame %d at %v must be after the previous frame %v", channel, i, f, prevAtF)
			}
			atF = f
			prevAtF = f
			var has bool
			gradRaw, has = m["gradient"]
			if !has {
				return nil, fmt.Errorf("keyframes.%s frame %d is missing gradient", channel, i)
			}
			if rawEase, ok := m["easing"]; ok {
				e, key, err := keyframeEase(rawEase)
				if err != nil {
					return nil, fmt.Errorf("keyframes.%s frame %d easing: %w", channel, i, err)
				}
				ease, easeKey = e, key
			}
		} else {
			if _, ok := item.(map[string]any); !ok {
				return nil, fmt.Errorf("keyframes.%s gradient %d expects an object, got %T", channel, i, item)
			}
			gradRaw = item
			if i == len(arr)-1 {
				atF = 1
			} else {
				atF = float64(i) / float64(len(arr)-1)
			}
			if i > 0 && atF <= prevAtF {
				return nil, fmt.Errorf("keyframes.%s frames are too dense for duration %dms", channel, durMs)
			}
			prevAtF = atF
		}
		g, err := parseGradientSpec(gradRaw)
		if err != nil {
			return nil, fmt.Errorf("keyframes.%s frame %d gradient: %w", channel, i, err)
		}
		data, err := normalizeGradientTrack(g)
		if err != nil {
			return nil, fmt.Errorf("keyframes.%s frame %d: %w", channel, i, err)
		}
		if i == 0 {
			firstKind, firstStops = data.kind, len(data.stops)
		} else if data.kind != firstKind || len(data.stops) != firstStops {
			return nil, fmt.Errorf("keyframes.%s gradient frames must share kind and stop count (frame 0: %s/%d, frame %d: %s/%d)", channel, firstKind, firstStops, i, data.kind, len(data.stops))
		}
		atMs := int64(math.Round(float64(durMs) * atF))
		if atMs <= prevMs {
			return nil, fmt.Errorf("keyframes.%s frames are too dense for duration %dms (keyframe times must be at least 1ms apart)", channel, durMs)
		}
		prevMs = atMs
		track.progress = append(track.progress, ui.Keyframe{At: time.Duration(atMs) * time.Millisecond, Value: float32(atF), Ease: ease})
		track.frames = append(track.frames, gradientFrame{at: float32(atF), gradient: data})
		fmt.Fprintf(fp, "%s:%d=%s/%d/%s;", channel, atMs, data.kind, len(data.stops), easeKey)
	}
	return track, nil
}

func normalizeGradientTrack(g ui.Gradient) (gradientTrackData, error) {
	switch x := g.(type) {
	case ui.LinearGradient:
		stops := x.Stops
		if len(stops) == 0 {
			start, end := x.Start, x.End
			if start == 0 && end == 0 {
				start, end = 0, 1
			}
			stops = []ui.GradientStop{{Color: x.From, At: start}, {Color: x.To, At: end}}
		}
		return gradientTrackData{kind: "linear", stops: append([]ui.GradientStop(nil), stops...), angle: x.Angle, oklab: x.Oklab}, nil
	case ui.RadialGradient:
		return gradientTrackData{kind: "radial", stops: append([]ui.GradientStop(nil), x.Stops...), centerX: x.Center.X, centerY: x.Center.Y, radius: x.Radius, oklab: x.Oklab}, nil
	case ui.ConicGradient:
		return gradientTrackData{kind: "conic", stops: append([]ui.GradientStop(nil), x.Stops...), centerX: x.Center.X, centerY: x.Center.Y, angle: x.Angle, oklab: x.Oklab}, nil
	default:
		return gradientTrackData{}, fmt.Errorf("unsupported gradient type %T", g)
	}
}

// applyKeyframes materializes the native animated values for one element.
// It must run inside a MyGo view/build context (inside buildNode): the
// animated sequences register their cleanup with the current owner, so
// unmounting the node/branch stops the loop and releases its frame requests.
func (a *Adapter) applyKeyframes(el ui.Element, spec *keyframeSpec) ui.Element {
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
	mix := a.keyframeMixer()
	for ch, track := range spec.colorTracks {
		anim := ui.Keyframes(track.progress, spec.options)
		stops := track.stops
		oklab := spec.oklab
		colorFn := func() s.Color { return colorTrackAt(stops, anim.Get(), oklab, mix) }
		switch ch {
		case "bg":
			el = el.Style(s.Background(colorFn))
		case "fg":
			el = el.Style(s.TextColor(colorFn))
		case "borderColor":
			el = el.Style(s.BorderColor(colorFn))
		}
	}
	for ch, track := range spec.gradTracks {
		anim := ui.Keyframes(track.progress, spec.options)
		frames := track.frames
		isBg := ch == "bgGradient"
		attrFn := func() s.Attr {
			g := gradientTrackAt(frames, anim.Get(), mix)
			if isBg {
				return ui.GradientFill(g)
			}
			return ui.BorderGradient(g)
		}
		el = el.Style(s.Dynamic(attrFn))
	}
	return el
}

type colorMixFunc func(c1, c2 s.Color, t float32, oklab bool) s.Color

func (a *Adapter) keyframeMixer() colorMixFunc {
	return func(c1, c2 s.Color, t float32, oklab bool) s.Color {
		r1, r2 := a.resolveKeyframeColor(c1), a.resolveKeyframeColor(c2)
		if oklab {
			return r1.MixOklab(r2, t)
		}
		return r1.Mix(r2, t)
	}
}

// resolveKeyframeColor resolves theme tokens against the active window theme
// at paint time (same limitation as MyGo's AnimatedColor: nested scoped
// themes should pass concrete palette hex values for mixed colors).
func (a *Adapter) resolveKeyframeColor(c s.Color) s.Color {
	if !c.Themed() {
		return c
	}
	if a.ctx != nil {
		if th := a.ctx.Theme(); th != nil {
			return th.Resolve(c)
		}
	}
	return c
}

func colorTrackAt(stops []colorStop, p float32, oklab bool, mix colorMixFunc) s.Color {
	if len(stops) == 0 {
		return s.Transparent
	}
	if p <= stops[0].at {
		return stops[0].color
	}
	if p >= stops[len(stops)-1].at {
		return stops[len(stops)-1].color
	}
	for i := 0; i < len(stops)-1; i++ {
		a, b := stops[i], stops[i+1]
		if p <= b.at {
			span := b.at - a.at
			if span <= 0 {
				return b.color
			}
			t := (p - a.at) / span
			return mix(a.color, b.color, t, oklab)
		}
	}
	return stops[len(stops)-1].color
}

func gradientTrackAt(frames []gradientFrame, p float32, mix colorMixFunc) ui.Gradient {
	if len(frames) == 0 {
		return ui.LinearGradient{}
	}
	if p <= frames[0].at {
		return gradientToUI(frames[0].gradient, mix)
	}
	if p >= frames[len(frames)-1].at {
		return gradientToUI(frames[len(frames)-1].gradient, mix)
	}
	for i := 0; i < len(frames)-1; i++ {
		a, b := frames[i], frames[i+1]
		if p <= b.at {
			span := b.at - a.at
			if span <= 0 {
				return gradientToUI(b.gradient, mix)
			}
			t := (p - a.at) / span
			return gradientToUI(interpolateGradientData(a.gradient, b.gradient, t, mix), mix)
		}
	}
	return gradientToUI(frames[len(frames)-1].gradient, mix)
}

func interpolateGradientData(a, b gradientTrackData, t float32, mix colorMixFunc) gradientTrackData {
	lerp := func(x, y float32) float32 { return x + (y-x)*t }
	out := gradientTrackData{
		kind:    a.kind,
		stops:   make([]ui.GradientStop, len(a.stops)),
		angle:   lerp(a.angle, b.angle),
		centerX: lerp(a.centerX, b.centerX),
		centerY: lerp(a.centerY, b.centerY),
		radius:  lerp(a.radius, b.radius),
		oklab:   a.oklab || b.oklab,
	}
	for i := range a.stops {
		out.stops[i] = ui.GradientStop{
			At:    lerp(a.stops[i].At, b.stops[i].At),
			Color: mix(a.stops[i].Color, b.stops[i].Color, t, out.oklab),
		}
	}
	return out
}

func gradientToUI(d gradientTrackData, mix colorMixFunc) ui.Gradient {
	switch d.kind {
	case "radial":
		return ui.RadialGradient{
			Stops:  resolveGradientStops(d.stops, mix),
			Center: ui.Point{X: d.centerX, Y: d.centerY},
			Radius: d.radius,
			Oklab:  d.oklab,
		}
	case "conic":
		return ui.ConicGradient{
			Stops:  resolveGradientStops(d.stops, mix),
			Center: ui.Point{X: d.centerX, Y: d.centerY},
			Angle:  d.angle,
			Oklab:  d.oklab,
		}
	default:
		return ui.LinearGradient{
			Stops: resolveGradientStops(d.stops, mix),
			Angle: d.angle,
			Oklab: d.oklab,
		}
	}
}

func resolveGradientStops(stops []ui.GradientStop, mix colorMixFunc) []ui.GradientStop {
	out := make([]ui.GradientStop, len(stops))
	for i, st := range stops {
		// Identity mix resolves theme tokens through the mixer.
		out[i] = ui.GradientStop{At: st.At, Color: mix(st.Color, st.Color, 0, false)}
	}
	return out
}
