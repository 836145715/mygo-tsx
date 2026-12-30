package mygo

import (
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strconv"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

type drawCompiler struct {
	state      *drawState
	initial    bool
	usedNums   map[string]bool
	usedColors map[string]bool
}

func newDrawCompiler(state *drawState, initial bool) *drawCompiler {
	c := &drawCompiler{state: state, initial: initial}
	if state != nil && state.motion != nil {
		c.usedNums = make(map[string]bool)
		c.usedColors = make(map[string]bool)
	}
	return c
}

func (c *drawCompiler) num(key string, v float32) drawNum {
	if c == nil || c.state == nil || c.state.motion == nil {
		return drawNum{static: v}
	}
	c.usedNums[key] = true
	if anim, ok := c.state.nums[key]; ok {
		if !c.initial && anim.Target() != v {
			anim.Set(v)
		}
		return drawNum{anim: anim}
	}
	if anim := newDrawAnimated(v, *c.state.motion); anim != nil {
		c.state.nums[key] = anim
		c.state.numAnims = append(c.state.numAnims, anim)
		return drawNum{anim: anim}
	}
	return drawNum{static: v}
}

func (c *drawCompiler) color(key string, v s.Color) drawColor {
	if c == nil || c.state == nil || c.state.motion == nil {
		return drawColor{static: v}
	}
	c.usedColors[key] = true
	if anim, ok := c.state.colors[key]; ok {
		if !c.initial && anim.Target() != v {
			anim.Set(v)
		}
		return drawColor{anim: anim}
	}
	if anim := newDrawAnimatedColor(v, *c.state.motion); anim != nil {
		c.state.colors[key] = anim
		c.state.colorAnims = append(c.state.colorAnims, anim)
		return drawColor{anim: anim}
	}
	return drawColor{static: v}
}

// parseDrawMotion compiles the draw-level `motion` prop with the same
// AnimationSpec compiler used by style animate, requiring an actual curve or
// spring so a zero Animation can never reach MyGo's animated constructors.
func parseDrawMotion(v any) (*ui.Animation, error) {
	if v == nil {
		return nil, nil
	}
	m, ok := v.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("motion expects an animation spec object, got %T", v)
	}
	hasCurve := m["duration"] != nil
	hasSpring := m["spring"] != nil
	if !hasCurve && !hasSpring {
		return nil, fmt.Errorf("motion requires duration or spring")
	}
	tr, err := compileTransition(m, false, nil)
	if err != nil {
		return nil, err
	}
	anim := tr.Animation
	return &anim, nil
}

func compileDrawSpec(props map[string]any, state *drawState, initial bool) (*drawSpec, error) {
	c := newDrawCompiler(state, initial)
	spec := &drawSpec{}
	spec.bounds = drawClipRect{
		x: drawNum{static: 0}, y: drawNum{static: 0},
		w: drawNum{static: 1}, h: drawNum{static: 1},
		radius: drawNum{static: 0},
	}
	if raw, ok := props["bounds"]; ok && raw != nil {
		b, err := parseDrawBounds(raw, "bounds", c)
		if err != nil {
			return nil, err
		}
		spec.bounds = b
	}
	if raw, ok := props["inset"]; ok && raw != nil {
		ins, err := parseDrawInset(raw, "inset", c)
		if err != nil {
			return nil, err
		}
		spec.inset = ins
	}
	if raw, ok := props["clip"]; ok && raw != nil {
		clip, radius, err := parseDrawSpecClip(raw, "clip", c)
		if err != nil {
			return nil, err
		}
		spec.clip = clip
		spec.clipRadius = radius
	}
	if raw, ok := props["over"]; ok && raw != nil {
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("over expects a boolean, got %T", raw)
		}
		spec.over = b
	}
	if raw, ok := props["layers"]; ok && raw != nil {
		arr, ok := raw.([]any)
		if !ok {
			return nil, fmt.Errorf("layers expects an array of layer objects, got %T", raw)
		}
		if len(arr) > maxDrawLayers {
			return nil, fmt.Errorf("layers count exceeds %d", maxDrawLayers)
		}
		spec.layers = make([]drawLayer, 0, len(arr))
		for i, item := range arr {
			layer, err := parseDrawLayer(item, i, c)
			if err != nil {
				return nil, err
			}
			spec.layers = append(spec.layers, layer)
		}
	}
	if state != nil && state.motion != nil {
		state.prune(c.usedNums, c.usedColors)
	}
	return spec, nil
}

func drawFloat(v any) (float64, bool) {
	switch x := v.(type) {
	case float64:
		return x, true
	case float32:
		return float64(x), true
	case int:
		return float64(x), true
	case int64:
		return float64(x), true
	case uint32:
		return float64(x), true
	case json.Number:
		f, err := x.Float64()
		return f, err == nil
	default:
		return 0, false
	}
}

func drawNumber(v any, what string) (float32, error) {
	f, ok := drawFloat(v)
	if !ok {
		return 0, fmt.Errorf("%s expects a number, got %T", what, v)
	}
	if math.IsNaN(f) || math.IsInf(f, 0) || math.Abs(f) > maxDrawNumberMagnitude {
		return 0, fmt.Errorf("%s number out of range", what)
	}
	return float32(f), nil
}

func drawObject(v any, what string) (map[string]any, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("%s expects an object, got %T", what, v)
	}
	return m, nil
}

