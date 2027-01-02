package mygo

import (
	"fmt"
	"math"
	"sort"
	"time"

	"github.com/egoist/mygo/ui"
)

// Native-clocked animated numeric values exposed back to JS as reactive
// signals. The animation runs on MyGo's frame clock (ui.OnFrame, before layout
// and paint); each changed value is delivered frame-synchronously to the JS
// callback that updates the signal, and ops computed from the new signal are
// applied inline in the same frame's reactive batch. JS never schedules
// frames or runs a per-frame loop.

func defaultAnimatedNumberAnimation() ui.Animation {
	return ui.Animation{Spring: ui.SpringOptions{Duration: 400 * time.Millisecond}}
}

func normalizeAnimatedNumberAnimation(anim ui.Animation) ui.Animation {
	if anim.Duration == 0 && anim.Spring == (ui.SpringOptions{}) {
		anim.Spring = ui.SpringOptions{Duration: 400 * time.Millisecond}
	}
	return anim
}

func parseAnimatedNumberAnimation(raw map[string]any) (ui.Animation, error) {
	if raw == nil {
		return defaultAnimatedNumberAnimation(), nil
	}
	tr, err := compileTransition(raw, false, nil)
	if err != nil {
		return ui.Animation{}, fmt.Errorf("animatedNumber.animation: %w", err)
	}
	return normalizeAnimatedNumberAnimation(tr.Animation), nil
}

func finiteOrZero(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return v
}

// springPhysics mirrors MyGo's SpringOptions physics so the value follows the
// same curve as ui.Animated / ui.AnimateTo.
func springPhysics(o ui.SpringOptions) (m, k, c, eps float64) {
	m, eps = o.Mass, o.Precision
	if m == 0 {
		m = 1
	}
	if eps == 0 {
		eps = 0.001
	}
	if o.Stiffness != 0 || o.Damping != 0 {
		k, c = o.Stiffness, o.Damping
		if k == 0 {
			k = 170
		}
		if c == 0 {
			c = 26
		}
	} else {
		d := o.Duration
		if d == 0 {
			d = 500 * time.Millisecond
		}
		w := 2 * math.Pi / d.Seconds()
		ratio := 1 - o.Bounce
		if o.Bounce < 0 {
			ratio = 1 / (1 + o.Bounce)
		}
		k, c = w*w*m, 2*ratio*w*m
	}
	return m, k, c, eps
}

// solveSpringValue is the analytical damped-spring solution from MyGo's
// motion track, so frame times however far apart follow the same path.
func solveSpringValue(x, v, m, k, c, dt float64) (float64, float64) {
	if x == 0 && v == 0 {
		return 0, 0
	}
	w := math.Sqrt(k / m)
	a := (c / m) / 2
	switch d := a*a - w*w; {
	case math.Abs(d) < 1e-8*w*w:
		b := v + a*x
		decay := math.Exp(-a * dt)
		return (x + b*dt) * decay, (v - a*b*dt) * decay
	case d < 0:
		f := math.Sqrt(-d)
		sn, cs := math.Sincos(f * dt)
		b := (v + a*x) / f
		decay := math.Exp(-a * dt)
		y := x*cs + b*sn
		return y * decay, (f*(-x*sn+b*cs) - a*y) * decay
	default:
		f := math.Sqrt(d)
		r1 := -w * w / (a + f)
		r2 := -a - f
		c1 := (v - r2*x) / (r1 - r2)
		c2 := x - c1
		u, z := c1*math.Exp(r1*dt), c2*math.Exp(r2*dt)
		return u + z, r1*u + r2*z
	}
}

// animatedNumberTrack is the scalar animation state for one JS binding.
type animatedNumberTrack struct {
	value, from, target, velocity float64
	at                            time.Time
	moving                        bool
	curve                         bool
	start                         time.Time
	duration                      time.Duration
	ease                          ui.Easing
	m, k, c, eps                  float64
	pending                       bool
	pendingTo                     float64
	pendingAt                     time.Time
	pendingAnim                   ui.Animation
	anim                          ui.Animation
}

func (t *animatedNumberTrack) jump(v float64, now time.Time) {
	t.value, t.from, t.target, t.velocity = v, v, v, 0
	t.moving, t.pending = false, false
	t.at = now
}

