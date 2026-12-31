package mygo

import (
	"fmt"
	"math"
	"strconv"
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

type sliderInterval [2]float64

func decodeSliderInterval(raw any) (sliderInterval, error) {
	var v sliderInterval
	arr, ok := raw.([]any)
	if !ok || len(arr) != 2 {
		return v, fmt.Errorf("RangeSlider value expects [low, high]")
	}
	for i, raw := range arr {
		f, ok := propFloatAny(raw)
		if !ok || math.IsNaN(f) || math.IsInf(f, 0) {
			return v, fmt.Errorf("RangeSlider value endpoints must be finite numbers")
		}
		v[i] = f
	}
	if v[0] > v[1] {
		return v, fmt.Errorf("RangeSlider value requires low <= high")
	}
	return v, nil
}

type sliderLimits struct{ lo, hi, step float64 }

func (l sliderLimits) keyStep() float64 {
	if l.step > 0 {
		return l.step
	}
	return (l.hi - l.lo) / 100
}

func (l sliderLimits) snap(v float64) float64 {
	v = min(max(l.lo, v), l.hi)
	if l.step <= 0 {
		return v
	}
	n := (v - l.lo) / l.step
	if math.IsInf(n, 0) {
		return v
	}
	v = l.lo + math.Round(n)*l.step
	if v > l.hi+l.step*1e-9 {
		v -= l.step
	}
	digits := func(n float64) int {
		_, fractional, _ := strings.Cut(strconv.FormatFloat(n, 'f', -1, 64), ".")
		return len(fractional)
	}
	if d := max(digits(l.lo), digits(l.step)); d < 15 {
		p := math.Pow10(d)
		if scaled := v * p; !math.IsInf(scaled, 0) {
			v = math.Round(scaled) / p
		}
	}
	return min(max(l.lo, v), l.hi)
}

const (
	noRangeThumb = -1
	joinedThumbs = -2
)

type intervalSlider struct {
	root          ui.Element
	thumbs        [2]ui.Element
	limits        func() sliderLimits
	look          func() sliderAppearance
	rtl           func() bool
	value         *ui.Signal[sliderInterval]
	active        *ui.Signal[int]
	hover         *ui.Signal[int]
	lift          [2]*ui.Animated
	position      [2]*ui.Animated
	dragFromTrack bool
	startX        float64
	startValue    float64
	changed       func(sliderInterval)
}

func (a *Adapter) buildRangeSliderNode(rec *NodeRecord) ui.Element {
	ctx := ui.Current()
	slider := &intervalSlider{
		root:   ui.Box().BaseStyle(s.Height(28), s.MinWidth(100), s.NoShrink(true)).Role(ui.RoleGroup),
		value:  ui.NewSignal(sliderInterval{}),
		active: ui.NewSignal(noRangeThumb),
		hover:  ui.NewSignal(noRangeThumb),
		rtl:    func() bool { return ctx.Direction() == ui.RightToLeft },
	}
	prop := func(key string, fallback float64) func() float64 {
		sig := a.propSignal(rec, key)
		return func() float64 {
			if n, ok := propFloatAny(sig.Get()); ok {
				return n
			}
			return fallback
		}
	}
	lo, hi, step := prop("min", 0), prop("max", 100), prop("step", 0)
	slider.limits = func() sliderLimits {
		l := sliderLimits{lo(), hi(), step()}
		if l.hi < l.lo || math.IsInf(l.hi-l.lo, 0) {
			l.hi = l.lo
		}
		return l
	}
	look := a.propSignal(rec, "sliderAppearance")
	slider.look = func() sliderAppearance {
		v, _ := look.Get().(sliderAppearance)
		return v.withThemeDefaults(ctx.Theme())
	}
	model := a.propSignal(rec, "value")
	ui.Effect(func() {
		l := slider.limits()
		v, ok := model.Get().(sliderInterval)
		if !ok {
			v = sliderInterval{l.lo, l.hi}
		}
		slider.value.Set(sliderInterval{min(max(v[0], l.lo), l.hi), min(max(v[1], l.lo), l.hi)})
	})
	slider.changed = func(v sliderInterval) {
		if rec.Gen != a.gen.Load() || rec.disposed {
			return
		}
		// Keep the signal in sync with native edits so a controlled writeback
		// of the previous interval can restore it even when the app rejects it.
		model.Set(v)
		rec.nativeSeq++
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": rec.nativeSeq,
		})
	}
	slider.root = a.common(rec, slider.root).OnPointer(slider.pointer).OnHover(func(in bool) {
		if !in {
			slider.hover.Set(noRangeThumb)
		}
	})
	slider.root.Children(func() {
		rail := ui.Box().BaseStyle(s.Position(s.Absolute), s.Top(0), s.Bottom(0), s.InsetStart(0)).
			Style(s.Dynamic(func() s.Attr { return s.InsetEnd(slider.look().thumbSize) }))
		rail.Children(func() {
			for i, suffix := range [2]string{"minimum", "maximum"} {
				slider.bindThumb(i, func() string {
					if label := rec.label().Get(); label != "" {
						return label + " " + suffix
					}
					return suffix
				})
			}
		})
	})
	slider.bindPaint()
	return slider.root
}

