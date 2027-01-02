package mygo

import (
	"fmt"
	"math"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// Native Split extensions: limits, collapse, gap/reset/second settle and the
// optional painted divider grip overlay (reference uiarc SplitPane pill).
// The overlay is drawn on the native frame clock through ui.Animated and
// SplitElement.DrawOver; no JavaScript frame loop participates.

type splitGripConfig struct {
	enabled      bool
	always       bool
	divider      s.Color
	dividerHover s.Color
	grip         s.Color
	gripActive   s.Color
	hasColors    bool
}

func parseSplitLimits(raw any) (ui.SplitLimits, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return ui.SplitLimits{}, fmt.Errorf("limits expects an object")
	}
	var lim ui.SplitLimits
	field := func(key string, dst *float32) error {
		v, ok := m[key]
		if !ok || v == nil {
			return nil
		}
		f, ok := propFloatAny(v)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
			return fmt.Errorf("limits.%s expects a non-negative finite number", key)
		}
		*dst = float32(f)
		return nil
	}
	if err := field("firstMin", &lim.FirstMin); err != nil {
		return ui.SplitLimits{}, err
	}
	if err := field("firstMax", &lim.FirstMax); err != nil {
		return ui.SplitLimits{}, err
	}
	if err := field("secondMin", &lim.SecondMin); err != nil {
		return ui.SplitLimits{}, err
	}
	if err := field("secondMax", &lim.SecondMax); err != nil {
		return ui.SplitLimits{}, err
	}
	return lim, nil
}

func parseSplitGrip(raw any) (splitGripConfig, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return splitGripConfig{}, fmt.Errorf("grip expects an object")
	}
	cfg := splitGripConfig{enabled: true}
	if v, ok := m["always"]; ok && v != nil {
		b, ok := v.(bool)
		if !ok {
			return splitGripConfig{}, fmt.Errorf("grip.always expects a boolean")
		}
		cfg.always = b
	}
	colors := []struct {
		key string
		dst *s.Color
	}{
		{"dividerColor", &cfg.divider},
		{"dividerHoverColor", &cfg.dividerHover},
		{"gripColor", &cfg.grip},
		{"gripActiveColor", &cfg.gripActive},
	}
	for _, c := range colors {
		v, ok := m[c.key]
		if !ok || v == nil {
			continue
		}
		str, ok := v.(string)
		if !ok {
			return splitGripConfig{}, fmt.Errorf("grip.%s expects a color string", c.key)
		}
		col, err := resolveColor(str)
		if err != nil {
			return splitGripConfig{}, fmt.Errorf("grip.%s: %w", c.key, err)
		}
		*c.dst = col
		cfg.hasColors = true
	}
	if !cfg.hasColors {
		cfg.divider = s.Palette.Border
		cfg.dividerHover = s.Palette.BorderStrong
		cfg.grip = s.Palette.BorderStrong
		cfg.gripActive = s.Palette.Text
	}
	if !cfg.divider.IsSet() {
		cfg.divider = cfg.grip
	}
	if !cfg.dividerHover.IsSet() {
		cfg.dividerHover = cfg.divider
	}
	if !cfg.grip.IsSet() {
		cfg.grip = cfg.divider
	}
	if !cfg.gripActive.IsSet() {
		cfg.gripActive = cfg.grip
	}
	return cfg, nil
}

func parseScrollbarInsets(raw any) (s.Edges, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return s.Edges{}, fmt.Errorf("scrollbarInsets expects an object")
	}
	var vals [4]float32 // top, right, bottom, left
	keys := []string{"top", "right", "bottom", "left"}
	for i, key := range keys {
		v, ok := m[key]
		if !ok || v == nil {
			continue
		}
		f, ok := propFloatAny(v)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
			return s.Edges{}, fmt.Errorf("scrollbarInsets.%s expects a non-negative finite number", key)
		}
		vals[i] = float32(f)
	}
	return s.Pad(vals[0], vals[1], vals[2], vals[3]), nil
}

