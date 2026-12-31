package mygo

import (
	"fmt"
	"math"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

type sliderAppearance struct {
	trackSize, thumbSize, thumbRadius, thumbBorderWidth float32
	hoverLift, pressedLift                              float32
	trackColor, fillColor, thumbColor, thumbBorderColor s.Color
	tickColor, activeTickColor                          s.Color
	thumbShadow                                         []s.BoxShadow
	motion                                              *ui.Animation
}

func parseSliderAppearance(value any) (sliderAppearance, error) {
	m, ok := value.(map[string]any)
	if !ok {
		return sliderAppearance{}, fmt.Errorf("sliderAppearance expects an object")
	}
	v := sliderAppearance{trackSize: 6, thumbSize: 18, thumbRadius: -1, thumbBorderWidth: -1}
	for key, raw := range m {
		var n *float32
		var c *s.Color
		switch key {
		case "trackSize":
			n = &v.trackSize
		case "thumbSize":
			n = &v.thumbSize
		case "thumbRadius":
			n = &v.thumbRadius
		case "thumbBorderWidth":
			n = &v.thumbBorderWidth
		case "hoverLift":
			n = &v.hoverLift
		case "pressedLift":
			n = &v.pressedLift
		case "trackColor":
			c = &v.trackColor
		case "fillColor":
			c = &v.fillColor
		case "thumbColor":
			c = &v.thumbColor
		case "thumbBorderColor":
			c = &v.thumbBorderColor
		case "tickColor":
			c = &v.tickColor
		case "activeTickColor":
			c = &v.activeTickColor
		case "thumbShadow":
			shadows, ok := raw.([]any)
			if !ok || len(shadows) > 8 {
				return v, fmt.Errorf("sliderAppearance.thumbShadow expects at most 8 shadows")
			}
			for i, item := range shadows {
				sh, err := parseShadow(item)
				if err != nil {
					return v, fmt.Errorf("sliderAppearance.thumbShadow[%d]: %w", i, err)
				}
				for _, f := range []float32{sh.X, sh.Y, sh.Blur, sh.Spread} {
					if !validSliderLength(float64(f), -256) {
						return v, fmt.Errorf("sliderAppearance.thumbShadow[%d]: geometry out of range", i)
					}
				}
				v.thumbShadow = append(v.thumbShadow, sh)
			}
		case "motion":
			var err error
			if v.motion, err = parseSliderMotion(raw); err != nil {
				return v, fmt.Errorf("sliderAppearance.motion: %w", err)
			}
		default:
			return v, fmt.Errorf("unknown sliderAppearance property %q", key)
		}
		if n != nil {
			lo := float64(0)
			if key == "trackSize" || key == "thumbSize" {
				lo = 1
			}
			f, ok := propFloatAny(raw)
			if !ok || !validSliderLength(f, lo) {
				return v, fmt.Errorf("sliderAppearance.%s expects a finite number in %g..256", key, lo)
			}
			*n = float32(f)
		}
		if c != nil {
			var err error
			if *c, err = resolveColor(raw); err != nil {
				return v, fmt.Errorf("sliderAppearance.%s: %w", key, err)
			}
		}
	}
	return v, nil
}

func validSliderLength(v, lo float64) bool { return v >= lo && v <= 256 }

func parseSliderMotion(raw any) (motion *ui.Animation, err error) {
	motion, err = parseDrawMotion(raw)
	if err != nil || motion == nil {
		return motion, err
	}
	if motion.Duration < 0 {
		return nil, fmt.Errorf("duration must not be negative")
	}
	if motion.Duration == 0 {
		// MyGo checks spring physics by panicking on unusable coefficients.
		// Validate before installing the appearance into a live UI binding.
		defer func() {
			if recover() != nil {
				motion, err = nil, fmt.Errorf("invalid spring parameters")
			}
		}()
		motion.Spring.Progress(0)
	}
	return motion, nil
}

func (a *Adapter) applySliderAppearance(rec *NodeRecord, value any, fail func(string) error) error {
	v, err := parseSliderAppearance(value)
	if err != nil {
		return fail(err.Error())
	}
	a.propSignal(rec, "sliderAppearance").Set(v)
	return nil
}

func (a *Adapter) bindSliderPaint(rec *NodeRecord, el ui.Element, lo, hi func() float64, opts ui.SliderOptions, custom bool) {
	ctx := ui.Current()
	vertical := opts.Orientation == ui.Vertical
	var appearance *ui.Signal[any]
	var lift, position *ui.Animated
	if custom {
		appearance = a.propSignal(rec, "sliderAppearance")
		el.Style(s.Dynamic(func() s.Attr {
			v, ok := appearance.Get().(sliderAppearance)
			if !ok {
				return s.Of()
			}
			inset := v.thumbSize / 2
			if vertical {
				return s.Of(s.PaddingTop(inset), s.PaddingBottom(inset))
			}
			return s.Of(s.PaddingLeft(inset), s.PaddingRight(inset))
		}))
		lift = ui.NewAnimated(0, ui.Snappy)
		position = newDrawAnimated(sliderFraction(rec.num().Peek(), lo(), hi()), ui.Snappy)
		hover, press := ui.NewSignal(false), ui.NewSignal(false)
		el.OnHover(hover.Set).OnPointer(func(e ui.PointerEvent) {
			if e.Kind == ui.PointerCancel || (e.Kind == ui.PointerRelease && e.Button == 0) {
				press.Set(false)
			} else if e.Kind == ui.PointerPress && e.Button == 0 {
				press.Set(true)
			}
		})
		ui.Effect(func() {
			v, _ := appearance.Get().(sliderAppearance)
			disabled, over, down := rec.disabled().Get(), hover.Get(), press.Get()
			target := float32(0)
			if !disabled && down {
				target = v.pressedLift
			} else if !disabled && over {
				target = v.hoverLift
			}
			f := sliderFraction(rec.num().Get(), lo(), hi())
			if v.motion != nil {
				lift.Animate(target, *v.motion)
				if position != nil {
					position.Animate(f, *v.motion)
				}
			} else {
				lift.Jump(target)
				if position != nil {
					position.Jump(f)
				}
			}
		})
	}
	el.Draw(func(p *ui.Painter, r ui.Rect) {
		var look sliderAppearance
		if appearance != nil {
			look, _ = appearance.Peek().(sliderAppearance)
		}
		var elevation float32
		if lift != nil && !p.ReduceMotion() {
			elevation = min(max(lift.Peek(), 0), 256)
		}
		f := sliderFraction(rec.num().Peek(), lo(), hi())
		if position != nil {
			f = position.Peek()
		}
		paintSliderAt(p, r, look, lo(), hi(), opts.Step, f, elevation,
			vertical, !vertical && ui.Untrack(ctx.Direction) == ui.RightToLeft)
	})
	ui.Effect(func() {
		rec.num().Get()
		lo()
		hi()
		ctx.Direction()
		if custom {
			appearance.Get()
			if lift != nil {
				lift.Get()
			}
			if position != nil {
				position.Get()
			}
		}
		el.Repaint()
	})
}

func (v sliderAppearance) withThemeDefaults(th *ui.Theme) sliderAppearance {
	ctrl, hasCtrl := LookupThemeControl(th)
	if v.thumbSize == 0 {
		v.trackSize, v.thumbSize, v.thumbRadius, v.thumbBorderWidth = 6, 18, -1, -1
		if hasCtrl {
			v.thumbSize = 22
		}
	}
	if !v.trackColor.IsSet() {
		v.trackColor = th.SurfacePressed
		if hasCtrl {
			v.trackColor = ctrl.Track
		}
	}
	if !v.fillColor.IsSet() {
		v.fillColor = th.Accent
		if hasCtrl {
			v.fillColor = ctrl.Fill
		}
	}
	if !v.thumbColor.IsSet() {
		v.thumbColor = th.Accent
		if hasCtrl {
			v.thumbColor = ctrl.Thumb
		}
	}
	if !v.thumbBorderColor.IsSet() {
		v.thumbBorderColor = th.Background
	}
	if v.thumbBorderWidth < 0 {
		v.thumbBorderWidth = 0
		if !hasCtrl {
			v.thumbBorderWidth = 2
		}
	}
	return v
}

func paintSliderAt(p *ui.Painter, r ui.Rect, v sliderAppearance, lo, hi, step float64, f, lift float32, vertical, rtl bool) {
	paintSliderTrack(p, r, v, lo, hi, step, [2]float32{0, f}, []float32{f}, []float32{lift}, vertical, rtl)
}

func sliderFraction(n, lo, hi float64) float32 {
	if hi <= lo || math.IsNaN(n) {
		return 0
	}
	return float32((min(max(n, lo), hi) - lo) / (hi - lo))
}

func paintSliderTrack(p *ui.Painter, r ui.Rect, v sliderAppearance, lo, hi, step float64, fill [2]float32, thumbs, lifts []float32, vertical, rtl bool) {
	v = v.withThemeDefaults(p.Theme())
	half, trackHalf := v.thumbSize/2, v.trackSize/2
	start, length := r.X+half, max(r.W-v.thumbSize, 0)
	cross := r.Y + r.H/2
	if vertical {
		start, length = r.Y+half, max(r.H-v.thumbSize, 0)
		cross = r.X + r.W/2
	}
	reverse := vertical || rtl
	pos := func(frac float32) float32 {
		if reverse {
			frac = 1 - frac
		}
		return start + length*frac
	}
	bar := func(axis, extent float32) ui.Rect {
		if vertical {
			return ui.Rect{X: cross - trackHalf, Y: axis, W: v.trackSize, H: extent}
		}
		return ui.Rect{X: axis, Y: cross - trackHalf, W: extent, H: v.trackSize}
	}
	p.Fill(bar(start, length), v.trackColor, trackHalf)
	if fill[1] > fill[0] {
		p.Fill(bar(min(pos(fill[0]), pos(fill[1])), length*(fill[1]-fill[0])), v.fillColor, trackHalf)
	}
	if v.tickColor.IsSet() && hi > lo && step > 0 {
		count := math.Floor((hi-lo)/step+1e-9) + 1
		if count >= 2 && count <= 21 && length >= float32(count)*10 {
			for i := 1; i < int(count)-1; i++ {
				frac := float32(float64(i) * step / (hi - lo))
				ink := v.tickColor
				if frac >= fill[0] && frac <= fill[1] && v.activeTickColor.IsSet() {
					ink = v.activeTickColor
				}
				x, y := pos(frac), cross
				if vertical {
					x, y = y, x
				}
				p.Fill(ui.Rect{X: x - 1.5, Y: y - 1.5, W: 3, H: 3}, ink, 1.5)
			}
		}
	}
	for i, f := range thumbs {
		lift := lifts[i]
		x, y := pos(f), cross-0.5*min(lift, 1)
		if vertical {
			x, y = y, x
		}
		paintSliderThumb(p, v, x, y, half+lift, lift)
	}
}

func paintSliderThumb(p *ui.Painter, v sliderAppearance, x, y, radius, lift float32) {
	thumb := ui.Rect{X: x - radius, Y: y - radius, W: 2 * radius, H: 2 * radius}
	corner := radius
	if v.thumbRadius >= 0 {
		corner = min(v.thumbRadius, radius)
	}
	for _, sh := range v.thumbShadow {
		if !sh.Inset {
			p.Shadow(thumb, corner, sh.X, sh.Y+0.6*lift, sh.Blur+1.5*lift, sh.Spread, sh.Color)
		}
	}
	p.Fill(thumb, v.thumbColor, corner)
	for _, sh := range v.thumbShadow {
		if sh.Inset {
			p.InsetShadow(thumb, corner, sh.X, sh.Y, sh.Blur, sh.Spread, sh.Color)
		}
	}
	if v.thumbBorderWidth > 0 {
		p.Border(thumb, v.thumbBorderColor, v.thumbBorderWidth, corner)
	}
}