func drawCheckKeys(m map[string]any, what string, allowed ...string) error {
	set := make(map[string]bool, len(allowed))
	for _, k := range allowed {
		set[k] = true
	}
	for k := range m {
		if !set[k] {
			return fmt.Errorf("%s: unknown field %q", what, k)
		}
	}
	return nil
}

func drawJoinKeys(base []string, extra ...string) []string {
	out := make([]string, 0, len(base)+len(extra))
	out = append(out, base...)
	out = append(out, extra...)
	return out
}

func (c *drawCompiler) numField(m map[string]any, key, prefix string, def float32, nonNeg bool) (drawNum, error) {
	raw, ok := m[key]
	if !ok || raw == nil {
		return c.num(prefix+"."+key, def), nil
	}
	f, err := drawNumber(raw, key)
	if err != nil {
		return drawNum{}, err
	}
	if nonNeg && f < 0 {
		return drawNum{}, fmt.Errorf("%s must not be negative", key)
	}
	return c.num(prefix+"."+key, f), nil
}

func (c *drawCompiler) colorField(m map[string]any, key, prefix string, def *s.Color) (drawColor, error) {
	raw, ok := m[key]
	if !ok || raw == nil {
		if def == nil {
			return drawColor{}, fmt.Errorf("%s is required", key)
		}
		return c.color(prefix+"."+key, *def), nil
	}
	col, err := resolveColor(raw)
	if err != nil {
		return drawColor{}, fmt.Errorf("%s: %w", key, err)
	}
	return c.color(prefix+"."+key, col), nil
}

func parseDrawBounds(raw any, key string, c *drawCompiler) (drawClipRect, error) {
	m, err := drawObject(raw, key)
	if err != nil {
		return drawClipRect{}, err
	}
	if err := drawCheckKeys(m, key, "x", "y", "w", "h"); err != nil {
		return drawClipRect{}, err
	}
	out := drawClipRect{
		x: drawNum{static: 0}, y: drawNum{static: 0},
		w: drawNum{static: 1}, h: drawNum{static: 1},
		radius: drawNum{static: 0},
	}
	if out.x, err = c.numField(m, "x", key, 0, false); err != nil {
		return out, fmt.Errorf("%s.x: %w", key, err)
	}
	if out.y, err = c.numField(m, "y", key, 0, false); err != nil {
		return out, fmt.Errorf("%s.y: %w", key, err)
	}
	if out.w, err = c.numField(m, "w", key, 1, true); err != nil {
		return out, fmt.Errorf("%s.w: %w", key, err)
	}
	if out.h, err = c.numField(m, "h", key, 1, true); err != nil {
		return out, fmt.Errorf("%s.h: %w", key, err)
	}
	return out, nil
}

func parseDrawInset(raw any, key string, c *drawCompiler) (drawInsets, error) {
	if _, ok := drawFloat(raw); ok {
		f, err := drawNumber(raw, key)
		if err != nil {
			return drawInsets{}, err
		}
		if f < 0 {
			return drawInsets{}, fmt.Errorf("%s must not be negative", key)
		}
		n := c.num(key+".all", f)
		return drawInsets{top: n, right: n, bottom: n, left: n}, nil
	}
	m, err := drawObject(raw, key)
	if err != nil {
		return drawInsets{}, err
	}
	if err := drawCheckKeys(m, key, "top", "right", "bottom", "left"); err != nil {
		return drawInsets{}, err
	}
	var out drawInsets
	if out.top, err = c.numField(m, "top", key, 0, true); err != nil {
		return out, fmt.Errorf("%s.top: %w", key, err)
	}
	if out.right, err = c.numField(m, "right", key, 0, true); err != nil {
		return out, fmt.Errorf("%s.right: %w", key, err)
	}
	if out.bottom, err = c.numField(m, "bottom", key, 0, true); err != nil {
		return out, fmt.Errorf("%s.bottom: %w", key, err)
	}
	if out.left, err = c.numField(m, "left", key, 0, true); err != nil {
		return out, fmt.Errorf("%s.left: %w", key, err)
	}
	return out, nil
}

func parseDrawSpecClip(raw any, key string, c *drawCompiler) (bool, drawNum, error) {
	switch x := raw.(type) {
	case bool:
		return x, c.num(key+".radius", 0), nil
	case map[string]any:
		if err := drawCheckKeys(x, key, "radius"); err != nil {
			return false, drawNum{}, err
		}
		radius, err := c.numField(x, "radius", key, 0, true)
		if err != nil {
			return false, drawNum{}, fmt.Errorf("%s.radius: %w", key, err)
		}
		return true, radius, nil
	default:
		return false, drawNum{}, fmt.Errorf("%s expects a boolean or { radius }, got %T", key, raw)
	}
}

func parseDrawClip(raw any, key string, c *drawCompiler) (*drawClipRect, error) {
	m, err := drawObject(raw, key)
	if err != nil {
		return nil, err
	}
	if err := drawCheckKeys(m, key, "x", "y", "w", "h", "radius"); err != nil {
		return nil, err
	}
	out := &drawClipRect{
		x: drawNum{static: 0}, y: drawNum{static: 0},
		w: drawNum{static: 1}, h: drawNum{static: 1},
	}
	if out.x, err = c.numField(m, "x", key, 0, false); err != nil {
		return nil, fmt.Errorf("%s.x: %w", key, err)
	}
	if out.y, err = c.numField(m, "y", key, 0, false); err != nil {
		return nil, fmt.Errorf("%s.y: %w", key, err)
	}
	if out.w, err = c.numField(m, "w", key, 1, true); err != nil {
		return nil, fmt.Errorf("%s.w: %w", key, err)
	}
	if out.h, err = c.numField(m, "h", key, 1, true); err != nil {
		return nil, fmt.Errorf("%s.h: %w", key, err)
	}
	if out.radius, err = c.numField(m, "radius", key, 0, true); err != nil {
		return nil, fmt.Errorf("%s.radius: %w", key, err)
	}
	return out, nil
}