func (r *intervalSlider) bindThumb(i int, label func() string) {
	thumb := ui.Box().BaseStyle(s.Position(s.Absolute), s.Top(0), s.Bottom(0)).
		Focusable().Role(ui.RoleSlider).Orientation(ui.Horizontal).Label(label)
	r.thumbs[i] = thumb
	initial := r.limits()
	r.position[i] = newDrawAnimated(sliderFraction(r.value.Peek()[i], initial.lo, initial.hi), ui.Snappy)
	thumb.Style(s.Dynamic(func() s.Attr {
		f := sliderFraction(r.value.Get()[i], r.limits().lo, r.limits().hi)
		if pos := r.position[i]; pos != nil {
			f = pos.Get()
		}
		return s.Of(s.Width(r.look().thumbSize), s.InsetStart(s.Percent(f*100)))
	}))
	thumb.OnPointer(r.pointer).OnKey(func(e ui.KeyEvent) bool { return r.key(i, e) })
	ui.Effect(func() {
		l, v := r.limits(), r.value.Get()
		lo, hi := r.bounds(i, l, v)
		thumb.Range(lo, hi, v[i]).Step(l.keyStep())
	})
	r.lift[i] = ui.NewAnimated(0, ui.Snappy)
	ui.Effect(func() {
		look := r.look()
		l, v := r.limits(), r.value.Get()
		f := sliderFraction(v[i], l.lo, l.hi)
		if pos := r.position[i]; pos != nil {
			if look.motion != nil {
				pos.Animate(f, *look.motion)
			} else {
				pos.Jump(f)
			}
		}
		active, hover := r.active.Get(), r.hover.Get()
		target := float32(0)
		if active == i || (active == joinedThumbs && i == 1) {
			target = look.pressedLift
		} else if active == noRangeThumb && hover == i {
			target = look.hoverLift
		}
		if look.motion != nil {
			r.lift[i].Animate(target, *look.motion)
		} else {
			r.lift[i].Jump(target)
		}
	})
}

func (r *intervalSlider) bounds(i int, l sliderLimits, v sliderInterval) (float64, float64) {
	if i == 0 {
		return l.lo, v[1]
	}
	return v[0], l.hi
}

func (r *intervalSlider) set(i int, n float64) {
	v, l := r.value.Peek(), r.limits()
	lo, hi := r.bounds(i, l, v)
	n = min(max(lo, l.snap(n)), hi)
	if v[i] == n || math.IsNaN(n) {
		return
	}
	v[i] = n
	r.value.Set(v)
	r.changed(v)
}