func (t *animatedNumberTrack) goal() float64 {
	if t.pending {
		return t.pendingTo
	}
	return t.target
}

func (t *animatedNumberTrack) advance(now time.Time) {
	if t.pending && !now.Before(t.pendingAt) {
		t.step(t.pendingAt)
		t.pending = false
		t.retarget(t.pendingTo, t.pendingAnim)
	}
	t.step(now)
}

func (t *animatedNumberTrack) step(now time.Time) {
	dt := now.Sub(t.at).Seconds()
	if t.at.IsZero() || dt <= 0 {
		t.at = now
		return
	}
	t.at = now
	if !t.moving {
		return
	}
	if t.curve {
		d := t.duration.Seconds()
		p := now.Sub(t.start).Seconds() / d
		if p >= 1 {
			t.value, t.velocity, t.moving = t.target, 0, false
			return
		}
		if p < 0 {
			p = 0
		}
		ease := t.ease
		if ease == nil {
			ease = ui.EaseOut
		}
		e := float64(ease(float32(p)))
		const h = 1e-3
		lo, hi := max(p-h, 0), min(p+h, 1)
		slope := float64(ease(float32(hi))-ease(float32(lo))) / (hi - lo) / d
		span := t.target - t.from
		t.value = t.from + span*e
		t.velocity = span * slope
		return
	}
	x, v := solveSpringValue(t.value-t.target, t.velocity, t.m, t.k, t.c, dt)
	t.value, t.velocity = t.target+x, v
	limit := t.eps * math.Sqrt(t.k/t.m)
	if math.Abs(x) <= t.eps && math.Abs(v) <= limit {
		t.value, t.velocity, t.moving = t.target, 0, false
	}
}

func (t *animatedNumberTrack) retarget(to float64, a ui.Animation) {
	t.target = to
	if t.value == to {
		t.velocity, t.moving = 0, false
		return
	}
	t.moving = true
	if a.Duration > 0 {
		t.curve = true
		t.from = t.value
		t.start = t.at
		t.duration = a.Duration
		t.ease = a.Ease
		if t.ease == nil {
			t.ease = ui.EaseOut
		}
		return
	}
	t.curve = false
	t.m, t.k, t.c, t.eps = springPhysics(a.Spring)
}

func (t *animatedNumberTrack) to(target float64, a ui.Animation, now time.Time) bool {
	t.advance(now)
	if target == t.goal() {
		return t.moving || t.pending
	}
	if a.Delay > 0 {
		t.pending = true
		t.pendingTo = target
		t.pendingAt = now.Add(a.Delay)
		t.pendingAnim = a
		t.pendingAnim.Delay = 0
		return true
	}
	t.pending = false
	t.retarget(target, a)
	return t.moving
}

func (t *animatedNumberTrack) settle(to float64, now time.Time) {
	t.pending = false
	t.moving = false
	t.target, t.value, t.from = to, to, to
	t.velocity = 0
	t.at = now
}

type animatedNumberBinding struct {
	callbackID uint32
	track      animatedNumberTrack
	lastSent   float64
}

func (b *animatedNumberBinding) setTarget(target float64, now time.Time, reduceMotion bool) {
	if target == b.track.goal() {
		return
	}
	if reduceMotion && !b.track.anim.NonMotion {
		b.track.settle(target, now)
		return
	}
	b.track.to(target, b.track.anim, now)
}

func (b *animatedNumberBinding) tick(now time.Time, reduceMotion bool) {
	b.track.advance(now)
	if reduceMotion && !b.track.anim.NonMotion && (b.track.moving || b.track.pending) {
		b.track.settle(b.track.goal(), now)
	}
}

func (b *animatedNumberBinding) active() bool {
	return b.track.moving || b.track.pending || b.track.value != b.lastSent
}

func animatedContextNow() time.Time {
	if c := ui.Current(); c != nil {
		return c.Now()
	}
	return time.Time{}
}

func animatedContextReduceMotion() bool {
	if c := ui.Current(); c != nil {
		return c.Preferences().ReduceMotion
	}
	return false
}

func (a *Adapter) beginFrameInlinePost() {
	a.framePostMu.Lock()
	a.framePostInline = true
	a.framePostQueue = nil
	a.framePostMu.Unlock()
}