func parseDrawPaint(raw any, key string, c *drawCompiler) (drawPaint, error) {
	if raw == nil {
		return drawPaint{kind: drawPaintNone}, nil
	}
	if _, ok := raw.(string); ok {
		col, err := resolveColor(raw)
		if err != nil {
			return drawPaint{}, fmt.Errorf("%s: %w", key, err)
		}
		return drawPaint{kind: drawPaintSolid, solid: c.color(key, col)}, nil
	}
	m, err := drawObject(raw, key)
	if err != nil {
		return drawPaint{}, err
	}
	typ, ok := m["type"].(string)
	if !ok {
		return drawPaint{}, fmt.Errorf("%s.type expects linear, radial or checker", key)
	}
	switch typ {
	case "linear":
		if err := drawCheckKeys(m, key, "type", "from", "to", "angle", "start", "end", "oklab", "stops"); err != nil {
			return drawPaint{}, err
		}
		p := drawPaint{kind: drawPaintLinear}
		if rawStops, ok := m["stops"]; ok && rawStops != nil {
			stops, err := parseDrawStops(rawStops, key+".stops", c)
			if err != nil {
				return drawPaint{}, err
			}
			p.stops = stops
		} else {
			if p.from, err = c.colorField(m, "from", key, nil); err != nil {
				return drawPaint{}, fmt.Errorf("%s.from: %w", key, err)
			}
			if p.to, err = c.colorField(m, "to", key, nil); err != nil {
				return drawPaint{}, fmt.Errorf("%s.to: %w", key, err)
			}
		}
		if p.angle, err = c.numField(m, "angle", key, 180, false); err != nil {
			return drawPaint{}, fmt.Errorf("%s.angle: %w", key, err)
		}
		if p.start, err = c.numField(m, "start", key, 0, false); err != nil {
			return drawPaint{}, fmt.Errorf("%s.start: %w", key, err)
		}
		if p.end, err = c.numField(m, "end", key, 0, false); err != nil {
			return drawPaint{}, fmt.Errorf("%s.end: %w", key, err)
		}
		if rawOklab, ok := m["oklab"]; ok && rawOklab != nil {
			b, ok := rawOklab.(bool)
			if !ok {
				return drawPaint{}, fmt.Errorf("%s.oklab expects a boolean", key)
			}
			p.oklab = b
		}
		return p, nil
	case "radial":
		if err := drawCheckKeys(m, key, "type", "centerX", "centerY", "radius", "from", "to", "oklab", "stops"); err != nil {
			return drawPaint{}, err
		}
		p := drawPaint{kind: drawPaintRadial}
		if rawStops, ok := m["stops"]; ok && rawStops != nil {
			stops, err := parseDrawStops(rawStops, key+".stops", c)
			if err != nil {
				return drawPaint{}, err
			}
			p.stops = stops
		} else {
			from, err := c.colorField(m, "from", key, nil)
			if err != nil {
				return drawPaint{}, fmt.Errorf("%s.from: %w", key, err)
			}
			to, err := c.colorField(m, "to", key, nil)
			if err != nil {
				return drawPaint{}, fmt.Errorf("%s.to: %w", key, err)
			}
			p.stops = []drawGradientStop{
				{at: c.num(key+".stop0.at", 0), color: from},
				{at: c.num(key+".stop1.at", 1), color: to},
			}
		}
		if p.centerX, err = c.numField(m, "centerX", key, 0.5, false); err != nil {
			return drawPaint{}, fmt.Errorf("%s.centerX: %w", key, err)
		}
		if p.centerY, err = c.numField(m, "centerY", key, 0.5, false); err != nil {
			return drawPaint{}, fmt.Errorf("%s.centerY: %w", key, err)
		}
		if p.radius, err = c.numField(m, "radius", key, 0, true); err != nil {
			return drawPaint{}, fmt.Errorf("%s.radius: %w", key, err)
		}
		if rawOklab, ok := m["oklab"]; ok && rawOklab != nil {
			b, ok := rawOklab.(bool)
			if !ok {
				return drawPaint{}, fmt.Errorf("%s.oklab expects a boolean", key)
			}
			p.oklab = b
		}
		return p, nil
	case "checker":
		if err := drawCheckKeys(m, key, "type", "cell", "colorA", "colorB"); err != nil {
			return drawPaint{}, err
		}
		p := drawPaint{kind: drawPaintChecker}
		if p.cell, err = c.numField(m, "cell", key, 8, true); err != nil {
			return drawPaint{}, fmt.Errorf("%s.cell: %w", key, err)
		}
		if p.cell.value() <= 0 {
			return drawPaint{}, fmt.Errorf("%s.cell must be positive", key)
		}
		white := s.RGB(255, 255, 255)
		gray := s.RGB(208, 208, 208)
		if p.colorA, err = c.colorField(m, "colorA", key, &white); err != nil {
			return drawPaint{}, fmt.Errorf("%s.colorA: %w", key, err)
		}
		if p.colorB, err = c.colorField(m, "colorB", key, &gray); err != nil {
			return drawPaint{}, fmt.Errorf("%s.colorB: %w", key, err)
		}
		return p, nil
	default:
		return drawPaint{}, fmt.Errorf("%s.type %q is not linear, radial or checker", key, typ)
	}
}