func (r *intervalSlider) key(i int, e ui.KeyEvent) bool {
	if e.Mods != 0 {
		return false
	}
	l, v := r.limits(), r.value.Peek()
	n, step := v[i], l.keyStep()
	key := e.Key
	if r.rtl() {
		switch key {
		case ui.KeyLeft:
			key = ui.KeyRight
		case ui.KeyRight:
			key = ui.KeyLeft
		}
	}
	switch key {
	case ui.KeyLeft, ui.KeyDown:
		n -= step
	case ui.KeyRight, ui.KeyUp:
		n += step
	case ui.KeyHome:
		n, _ = r.bounds(i, l, v)
	case ui.KeyEnd:
		_, n = r.bounds(i, l, v)
	case ui.KeyPageDown:
		n -= 10 * step
	case ui.KeyPageUp:
		n += 10 * step
	default:
		return false
	}
	r.set(i, n)
	return true
}

func (r *intervalSlider) pointer(e ui.PointerEvent) {
	switch e.Kind {
	case ui.PointerRelease, ui.PointerCancel:
		r.active.Set(noRangeThumb)
		return
	case ui.PointerPress, ui.PointerMove:
		if e.Button != 0 {
			return
		}
	default:
		return
	}
	x, _, ok := r.root.WindowToLocal(e.Window.X, e.Window.Y)
	if !ok {
		return
	}
	w := r.root.LayoutBounds().W
	if r.rtl() {
		x = w - x
	}
	size := r.look().thumbSize
	length := float64(max(w-size, 1))
	p := float64(x - size/2)
	l, v := r.limits(), r.value.Peek()
	at := l.lo + min(max(p/length, 0), 1)*(l.hi-l.lo)
	d0 := math.Abs(p - float64(sliderFraction(v[0], l.lo, l.hi))*length)
	d1 := math.Abs(p - float64(sliderFraction(v[1], l.lo, l.hi))*length)
	if e.Kind == ui.PointerMove && r.active.Peek() == noRangeThumb {
		i := 0
		if d1 < d0 {
			i = 1
		}
		r.hover.Set(i)
		return
	}
	if e.Kind == ui.PointerPress {
		i := 0
		if d1 <= d0 {
			i = 1
		}
		r.startX, r.startValue = p, v[i]
		r.dragFromTrack = min(d0, d1) > float64(size)/2
		if r.dragFromTrack {
			r.set(i, at)
		} else if v[0] == v[1] {
			r.active.Set(joinedThumbs)
			r.focusThumb(1)
			return
		}
		r.hover.Set(i)
		r.active.Set(i)
		r.focusThumb(i)
		return
	}
	i := r.active.Peek()
	if i == noRangeThumb {
		return
	}
	delta := p - r.startX
	if i == joinedThumbs {
		if delta == 0 {
			return
		}
		i = 0
		if delta > 0 {
			i = 1
		}
		r.active.Set(i)
		r.focusThumb(i)
	}
	if !r.dragFromTrack {
		at = r.startValue + delta/length*(l.hi-l.lo)
	}
	r.set(i, at)
}

func (r *intervalSlider) focusThumb(i int) {
	r.thumbs[i].Focus(ui.FocusOptions{PreventScroll: true})
}

func (r *intervalSlider) bindPaint() {
	r.root.Draw(func(p *ui.Painter, box ui.Rect) {
		l := r.limits()
		v := r.value.Peek()
		f := [2]float32{sliderFraction(v[0], l.lo, l.hi), sliderFraction(v[1], l.lo, l.hi)}
		for i, pos := range r.position {
			if pos != nil {
				f[i] = pos.Peek()
			}
		}
		var lifts [2]float32
		if !p.ReduceMotion() {
			for i, a := range r.lift {
				lifts[i] = min(max(a.Peek(), 0), 256)
			}
		}
		paintSliderTrack(p, box, r.look(), l.lo, l.hi, l.step, f, []float32{f[0], f[1]}, lifts[:], false, r.rtl())
	})
	ui.Effect(func() {
		r.value.Get()
		r.limits()
		r.look()
		r.rtl()
		for _, a := range r.lift {
			if a != nil {
				a.Get()
			}
		}
		for _, pos := range r.position {
			if pos != nil {
				pos.Get()
			}
		}
		r.root.Repaint()
	})
}