func (a *Adapter) applySplitProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "limits", "collapsed", "gap", "reset", "second", "dividerLabel", "grip":
	default:
		return false, nil
	}
	if rec.Type != "Split" {
		return true, fail(key + " prop is only supported on Split")
	}
	switch key {
	case "limits":
		lim, err := parseSplitLimits(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built && rec.split != nil {
			rec.split.Limits(lim)
		}
	case "collapsed":
		b, ok := value.(bool)
		if !ok {
			return true, fail("collapsed expects a boolean")
		}
		if rec.built && rec.split != nil {
			if rec.splitCollapsed == nil {
				rec.splitCollapsed = ui.NewSignal(b)
			} else {
				rec.splitCollapsed.Set(b)
			}
			if !rec.splitCollapsedBound {
				rec.split.Collapsed(rec.splitCollapsed.Get)
				rec.splitCollapsedBound = true
			}
		}
	case "gap":
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
			return true, fail("gap expects a non-negative finite number")
		}
		if rec.built && rec.split != nil {
			rec.split.Gap(float32(f))
		}
	case "reset":
		f, ok := propFloatAny(value)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f < 0 {
			return true, fail("reset expects a non-negative finite number")
		}
		if rec.built && rec.split != nil {
			rec.split.Reset(float32(f))
		}
	case "second":
		b, ok := value.(bool)
		if !ok {
			return true, fail("second expects a boolean")
		}
		if b && rec.built && rec.split != nil && !rec.splitSecond {
			rec.split.Second()
			rec.splitSecond = true
		}
	case "dividerLabel":
		str, ok := value.(string)
		if !ok {
			return true, fail("dividerLabel expects a string")
		}
		if rec.built && rec.split != nil {
			rec.split.Label(str)
		}
	case "grip":
		cfg, err := parseSplitGrip(value)
		if err != nil {
			return true, fail(err.Error())
		}
		if rec.built {
			rec.splitGrip = cfg
			if rec.element.Valid() {
				rec.element.Repaint()
			}
		}
	}
	return true, nil
}

const (
	splitGripThick  float32 = 4
	splitGripLength float32 = 32
	splitHitSlop    float64 = 7
)

func splitDividerCenter(split, firstProbe, secondProbe ui.Element, vertical bool, collapsed func() bool) (float32, bool) {
	if collapsed != nil && collapsed() {
		return 0, false
	}
	if !split.Valid() || !firstProbe.Valid() || !secondProbe.Valid() {
		return 0, false
	}
	rb := split.Bounds()
	fb := firstProbe.Bounds()
	sb := secondProbe.Bounds()
	if fb.W <= 0 || fb.H <= 0 || sb.W <= 0 || sb.H <= 0 {
		return 0, false
	}
	if vertical {
		if sb.Y >= fb.Y+fb.H-0.5 {
			return (fb.Y+fb.H+sb.Y)/2 - rb.Y, true
		}
		if fb.Y >= sb.Y+sb.H-0.5 {
			return (sb.Y+sb.H+fb.Y)/2 - rb.Y, true
		}
		return 0, false
	}
	if sb.X >= fb.X+fb.W-0.5 {
		return (fb.X+fb.W+sb.X)/2 - rb.X, true
	}
	if fb.X >= sb.X+sb.W-0.5 {
		return (sb.X+sb.W+fb.X)/2 - rb.X, true
	}
	return 0, false
}