type rawStop struct {
	at    float32
	color s.Color
}

func parseDrawStops(raw any, key string, c *drawCompiler) ([]drawGradientStop, error) {
	arr, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("%s expects an array", key)
	}
	if len(arr) == 0 || len(arr) > maxDrawStops {
		return nil, fmt.Errorf("%s count must be 1..%d", key, maxDrawStops)
	}
	rawStops := make([]rawStop, 0, len(arr))
	for i, item := range arr {
		what := fmt.Sprintf("%s[%d]", key, i)
		m, err := drawObject(item, what)
		if err != nil {
			return nil, err
		}
		if err := drawCheckKeys(m, what, "at", "offset", "color"); err != nil {
			return nil, err
		}
		rawAt, ok := m["at"]
		if !ok {
			rawAt, ok = m["offset"]
		}
		if !ok {
			return nil, fmt.Errorf("%s.at is required", what)
		}
		at, err := drawNumber(rawAt, what+".at")
		if err != nil {
			return nil, err
		}
		if at < 0 || at > 1 {
			return nil, fmt.Errorf("%s.at must be within 0..1", what)
		}
		rawColor, ok := m["color"]
		if !ok || rawColor == nil {
			return nil, fmt.Errorf("%s.color is required", what)
		}
		rawCol, err := resolveColor(rawColor)
		if err != nil {
			return nil, fmt.Errorf("%s.color: %w", what, err)
		}
		rawStops = append(rawStops, rawStop{at: at, color: rawCol})
	}
	sort.SliceStable(rawStops, func(i, j int) bool { return rawStops[i].at < rawStops[j].at })
	out := make([]drawGradientStop, 0, len(rawStops))
	for i, rs := range rawStops {
		sk := fmt.Sprintf("%s[%d]", key, i)
		out = append(out, drawGradientStop{
			at:    c.num(sk+".at", rs.at),
			color: c.color(sk+".color", rs.color),
		})
	}
	return out, nil
}

func parseDrawShadows(raw any, key string, c *drawCompiler) ([]drawShadow, error) {
	if raw == nil {
		return nil, nil
	}
	var items []any
	switch x := raw.(type) {
	case []any:
		items = x
	case map[string]any:
		items = []any{x}
	default:
		return nil, fmt.Errorf("%s expects an object or array of shadow objects, got %T", key, raw)
	}
	if len(items) == 0 {
		return nil, nil
	}
	if len(items) > maxDrawShadows {
		return nil, fmt.Errorf("%s count exceeds %d", key, maxDrawShadows)
	}
	out := make([]drawShadow, 0, len(items))
	for i, item := range items {
		what := fmt.Sprintf("%s[%d]", key, i)
		if len(items) == 1 {
			what = key
		}
		m, err := drawObject(item, what)
		if err != nil {
			return nil, err
		}
		if err := drawCheckKeys(m, what, "x", "y", "blur", "spread", "color", "inset"); err != nil {
			return nil, err
		}
		var sh drawShadow
		if sh.x, err = c.numField(m, "x", what, 0, false); err != nil {
			return nil, fmt.Errorf("%s.x: %w", what, err)
		}
		if sh.y, err = c.numField(m, "y", what, 0, false); err != nil {
			return nil, fmt.Errorf("%s.y: %w", what, err)
		}
		if sh.blur, err = c.numField(m, "blur", what, 0, true); err != nil {
			return nil, fmt.Errorf("%s.blur: %w", what, err)
		}
		if sh.spread, err = c.numField(m, "spread", what, 0, false); err != nil {
			return nil, fmt.Errorf("%s.spread: %w", what, err)
		}
		if sh.color, err = c.colorField(m, "color", what, nil); err != nil {
			return nil, fmt.Errorf("%s.color: %w", what, err)
		}
		if rawInset, ok := m["inset"]; ok && rawInset != nil {
			b, ok := rawInset.(bool)
			if !ok {
				return nil, fmt.Errorf("%s.inset expects a boolean", what)
			}
			sh.inset = b
		}
		out = append(out, sh)
	}
	return out, nil
}

var drawShapeCommonKeys = []string{
	"shape", "fill", "stroke", "strokeWidth", "lineCap", "lineJoin", "miterLimit",
	"dash", "dashOffset", "fillRule", "trim", "shadow", "clip", "opacity",
}

