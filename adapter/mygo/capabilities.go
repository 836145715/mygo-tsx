package mygo

import (
	"fmt"
	"math"
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Generic element-level capabilities exposed on every built-in node:
// content transitions, keep-focus/tab-stop/busy/pass-through flags, native
// draggable, and the event bindings added with batch 2 (keyup, press,
// press outside/inside, long press, pinch, wheel, drag events).

type highlightTextSpec struct {
	terms        []string
	current      int
	color        s.Color
	currentColor s.Color
}

const highlightTermSep = "\x1f"

func joinHighlightTerms(terms []string) string { return strings.Join(terms, highlightTermSep) }

func splitHighlightTerms(v string) []string {
	if v == "" {
		return nil
	}
	return strings.Split(v, highlightTermSep)
}

func parseHighlightText(v any) (highlightTextSpec, error) {
	out := highlightTextSpec{current: -1}
	m, ok := v.(map[string]any)
	if !ok {
		return out, fmt.Errorf("highlightText expects an object, got %T", v)
	}
	for k, raw := range m {
		switch k {
		case "terms":
			switch arr := raw.(type) {
			case []any:
				out.terms = make([]string, 0, len(arr))
				for i, item := range arr {
					str, ok := item.(string)
					if !ok {
						return out, fmt.Errorf("highlightText.terms[%d] expects a string, got %T", i, item)
					}
					out.terms = append(out.terms, str)
				}
			case []string:
				out.terms = append([]string(nil), arr...)
			default:
				return out, fmt.Errorf("highlightText.terms expects a string array, got %T", raw)
			}
		case "current":
			f, ok := propFloatAny(raw)
			if !ok || f != math.Trunc(f) {
				return out, fmt.Errorf("highlightText.current expects an integer")
			}
			out.current = int(f)
		case "color":
			c, err := resolveColor(raw)
			if err != nil {
				return out, fmt.Errorf("highlightText.color: %w", err)
			}
			out.color = c
		case "currentColor":
			c, err := resolveColor(raw)
			if err != nil {
				return out, fmt.Errorf("highlightText.currentColor: %w", err)
			}
			out.currentColor = c
		default:
			return out, fmt.Errorf("unknown highlightText property %q", k)
		}
	}
	return out, nil
}

type contentTransitionSpec struct {
	Numeric      bool
	Morph        bool
	Animation    ui.Animation
	HasAnimation bool
	Format       numericFormatSpec
}

func (s *contentTransitionSpec) uiTransition() ui.ContentTransition {
	return ui.ContentTransition{Numeric: s.Numeric, Morph: s.Morph, Animation: s.Animation}
}

func parseContentTransition(v any) (*contentTransitionSpec, error) {
	switch x := v.(type) {
	case bool:
		if !x {
			return nil, nil
		}
		return &contentTransitionSpec{}, nil
	case map[string]any:
		spec := contentTransitionSpec{}
		for k, raw := range x {
			switch k {
			case "numeric":
				b, err := asBool(raw)
				if err != nil {
					return nil, fmt.Errorf("contentTransition.numeric: %w", err)
				}
				spec.Numeric = b
			case "morph":
				b, err := asBool(raw)
				if err != nil {
					return nil, fmt.Errorf("contentTransition.morph: %w", err)
				}
				spec.Morph = b
			case "animation":
				m, ok := raw.(map[string]any)
				if !ok {
					return nil, fmt.Errorf("contentTransition.animation expects an object")
				}
				tr, err := compileTransition(m, false, nil)
				if err != nil {
					return nil, fmt.Errorf("contentTransition.animation: %w", err)
				}
				spec.Animation = tr.Animation
				spec.HasAnimation = true
			case "format":
				f, err := parseNumericFormatSpec(raw)
				if err != nil {
					return nil, fmt.Errorf("contentTransition.format: %w", err)
				}
				spec.Format = f
			default:
				return nil, fmt.Errorf("unknown contentTransition property %q", k)
			}
		}
		return &spec, nil
	default:
		return nil, fmt.Errorf("contentTransition expects a boolean or object, got %T", v)
	}
}

type draggableConfig struct {
	axis    s.Axis
	bounds  *ui.Rect
	rigid   bool
	snap    []ui.Point
	anim    ui.Animation
	hasAnim bool
}

func parseDraggableSpec(v any) (*draggableConfig, error) {
	switch x := v.(type) {
	case bool:
		if !x {
			return nil, nil
		}
		return &draggableConfig{}, nil
	case map[string]any:
		cfg := &draggableConfig{}
		for k, raw := range x {
			switch k {
			case "axis":
				str, err := asString(raw)
				if err != nil {
					return nil, fmt.Errorf("draggable.axis: %w", err)
				}
				switch strings.ToLower(str) {
				case "", "both", "xy":
					cfg.axis = 0
				case "x", "horizontal":
					cfg.axis = s.Horizontal
				case "y", "vertical":
					cfg.axis = s.Vertical
				default:
					return nil, fmt.Errorf("draggable.axis: unknown axis %q (want both, horizontal or vertical)", str)
				}
			case "bounds":
				r, err := parseDragBounds(raw)
				if err != nil {
					return nil, err
				}
				cfg.bounds = r
			case "rigid":
				b, err := asBool(raw)
				if err != nil {
					return nil, fmt.Errorf("draggable.rigid: %w", err)
				}
				cfg.rigid = b
			case "snap":
				pts, err := parseDragSnap(raw)
				if err != nil {
					return nil, err
				}
				cfg.snap = pts
			case "animation":
				m, ok := raw.(map[string]any)
				if !ok {
					return nil, fmt.Errorf("draggable.animation expects an object")
				}
				tr, err := compileTransition(m, false, nil)
				if err != nil {
					return nil, fmt.Errorf("draggable.animation: %w", err)
				}
				cfg.anim = tr.Animation
				cfg.hasAnim = true
			default:
				return nil, fmt.Errorf("unknown draggable property %q", k)
			}
		}
		return cfg, nil
	default:
		return nil, fmt.Errorf("draggable expects a boolean or object, got %T", v)
	}
}

func parseDragBounds(raw any) (*ui.Rect, error) {
	var x, y, w, h float32
	switch b := raw.(type) {
	case map[string]any:
		for k, v := range b {
			f, err := finiteStyleNumber(v, "draggable.bounds."+k)
			if err != nil {
				return nil, err
			}
			switch k {
			case "x":
				x = f
			case "y":
				y = f
			case "width", "w":
				w = f
			case "height", "h":
				h = f
			default:
				return nil, fmt.Errorf("draggable.bounds: unknown property %q", k)
			}
		}
	case []any:
		if len(b) != 4 {
			return nil, fmt.Errorf("draggable.bounds expects [x, y, width, height]")
		}
		vals := [4]float32{}
		for i, v := range b {
			f, err := finiteStyleNumber(v, "draggable.bounds")
			if err != nil {
				return nil, err
			}
			vals[i] = f
		}
		x, y, w, h = vals[0], vals[1], vals[2], vals[3]
	default:
		return nil, fmt.Errorf("draggable.bounds expects an object or [x, y, width, height]")
	}
	if w < 0 || h < 0 {
		return nil, fmt.Errorf("draggable.bounds size must not be negative")
	}
	return &ui.Rect{X: x, Y: y, W: w, H: h}, nil
}

func parseDragSnap(raw any) ([]ui.Point, error) {
	arr, ok := raw.([]any)
	if !ok || len(arr) == 0 {
		return nil, fmt.Errorf("draggable.snap expects a non-empty array of points")
	}
	pts := make([]ui.Point, 0, len(arr))
	for i, item := range arr {
		pt, err := parsePointPair(item, fmt.Sprintf("draggable.snap[%d]", i))
		if err != nil {
			return nil, err
		}
		pts = append(pts, pt)
	}
	return pts, nil
}

type pointValue struct {
	x, y float32
}

func parsePointProp(v any) (pointValue, error) {
	pt, err := parsePointPair(v, "dragOffset")
	if err != nil {
		return pointValue{}, err
	}
	return pointValue{x: pt.X, y: pt.Y}, nil
}

func parsePointPair(raw any, name string) (ui.Point, error) {
	switch p := raw.(type) {
	case map[string]any:
		for k := range p {
			if k != "x" && k != "y" {
				return ui.Point{}, fmt.Errorf("%s: unknown point property %q", name, k)
			}
		}
		var x, y float32
		if v, ok := p["x"]; ok {
			f, err := finiteStyleNumber(v, name+".x")
			if err != nil {
				return ui.Point{}, err
			}
			x = f
		}
		if v, ok := p["y"]; ok {
			f, err := finiteStyleNumber(v, name+".y")
			if err != nil {
				return ui.Point{}, err
			}
			y = f
		}
		return ui.Point{X: x, Y: y}, nil
	case []any:
		if len(p) != 2 {
			return ui.Point{}, fmt.Errorf("%s expects 2 numbers [x, y]", name)
		}
		x, err := finiteStyleNumber(p[0], name+".x")
		if err != nil {
			return ui.Point{}, err
		}
		y, err := finiteStyleNumber(p[1], name+".y")
		if err != nil {
			return ui.Point{}, err
		}
		return ui.Point{X: x, Y: y}, nil
	default:
		return ui.Point{}, fmt.Errorf("%s expects {x, y} or [x, y], got %T", name, raw)
	}
}

// applyCommonCapabilityProp validates and applies capability props when they
// arrive from JS. Element-method flags apply immediately to a built element;
// draggable configs rebuild the node so its handlers and signals stay owned
// by the element lifetime.
func (a *Adapter) applyCommonCapabilityProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "contentTransition":
		ct, err := parseContentTransition(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built {
			if ct == nil {
				rec.numeric = nil
				a.epoch.Set(a.epoch.Peek() + 1)
			} else if supportsNumericTextType(rec.Type) && (ct.Numeric || rec.numeric != nil) {
				// Numeric text interpolation owns the displayed text signal;
				// rebuild so the node binds the new configuration cleanly.
				rec.numeric = nil
				a.epoch.Set(a.epoch.Peek() + 1)
			} else if rec.element.Valid() {
				rec.element = rec.element.ContentTransition(ct.uiTransition())
			}
		}
		return true, nil
	case "highlightText":
		hl, err := parseHighlightText(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.highlightTerms == nil {
			rec.highlightTerms = ui.NewSignal("")
			rec.highlightCurrent = ui.NewSignal(-1)
		}
		rec.highlightTerms.Set(joinHighlightTerms(hl.terms))
		rec.highlightCurrent.Set(hl.current)
		if rec.highlightColor != hl.color || rec.highlightCurrentColor != hl.currentColor {
			// Color changes alter the highlight object; rebuild to apply.
			rec.highlightColor = hl.color
			rec.highlightCurrentColor = hl.currentColor
			if rec.built {
				a.epoch.Set(a.epoch.Peek() + 1)
			}
		}
		return true, nil
	case "tooltip":
		s, ok := value.(string)
		if !ok {
			return true, fail(fmt.Sprintf("expected string, got %T", value))
		}
		if rec.built && rec.element.Valid() {
			rec.element = rec.element.Tooltip(s)
		}
		return true, nil
	case "keepFocus", "tabStop", "busy", "passThrough", "ignoreInput":
		b, ok := value.(bool)
		if !ok {
			return true, fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		if rec.built && rec.element.Valid() {
			switch key {
			case "keepFocus":
				if b {
					rec.element = rec.element.KeepFocus()
				} else {
					a.epoch.Set(a.epoch.Peek() + 1)
				}
			case "tabStop":
				rec.element = rec.element.TabStop(b)
			case "busy":
				rec.element = rec.element.Busy(b)
			case "passThrough":
				rec.element = rec.element.PassThrough(b)
			case "ignoreInput":
				rec.element = rec.element.IgnoreInput(b)
			}
		}
		return true, nil
	case "draggable":
		if _, err := parseDraggableSpec(value); err != nil {
			return true, fail(err.Error())
		}
		if rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
		return true, nil
	case "dragOffset":
		pt, err := parsePointProp(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.dragSignal != nil {
			rec.dragSignal.Set(ui.Point{X: pt.x, Y: pt.y})
		}
		return true, nil
	case "liveOpacity":
		spec, err := parseLiveOpacitySpec(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built {
			if rec.liveOpacity == nil {
				a.epoch.Set(a.epoch.Peek() + 1)
			} else {
				rec.liveOpacity.update(spec)
			}
		}
		return true, nil
	case "livePose":
		spec, err := parseLivePoseSpec(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built {
			if rec.livePose == nil || rec.livePose.spec.mask != spec.mask {
				a.epoch.Set(a.epoch.Peek() + 1)
			} else {
				rec.livePose.update(spec)
			}
		}
		return true, nil
	default:
		return false, nil
	}
}

// applyCommonCapabilities is called at build time for every node.
func (a *Adapter) applyCommonCapabilities(rec *NodeRecord, el ui.Element) ui.Element {
	if !el.Valid() {
		return el
	}
	if raw, ok := rec.props["tooltip"]; ok {
		el = el.Tooltip(propStringAny(raw))
	}
	if raw, ok := rec.props["keepFocus"]; ok && propBoolAny(raw) {
		el = el.KeepFocus()
	}
	if raw, ok := rec.props["tabStop"]; ok {
		el = el.TabStop(propBoolAny(raw))
	}
	if raw, ok := rec.props["busy"]; ok {
		el = el.Busy(propBoolAny(raw))
	}
	if raw, ok := rec.props["passThrough"]; ok {
		el = el.PassThrough(propBoolAny(raw))
	}
	if raw, ok := rec.props["ignoreInput"]; ok {
		el = el.IgnoreInput(propBoolAny(raw))
	}
	if raw, ok := rec.props["draggable"]; ok {
		if cfg, err := parseDraggableSpec(raw); err == nil && cfg != nil {
			el = a.applyDraggable(rec, el, cfg)
		}
	}
	if raw, ok := rec.props["contentTransition"]; ok {
		if ct, err := parseContentTransition(raw); err == nil && ct != nil {
			if !(ct.Numeric && rec.numeric != nil) {
				el = el.ContentTransition(ct.uiTransition())
			}
		}
	}
	if raw, ok := rec.props["highlightText"]; ok {
		if hl, err := parseHighlightText(raw); err == nil {
			if rec.highlightTerms == nil {
				rec.highlightTerms = ui.NewSignal(joinHighlightTerms(hl.terms))
				rec.highlightCurrent = ui.NewSignal(hl.current)
				rec.highlightColor = hl.color
				rec.highlightCurrentColor = hl.currentColor
			} else {
				rec.highlightTerms.Set(joinHighlightTerms(hl.terms))
				rec.highlightCurrent.Set(hl.current)
			}
			terms := rec.highlightTerms
			current := rec.highlightCurrent
			th := &ui.TextHighlight{
				Terms:        func() []string { return splitHighlightTerms(terms.Get()) },
				Current:      func() int { return current.Get() },
				Color:        hl.color,
				CurrentColor: hl.currentColor,
			}
			el = el.HighlightText(th)
		}
	}
	if raw, ok := rec.props["liveOpacity"]; ok {
		if spec, err := parseLiveOpacitySpec(raw); err == nil {
			rt := buildLiveOpacityRuntime(spec)
			rec.liveOpacity = rt
			el = el.Style(ui.LiveOpacity(rt.anim))
		}
	}
	if raw, ok := rec.props["livePose"]; ok {
		if spec, err := parseLivePoseSpec(raw); err == nil {
			rt := buildLivePoseRuntime(spec)
			rec.livePose = rt
			el = el.Style(ui.LivePose(rt.animatedPose()))
		}
	}
	return el
}

func (a *Adapter) applyDraggable(rec *NodeRecord, el ui.Element, cfg *draggableConfig) ui.Element {
	offset := ui.NewSignal(ui.Point{})
	if raw, ok := rec.props["dragOffset"]; ok {
		if pt, err := parsePointProp(raw); err == nil {
			offset.Set(ui.Point{X: pt.x, Y: pt.y})
		}
	}
	rec.dragSignal = offset
	dragging := ui.NewSignal(false)
	opts := ui.DraggableOptions{
		Axis:     cfg.axis,
		Bounds:   cfg.bounds,
		Rigid:    cfg.rigid,
		Dragging: dragging,
	}
	if cfg.hasAnim {
		opts.Animation = cfg.anim
	}
	if len(cfg.snap) > 0 {
		opts.Snap = ui.Nearest(cfg.snap...)
	}
	if _, ok := rec.events[nativeEventDragging]; ok {
		ui.Watch(dragging.Get, func(v, _ bool) {
			if rec.disposed || rec.Gen != a.gen.Load() {
				return
			}
			a.dispatchEvent(rec, nativeEventDragging, map[string]any{
				"type": "dragging", "target": rec.ID, "value": v,
			})
		})
	}
	if _, ok := rec.events[nativeEventDragend]; ok {
		opts.OnDragEnd = func(v ui.Point) {
			if rec.disposed || rec.Gen != a.gen.Load() {
				return
			}
			a.dispatchEvent(rec, nativeEventDragend, map[string]any{
				"type": "dragend", "target": rec.ID,
				"velocity": map[string]any{"x": float64(v.X), "y": float64(v.Y)},
			})
		}
	}
	if _, ok := rec.events[nativeEventSettle]; ok {
		opts.OnSettle = func(at ui.Point) {
			if rec.disposed || rec.Gen != a.gen.Load() {
				return
			}
			a.dispatchEvent(rec, nativeEventSettle, map[string]any{
				"type": "settle", "target": rec.ID,
				"offset": map[string]any{"x": float64(at.X), "y": float64(at.Y)},
			})
		}
	}
	// JS may write dragOffset later (e.g. a drawer close target); the prop
	// watcher forwards it to the native offset signal, which Draggable
	// animates to per its options.
	if rec.propWatchers == nil {
		rec.propWatchers = make(map[string][]func(any))
	}
	rec.propWatchers["dragOffset"] = []func(any){func(v any) {
		if rec.dragSignal == nil {
			return
		}
		if pt, err := parsePointProp(v); err == nil {
			rec.dragSignal.Set(ui.Point{X: pt.x, Y: pt.y})
		}
	}}
	return el.Draggable(offset, opts)
}

func (a *Adapter) bindCapabilityEvents(rec *NodeRecord, el ui.Element) ui.Element {
	if !el.Valid() {
		return el
	}
	if _, ok := rec.events[nativeEventKeyup]; ok {
		el = el.OnKeyUp(func(k ui.KeyEvent) bool {
			payload := keyEventPayload(rec, "keyup", k)
			// Keyup consumes results through the sync callback channel too.
			res := a.dispatchEventResult(rec, nativeEventKeyup, payload)
			consumed, _ := res.(bool)
			return consumed
		})
	}
	if _, ok := rec.events[nativeEventPress]; ok {
		el = el.OnPress(func(down bool) {
			a.dispatchEvent(rec, nativeEventPress, map[string]any{
				"type": "press", "target": rec.ID, "value": down,
			})
		})
	}
	if _, ok := rec.events[nativeEventPressoutside]; ok {
		el = el.OnPressOutside(func() {
			a.dispatchEvent(rec, nativeEventPressoutside, map[string]any{
				"type": "pressoutside", "target": rec.ID,
			})
		})
	}
	if _, ok := rec.events[nativeEventPressinside]; ok {
		el = el.OnPressInside(func() {
			a.dispatchEvent(rec, nativeEventPressinside, map[string]any{
				"type": "pressinside", "target": rec.ID,
			})
		})
	}
	if _, ok := rec.events[nativeEventLongpress]; ok {
		el = el.OnLongPress(func() {
			a.dispatchEvent(rec, nativeEventLongpress, map[string]any{
				"type": "longpress", "target": rec.ID,
			})
		})
	}
	if _, ok := rec.events[nativeEventPinch]; ok {
		el = el.OnPinch(func(p ui.Pinch) {
			a.dispatchEvent(rec, nativeEventPinch, map[string]any{
				"type": "pinch", "target": rec.ID,
				"x": float64(p.X), "y": float64(p.Y),
				"scale": float64(p.Scale), "rotation": float64(p.Rotation),
			})
		})
	}
	if _, ok := rec.events[nativeEventWheel]; ok {
		el = el.OnScroll(func(ev ui.ScrollEvent) bool {
			payload := map[string]any{
				"type": "wheel", "target": rec.ID,
				"dx": float64(ev.DX), "dy": float64(ev.DY),
				"precise": ev.Precise, "momentum": ev.Momentum,
				"phase": scrollPhaseName(ev.Phase), "mods": modsList(ev.Mods),
			}
			res := a.dispatchEventResult(rec, nativeEventWheel, payload)
			consumed, _ := res.(bool)
			return consumed
		})
	}
	return el
}

func keyEventPayload(rec *NodeRecord, typ string, k ui.KeyEvent) map[string]any {
	return map[string]any{
		"type":   typ,
		"target": rec.ID,
		"key":    keyNameOf(k.Key),
		"mods":   modsList(k.Mods),
		"repeat": k.Repeat,
	}
}

func scrollPhaseName(p ui.ScrollPhase) string {
	switch p {
	case ui.ScrollBegan:
		return "began"
	case ui.ScrollMoved:
		return "moved"
	case ui.ScrollEnded:
		return "ended"
	case ui.ScrollCanceled:
		return "canceled"
	default:
		return ""
	}
}

// parseScrollSnap maps the scrollSnap prop to MyGo style.Snap.
func parseScrollSnap(v any) (s.Snap, error) {
	str, err := asString(v)
	if err != nil {
		return 0, fmt.Errorf("scrollSnap expects a string, got %T", v)
	}
	switch strings.ToLower(str) {
	case "none", "":
		return 0, nil
	case "mandatory":
		return s.SnapMandatory, nil
	case "proximity":
		return s.SnapProximity, nil
	case "paged":
		return s.SnapPaged, nil
	default:
		return 0, fmt.Errorf("scrollSnap: unknown value %q (want none, mandatory, proximity or paged)", str)
	}
}