func (a *Adapter) setupSplitGrip(rec *NodeRecord, split *ui.SplitElement, vertical, drawLine bool, firstProbe, secondProbe *ui.Element) {
	window := ui.Current()
	hovered := ui.NewSignal(false)
	active := ui.NewSignal(false)
	paintProbe := split.Element
	anim := ui.NewAnimated(0, ui.Animation{
		Duration: 160 * time.Millisecond,
		Ease:     ui.CubicBezier(0.22, 1, 0.36, 1),
	})
	ui.Watch(func() bool {
		return hovered.Get() || active.Get()
	}, func(shown, _ bool) {
		target := float32(0)
		if shown {
			target = 1
		}
		if window.Preferences().ReduceMotion || window.Instant() {
			anim.Jump(target)
		} else {
			anim.Set(target)
		}
	})
	ui.Effect(func() {
		anim.Get()
		hovered.Get()
		active.Get()
		paintProbe.Repaint()
	})
	ui.OnCleanup(func() { safeCall(anim.Stop) })

	collapsed := func() bool {
		return rec.splitCollapsed != nil && rec.splitCollapsed.Peek()
	}
	isNearDivider := func(coord float32) bool {
		center, ok := splitDividerCenter(split.Element, *firstProbe, *secondProbe, vertical, collapsed)
		if !ok {
			return false
		}
		return math.Abs(float64(coord-center)) <= splitHitSlop
	}
	split.OnPointerMove(func(x, y float32) {
		coord := x
		if vertical {
			coord = y
		}
		hovered.Set(isNearDivider(coord))
	})
	split.OnHover(func(in bool) {
		if !in {
			hovered.Set(false)
		}
	})
	split.ObserveInput(func(ev ui.InputEvent) {
		switch ev.Kind {
		case ui.InputPointerDown:
			coord := ev.X
			if vertical {
				coord = ev.Y
			}
			if isNearDivider(coord) {
				active.Set(true)
			}
		case ui.InputPointerUp:
			active.Set(false)
		}
	})
	split.DrawOver(func(p *ui.Painter, r ui.Rect) {
		center, ok := splitDividerCenter(split.Element, *firstProbe, *secondProbe, vertical, collapsed)
		if !ok {
			return
		}
		prog := anim.Peek()
		if p.ReduceMotion() {
			if hovered.Peek() || active.Peek() {
				prog = 1
			} else {
				prog = 0
			}
		}
		paintSplitOverlay(p, r, rec.splitGrip, vertical, center, prog, active.Peek(), drawLine)
	})
}

func paintSplitOverlay(p *ui.Painter, r ui.Rect, cfg splitGripConfig, vertical bool, center, prog float32, active, drawLine bool) {
	if drawLine || prog > 0.01 {
		lineColor := cfg.divider
		if prog > 0.01 {
			lineColor = cfg.divider.MixOklab(cfg.dividerHover, prog)
		}
		if vertical {
			p.Fill(ui.Rect{X: r.X, Y: r.Y + center - 0.5, W: r.W, H: 1}, lineColor, 0)
		} else {
			p.Fill(ui.Rect{X: r.X + center - 0.5, Y: r.Y, W: 1, H: r.H}, lineColor, 0)
		}
	}
	alpha := prog
	scale := float32(0.6 + 0.4*prog)
	if cfg.always {
		alpha = max(alpha, 0.72)
		if prog == 0 {
			scale = 1
		}
	}
	if alpha <= 0.01 {
		return
	}
	gripColor := cfg.grip.Alpha(alpha)
	if active {
		gripColor = cfg.gripActive.Alpha(alpha)
	}
	gripLen := min(splitGripLength*scale, max(r.H-8, 0))
	if vertical {
		gripLen = min(splitGripLength*scale, max(r.W-8, 0))
	}
	if gripLen <= 0 {
		return
	}
	if vertical {
		gx := r.X + (r.W-gripLen)/2
		gy := r.Y + center - splitGripThick/2
		p.Fill(ui.Rect{X: gx, Y: gy, W: gripLen, H: splitGripThick}, gripColor, splitGripThick/2)
	} else {
		gx := r.X + center - splitGripThick/2
		gy := r.Y + (r.H-gripLen)/2
		p.Fill(ui.Rect{X: gx, Y: gy, W: splitGripThick, H: gripLen}, gripColor, splitGripThick/2)
	}
}