func parseDrawLayer(raw any, idx int, c *drawCompiler) (drawLayer, error) {
	prefix := fmt.Sprintf("layers[%d]", idx)
	m, err := drawObject(raw, prefix)
	if err != nil {
		return drawLayer{}, err
	}
	shape, ok := m["shape"].(string)
	if !ok {
		return drawLayer{}, fmt.Errorf("%s.shape expects a string", prefix)
	}
	var allowed []string
	var layer drawLayer
	switch shape {
	case "rect":
		allowed = drawJoinKeys(drawShapeCommonKeys, "x", "y", "w", "h", "radius", "radii")
		layer.kind = drawShapeRect
	case "circle":
		allowed = drawJoinKeys(drawShapeCommonKeys, "cx", "cy", "r")
		layer.kind = drawShapeCircle
	case "ellipse":
		allowed = drawJoinKeys(drawShapeCommonKeys, "cx", "cy", "rx", "ry")
		layer.kind = drawShapeEllipse
	case "line":
		allowed = drawJoinKeys(drawShapeCommonKeys, "x1", "y1", "x2", "y2")
		layer.kind = drawShapeLine
	case "polyline":
		allowed = drawJoinKeys(drawShapeCommonKeys, "points", "closed")
		layer.kind = drawShapePolyline
	case "arc":
		allowed = drawJoinKeys(drawShapeCommonKeys, "cx", "cy", "r", "startAngle", "endAngle")
		layer.kind = drawShapeArc
	case "ring":
		allowed = drawJoinKeys(drawShapeCommonKeys, "cx", "cy", "r", "thickness", "startAngle", "endAngle")
		layer.kind = drawShapeRing
	case "path":
		allowed = drawJoinKeys(drawShapeCommonKeys, "commands", "d")
		layer.kind = drawShapePath
	default:
		return drawLayer{}, fmt.Errorf("%s.shape %q is not rect, circle, ellipse, line, polyline, arc, ring or path", prefix, shape)
	}
	if err := drawCheckKeys(m, prefix, allowed...); err != nil {
		return drawLayer{}, err
	}
	layer.opacity = c.num(prefix+".opacity", 1)
	layer.strokeWidth = c.num(prefix+".strokeWidth", 1)
	layer.miterLimit = c.num(prefix+".miterLimit", 0)
	layer.cap = ui.RoundCap
	layer.join = ui.RoundJoin
	layer.fillRule = ui.NonZero

	switch layer.kind {
	case drawShapeRect:
		if layer.x, err = c.numField(m, "x", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.x: %w", prefix, err)
		}
		if layer.y, err = c.numField(m, "y", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.y: %w", prefix, err)
		}
		if layer.w, err = c.numField(m, "w", prefix, 1, true); err != nil {
			return layer, fmt.Errorf("%s.w: %w", prefix, err)
		}
		if layer.h, err = c.numField(m, "h", prefix, 1, true); err != nil {
			return layer, fmt.Errorf("%s.h: %w", prefix, err)
		}
		if layer.radius, err = c.numField(m, "radius", prefix, 0, true); err != nil {
			return layer, fmt.Errorf("%s.radius: %w", prefix, err)
		}
		if rawRadii, ok := m["radii"]; ok && rawRadii != nil {
			arr, ok := rawRadii.([]any)
			if !ok || len(arr) != 4 {
				return layer, fmt.Errorf("%s.radii expects [topLeft, topRight, bottomRight, bottomLeft]", prefix)
			}
			for i, v := range arr {
				f, err := drawNumber(v, fmt.Sprintf("%s.radii[%d]", prefix, i))
				if err != nil || f < 0 {
					return layer, fmt.Errorf("%s.radii[%d] expects a non-negative number", prefix, i)
				}
				layer.radii[i] = c.num(fmt.Sprintf("%s.radii[%d]", prefix, i), f)
			}
			layer.hasRadii = true
		} else {
			r := layer.radius
			layer.radii = [4]drawNum{r, r, r, r}
		}
	case drawShapeCircle:
		if layer.cx, err = c.numField(m, "cx", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cx: %w", prefix, err)
		}
		if layer.cy, err = c.numField(m, "cy", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cy: %w", prefix, err)
		}
		if layer.r, err = c.numField(m, "r", prefix, 0.5, true); err != nil {
			return layer, fmt.Errorf("%s.r: %w", prefix, err)
		}
	case drawShapeEllipse:
		if layer.cx, err = c.numField(m, "cx", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cx: %w", prefix, err)
		}
		if layer.cy, err = c.numField(m, "cy", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cy: %w", prefix, err)
		}
		if layer.rx, err = c.numField(m, "rx", prefix, 0.5, true); err != nil {
			return layer, fmt.Errorf("%s.rx: %w", prefix, err)
		}
		if layer.ry, err = c.numField(m, "ry", prefix, 0.5, true); err != nil {
			return layer, fmt.Errorf("%s.ry: %w", prefix, err)
		}
	case drawShapeLine:
		if layer.x1, err = c.numField(m, "x1", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.x1: %w", prefix, err)
		}
		if layer.y1, err = c.numField(m, "y1", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.y1: %w", prefix, err)
		}
		if layer.x2, err = c.numField(m, "x2", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.x2: %w", prefix, err)
		}
		if layer.y2, err = c.numField(m, "y2", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.y2: %w", prefix, err)
		}
	case drawShapePolyline:
		rawPts, ok := m["points"]
		if !ok {
			return layer, fmt.Errorf("%s.points is required", prefix)
		}
		arr, ok := rawPts.([]any)
		if !ok {
			return layer, fmt.Errorf("%s.points expects an array of [x, y]", prefix)
		}
		if len(arr) < 2 || len(arr) > maxDrawPoints {
			return layer, fmt.Errorf("%s.points count must be 2..%d", prefix, maxDrawPoints)
		}
		layer.points = make([]drawPoint, 0, len(arr))
		for i, item := range arr {
			pair, ok := item.([]any)
			if !ok || len(pair) != 2 {
				return layer, fmt.Errorf("%s.points[%d] expects [x, y]", prefix, i)
			}
			px, err := drawNumber(pair[0], fmt.Sprintf("%s.points[%d].x", prefix, i))
			if err != nil {
				return layer, err
			}
			py, err := drawNumber(pair[1], fmt.Sprintf("%s.points[%d].y", prefix, i))
			if err != nil {
				return layer, err
			}
			layer.points = append(layer.points, drawPoint{
				x: c.num(fmt.Sprintf("%s.points[%d].x", prefix, i), px),
				y: c.num(fmt.Sprintf("%s.points[%d].y", prefix, i), py),
			})
		}
		if rawClosed, ok := m["closed"]; ok && rawClosed != nil {
			b, ok := rawClosed.(bool)
			if !ok {
				return layer, fmt.Errorf("%s.closed expects a boolean", prefix)
			}
			layer.closed = b
		}
	case drawShapeArc:
		if layer.cx, err = c.numField(m, "cx", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cx: %w", prefix, err)
		}
		if layer.cy, err = c.numField(m, "cy", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cy: %w", prefix, err)
		}
		if layer.r, err = c.numField(m, "r", prefix, 0.5, true); err != nil {
			return layer, fmt.Errorf("%s.r: %w", prefix, err)
		}
		if layer.startAngle, err = c.numField(m, "startAngle", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.startAngle: %w", prefix, err)
		}
		if layer.endAngle, err = c.numField(m, "endAngle", prefix, 360, false); err != nil {
			return layer, fmt.Errorf("%s.endAngle: %w", prefix, err)
		}
	case drawShapeRing:
		if layer.cx, err = c.numField(m, "cx", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cx: %w", prefix, err)
		}
		if layer.cy, err = c.numField(m, "cy", prefix, 0.5, false); err != nil {
			return layer, fmt.Errorf("%s.cy: %w", prefix, err)
		}
		if layer.r, err = c.numField(m, "r", prefix, 0.5, true); err != nil {
			return layer, fmt.Errorf("%s.r: %w", prefix, err)
		}
		if layer.thickness, err = c.numField(m, "thickness", prefix, 0.1, true); err != nil {
			return layer, fmt.Errorf("%s.thickness: %w", prefix, err)
		}
		if layer.startAngle, err = c.numField(m, "startAngle", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.startAngle: %w", prefix, err)
		}
		if layer.endAngle, err = c.numField(m, "endAngle", prefix, 360, false); err != nil {
			return layer, fmt.Errorf("%s.endAngle: %w", prefix, err)
		}
	case drawShapePath:
		rawD, hasD := m["d"]
		rawCmds, hasCmds := m["commands"]
		if !hasD && !hasCmds {
			return layer, fmt.Errorf("%s requires commands or d", prefix)
		}
		var rawCmdsList []drawRawPathCmd
		if hasCmds && rawCmds != nil {
			list, err := parseDrawPathCommandList(rawCmds, prefix+".commands")
			if err != nil {
				return layer, err
			}
			rawCmdsList = list
		} else {
			str, ok := rawD.(string)
			if !ok {
				return layer, fmt.Errorf("%s.d expects a string", prefix)
			}
			list, err := parseDrawPathData(str, prefix+".d")
			if err != nil {
				return layer, err
			}
			rawCmdsList = list
		}
		if len(rawCmdsList) == 0 {
			return layer, fmt.Errorf("%s path has no commands", prefix)
		}
		if len(rawCmdsList) > maxDrawPathCommands {
			return layer, fmt.Errorf("%s path command count exceeds %d", prefix, maxDrawPathCommands)
		}
		layer.cmds = make([]drawPathCmd, 0, len(rawCmdsList))
		for i, rc := range rawCmdsList {
			cmd := drawPathCmd{op: rc.op, coords: make([]drawNum, len(rc.coords))}
			for j, v := range rc.coords {
				cmd.coords[j] = c.num(fmt.Sprintf("%s.cmd[%d].%d", prefix, i, j), v)
			}
			layer.cmds = append(layer.cmds, cmd)
		}
	}

	// Common paint/stroke properties.
	if rawFill, ok := m["fill"]; ok {
		layer.fill, err = parseDrawPaint(rawFill, prefix+".fill", c)
		if err != nil {
			return layer, err
		}
	}
	if rawStroke, ok := m["stroke"]; ok {
		layer.stroke, err = parseDrawPaint(rawStroke, prefix+".stroke", c)
		if err != nil {
			return layer, err
		}
	}
	if layer.stroke.kind == drawPaintChecker {
		return layer, fmt.Errorf("%s.stroke: checker pattern is only supported for fill", prefix)
	}
	if layer.stroke.kind == drawPaintRadial {
		return layer, fmt.Errorf("%s.stroke: radial gradient stroke is not supported (use a radial fill or linear stroke)", prefix)
	}
	if rawWidth, ok := m["strokeWidth"]; ok && rawWidth != nil {
		f, err := drawNumber(rawWidth, prefix+".strokeWidth")
		if err != nil {
			return layer, fmt.Errorf("%s.strokeWidth: %w", prefix, err)
		}
		if f <= 0 {
			return layer, fmt.Errorf("%s.strokeWidth must be positive", prefix)
		}
		layer.strokeWidth = c.num(prefix+".strokeWidth", f)
	}
	if rawCap, ok := m["lineCap"]; ok && rawCap != nil {
		str, ok := rawCap.(string)
		if !ok {
			return layer, fmt.Errorf("%s.lineCap expects round, butt or square", prefix)
		}
		switch str {
		case "round":
			layer.cap = ui.RoundCap
		case "butt":
			layer.cap = ui.ButtCap
		case "square":
			layer.cap = ui.SquareCap
		default:
			return layer, fmt.Errorf("%s.lineCap %q is not round, butt or square", prefix, str)
		}
	}
	if rawJoin, ok := m["lineJoin"]; ok && rawJoin != nil {
		str, ok := rawJoin.(string)
		if !ok {
			return layer, fmt.Errorf("%s.lineJoin expects round, miter or bevel", prefix)
		}
		switch str {
		case "round":
			layer.join = ui.RoundJoin
		case "miter":
			layer.join = ui.MiterJoin
		case "bevel":
			layer.join = ui.BevelJoin
		default:
			return layer, fmt.Errorf("%s.lineJoin %q is not round, miter or bevel", prefix, str)
		}
	}
	if rawLimit, ok := m["miterLimit"]; ok && rawLimit != nil {
		f, err := drawNumber(rawLimit, prefix+".miterLimit")
		if err != nil {
			return layer, fmt.Errorf("%s.miterLimit: %w", prefix, err)
		}
		if f < 1 {
			return layer, fmt.Errorf("%s.miterLimit must be at least 1", prefix)
		}
		layer.miterLimit = c.num(prefix+".miterLimit", f)
	}
	if rawDash, ok := m["dash"]; ok && rawDash != nil {
		arr, ok := rawDash.([]any)
		if !ok {
			return layer, fmt.Errorf("%s.dash expects an array of lengths", prefix)
		}
		if len(arr) > maxDrawDashLengths {
			return layer, fmt.Errorf("%s.dash count exceeds %d", prefix, maxDrawDashLengths)
		}
		layer.dash = make([]drawNum, 0, len(arr))
		for i, v := range arr {
			f, err := drawNumber(v, fmt.Sprintf("%s.dash[%d]", prefix, i))
			if err != nil || f < 0 {
				return layer, fmt.Errorf("%s.dash[%d] expects a non-negative number", prefix, i)
			}
			layer.dash = append(layer.dash, c.num(fmt.Sprintf("%s.dash[%d]", prefix, i), f))
		}
	}
	if rawOffset, ok := m["dashOffset"]; ok && rawOffset != nil {
		if layer.dashOffset, err = c.numField(m, "dashOffset", prefix, 0, false); err != nil {
			return layer, fmt.Errorf("%s.dashOffset: %w", prefix, err)
		}
	}
	if rawRule, ok := m["fillRule"]; ok && rawRule != nil {
		str, ok := rawRule.(string)
		if !ok {
			return layer, fmt.Errorf("%s.fillRule expects nonzero or evenodd", prefix)
		}
		switch str {
		case "nonzero":
			layer.fillRule = ui.NonZero
		case "evenodd":
			layer.fillRule = ui.EvenOdd
		default:
			return layer, fmt.Errorf("%s.fillRule %q is not nonzero or evenodd", prefix, str)
		}
	}
	if rawTrim, ok := m["trim"]; ok && rawTrim != nil {
		arr, ok := rawTrim.([]any)
		if !ok || len(arr) != 2 {
			return layer, fmt.Errorf("%s.trim expects [from, to]", prefix)
		}
		from, err := drawNumber(arr[0], prefix+".trim[0]")
		if err != nil {
			return layer, fmt.Errorf("%s.trim[0]: %w", prefix, err)
		}
		to, err := drawNumber(arr[1], prefix+".trim[1]")
		if err != nil {
			return layer, fmt.Errorf("%s.trim[1]: %w", prefix, err)
		}
		if from < 0 || from > 1 || to < 0 || to > 1 || from > to {
			return layer, fmt.Errorf("%s.trim expects 0 <= from <= to <= 1", prefix)
		}
		layer.hasTrim = true
		layer.trimFrom = c.num(prefix+".trim[0]", from)
		layer.trimTo = c.num(prefix+".trim[1]", to)
	}
	if rawShadow, ok := m["shadow"]; ok && rawShadow != nil {
		shadows, err := parseDrawShadows(rawShadow, prefix+".shadow", c)
		if err != nil {
			return layer, err
		}
		if len(shadows) > 0 && layer.kind != drawShapeRect && layer.kind != drawShapeCircle && layer.kind != drawShapeEllipse {
			return layer, fmt.Errorf("%s.shadow: shadow is only supported on rect, circle and ellipse shapes", prefix)
		}
		layer.shadows = shadows
	}
	if rawClip, ok := m["clip"]; ok && rawClip != nil {
		clip, err := parseDrawClip(rawClip, prefix+".clip", c)
		if err != nil {
			return layer, err
		}
		layer.clip = clip
	}
	if rawOpacity, ok := m["opacity"]; ok && rawOpacity != nil {
		f, err := drawNumber(rawOpacity, prefix+".opacity")
		if err != nil {
			return layer, fmt.Errorf("%s.opacity: %w", prefix, err)
		}
		if f < 0 || f > 1 {
			return layer, fmt.Errorf("%s.opacity must be within 0..1", prefix)
		}
		layer.opacity = c.num(prefix+".opacity", f)
	}
	return layer, nil
}