func (a *Adapter) endFrameInlinePost() {
	a.framePostMu.Lock()
	a.framePostInline = false
	q := a.framePostQueue
	a.framePostQueue = nil
	a.framePostMu.Unlock()
	for _, fn := range q {
		fn()
	}
}

func (a *Adapter) ensureAnimatedValuesLoop() {
	if a.animatedValuesLoop == nil {
		a.animatedValuesLoop = ui.OnFrame(func(f ui.Frame) bool {
			return a.tickAnimatedValues(f.Now)
		})
		return
	}
	if !a.animatedValuesLoop.Running() {
		a.animatedValuesLoop.Start()
	}
}

func (a *Adapter) stopAnimatedValuesLoopIfIdle() {
	if a.animatedValuesLoop == nil || !a.animatedValuesLoop.Running() {
		return
	}
	for _, b := range a.animatedValues {
		if b.active() {
			return
		}
	}
	a.animatedValuesLoop.Stop()
}

func (a *Adapter) tickAnimatedValues(now time.Time) bool {
	if len(a.animatedValues) == 0 {
		return false
	}
	reduce := false
	if a.ctx != nil {
		reduce = a.ctx.Preferences().ReduceMotion
	}
	ids := make([]uint32, 0, len(a.animatedValues))
	for id := range a.animatedValues {
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })
	a.beginFrameInlinePost()
	for _, id := range ids {
		b := a.animatedValues[id]
		if b == nil {
			continue
		}
		b.tick(now, reduce)
		if b.track.value == b.lastSent {
			continue
		}
		b.lastSent = b.track.value
		if a.onAnimatedNumberFrameSync != nil {
			a.onAnimatedNumberFrameSync(b.callbackID, map[string]any{
				"type":   "animatednumber",
				"target": b.callbackID,
				"value":  b.track.value,
			})
		}
	}
	a.endFrameInlinePost()
	for _, b := range a.animatedValues {
		if b.active() {
			return true
		}
	}
	return false
}

func (a *Adapter) createAnimatedValueOnUI(cbID uint32, initial float64, anim ui.Animation, now time.Time) {
	b := &animatedNumberBinding{callbackID: cbID}
	b.track.anim = anim
	b.track.jump(initial, now)
	b.lastSent = initial
	a.animatedValues[cbID] = b
}

func (a *Adapter) setAnimatedValueTargetOnUI(cbID uint32, target float64, now time.Time, reduce bool) {
	b := a.animatedValues[cbID]
	if b == nil {
		return
	}
	b.setTarget(target, now, reduce)
	if b.active() {
		a.ensureAnimatedValuesLoop()
	}
}

// CreateAnimatedNumber implements reconciler.AnimatedNumberHost. Validation
// runs synchronously on the JS goroutine; state mutation is posted to the UI
// thread in bridge call order.
func (a *Adapter) CreateAnimatedNumber(callbackID uint32, initial float64, animation map[string]any) error {
	if callbackID == 0 {
		return fmt.Errorf("createAnimatedNumber: invalid callback id")
	}
	anim, err := parseAnimatedNumberAnimation(animation)
	if err != nil {
		return err
	}
	initial = finiteOrZero(initial)
	a.Post(func() {
		a.createAnimatedValueOnUI(callbackID, initial, anim, animatedContextNow())
	})
	return nil
}

// SetAnimatedNumberTarget implements reconciler.AnimatedNumberHost.
func (a *Adapter) SetAnimatedNumberTarget(callbackID uint32, target float64) error {
	if callbackID == 0 {
		return fmt.Errorf("setAnimatedNumberTarget: invalid callback id")
	}
	target = finiteOrZero(target)
	a.Post(func() {
		a.setAnimatedValueTargetOnUI(callbackID, target, animatedContextNow(), animatedContextReduceMotion())
	})
	return nil
}

// DestroyAnimatedNumber implements reconciler.AnimatedNumberHost.
func (a *Adapter) DestroyAnimatedNumber(callbackID uint32) {
	if callbackID == 0 {
		return
	}
	a.Post(func() {
		delete(a.animatedValues, callbackID)
		a.stopAnimatedValuesLoopIfIdle()
	})
}