// drawRawPathCmd is a parsed path command in normalized coordinates before
// leaves are compiled (used by both command arrays and SVG path data).
type drawRawPathCmd struct {
	op     byte
	coords []float32
}

func parseDrawPathCommandList(raw any, what string) ([]drawRawPathCmd, error) {
	arr, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("%s expects an array of path commands", what)
	}
	out := make([]drawRawPathCmd, 0, len(arr))
	for i, item := range arr {
		parts, ok := item.([]any)
		if !ok || len(parts) == 0 {
			return nil, fmt.Errorf("%s[%d] expects a command tuple", what, i)
		}
		opStr, ok := parts[0].(string)
		if !ok || len(opStr) != 1 {
			return nil, fmt.Errorf("%s[%d] command expects a one-letter op", what, i)
		}
		op := opStr[0]
		expected := drawPathArgCount(op)
		if expected < 0 {
			return nil, fmt.Errorf("%s[%d] unsupported path command %q", what, i, opStr)
		}
		if len(parts)-1 != expected {
			return nil, fmt.Errorf("%s[%d] %s expects %d coordinates", what, i, opStr, expected)
		}
		coords := make([]float32, expected)
		for j := 0; j < expected; j++ {
			f, err := drawNumber(parts[j+1], fmt.Sprintf("%s[%d][%d]", what, i, j+1))
			if err != nil {
				return nil, err
			}
			coords[j] = f
		}
		out = append(out, drawRawPathCmd{op: op, coords: coords})
	}
	return out, nil
}

// drawPathArgCount returns the coordinate count for a supported command, or
// -1 for an unsupported op.
func drawPathArgCount(op byte) int {
	switch op {
	case 'M', 'm', 'L', 'l', 'T', 't':
		return 2
	case 'H', 'h', 'V', 'v':
		return 1
	case 'Q', 'q', 'S', 's':
		return 4
	case 'C', 'c':
		return 6
	case 'Z', 'z':
		return 0
	default:
		return -1
	}
}

// parseDrawPathData parses normalized SVG path data for the supported command
// subset (M/L/H/V/Q/C/S/T/Z, absolute and relative, with implicit repeats).
func parseDrawPathData(d string, what string) ([]drawRawPathCmd, error) {
	if len(d) > maxDrawPathDataLen {
		return nil, fmt.Errorf("%s path data exceeds %d bytes", what, maxDrawPathDataLen)
	}
	var out []drawRawPathCmd
	i, n := 0, len(d)
	skipSpace := func() {
		for i < n {
			c := d[i]
			if c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == ',' {
				i++
				continue
			}
			break
		}
	}
	readNumber := func() (float32, error) {
		skipSpace()
		start := i
		if i < n && (d[i] == '+' || d[i] == '-') {
			i++
		}
		digits := 0
		for i < n && d[i] >= '0' && d[i] <= '9' {
			i++
			digits++
		}
		if i < n && d[i] == '.' {
			i++
			for i < n && d[i] >= '0' && d[i] <= '9' {
				i++
				digits++
			}
		}
		if digits == 0 {
			i = start
			return 0, fmt.Errorf("%s: expected number at offset %d", what, start)
		}
		if i < n && (d[i] == 'e' || d[i] == 'E') {
			i++
			if i < n && (d[i] == '+' || d[i] == '-') {
				i++
			}
			expDigits := 0
			for i < n && d[i] >= '0' && d[i] <= '9' {
				i++
				expDigits++
			}
			if expDigits == 0 {
				return 0, fmt.Errorf("%s: invalid exponent at offset %d", what, i)
			}
		}
		f, err := drawNumberFromString(d[start:i], what)
		if err != nil {
			return 0, err
		}
		return f, nil
	}
	hasNextNumber := func() bool {
		skipSpace()
		if i >= n {
			return false
		}
		c := d[i]
		return (c >= '0' && c <= '9') || c == '.' || c == '+' || c == '-'
	}
	var cmd byte
	for {
		skipSpace()
		if i >= n {
			break
		}
		c := d[i]
		if (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') {
			cmd = c
			i++
			if drawPathArgCount(cmd) < 0 {
				return nil, fmt.Errorf("%s: unsupported path command %q", what, string(cmd))
			}
		} else if cmd == 0 {
			return nil, fmt.Errorf("%s: path data must start with a command at offset %d", what, i)
		}
		argc := drawPathArgCount(cmd)
		if argc == 0 {
			out = append(out, drawRawPathCmd{op: cmd})
			cmd = 0
			continue
		}
		// At least one argument group is required after an explicit command;
		// repeated groups reuse the command (after M/m the repeat is L/l).
		groups := 0
		for {
			coords := make([]float32, argc)
			for j := 0; j < argc; j++ {
				f, err := readNumber()
				if err != nil {
					if groups == 0 {
						return nil, err
					}
					return nil, fmt.Errorf("%s: %w", what, err)
				}
				coords[j] = f
			}
			out = append(out, drawRawPathCmd{op: cmd, coords: coords})
			groups++
			if len(out) > maxDrawPathCommands {
				return nil, fmt.Errorf("%s: path command count exceeds %d", what, maxDrawPathCommands)
			}
			if !hasNextNumber() {
				break
			}
			if cmd == 'M' {
				cmd = 'L'
			} else if cmd == 'm' {
				cmd = 'l'
			}
		}
	}
	return out, nil
}

func drawNumberFromString(str, what string) (float32, error) {
	f, err := strconv.ParseFloat(str, 64)
	if err != nil {
		return 0, fmt.Errorf("%s: invalid number %q", what, str)
	}
	return drawNumber(f, what)
}
