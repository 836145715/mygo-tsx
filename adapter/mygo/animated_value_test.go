package mygo

import (
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

func TestAnimatedNumberTrackMatchesSmoothSpring(t *testing.T) {
	anim := defaultAnimatedNumberAnimation()
	tr := animatedNumberTrack{anim: anim}
	start := time.Unix(1_000_000, 0)
	tr.jump(67, start)
	if !tr.to(76, anim, start) {
		t.Fatal("track did not start moving")
	}
	for _, ms := range []int{0, 16, 50, 100, 200, 300, 600} {
		at := start.Add(time.Duration(ms) * time.Millisecond)
		tr.advance(at)
		want := 67 + 9*anim.Spring.Progress(time.Duration(ms)*time.Millisecond)
		if math.Abs(tr.value-want) > 1e-6 {
			t.Fatalf("track value at %dms = %v, want %v", ms, tr.value, want)
		}
	}
	tr.advance(start.Add(time.Second))
	if tr.moving || tr.value != 76 {
		t.Fatalf("settled track moving=%v value=%v, want 76", tr.moving, tr.value)
	}

	// Retargeting mid-flight keeps the current value and settles at the new goal.
	tr2 := animatedNumberTrack{anim: anim}
	tr2.jump(0, start)
	tr2.to(100, anim, start)
	tr2.advance(start.Add(80 * time.Millisecond))
	mid := tr2.value
	if !(mid > 0 && mid < 100) {
		t.Fatalf("mid value = %v", mid)
	}
	if !tr2.to(40, anim, start.Add(80*time.Millisecond)) || tr2.value != mid {
		t.Fatalf("retarget discontinuity: value=%v want %v moving=%v", tr2.value, mid, tr2.moving)
	}
	tr2.advance(start.Add(time.Second))
	if tr2.moving || tr2.value != 40 {
		t.Fatalf("retarget settle moving=%v value=%v", tr2.moving, tr2.value)
	}

	// Timed curves and delays use the same animation clock.
	curve := ui.Animation{Duration: 200 * time.Millisecond, Ease: ui.Linear}
	tr3 := animatedNumberTrack{anim: curve}
	tr3.jump(10, start)
	tr3.to(20, curve, start)
	tr3.advance(start.Add(100 * time.Millisecond))
	if math.Abs(tr3.value-15) > 1e-6 {
		t.Fatalf("linear curve mid = %v, want 15", tr3.value)
	}
	tr3.advance(start.Add(200 * time.Millisecond))
	if tr3.value != 20 || tr3.moving {
		t.Fatalf("linear curve end = %v moving=%v", tr3.value, tr3.moving)
	}
}

func TestAdapterAnimatedNumberValueDeliveryReduceMotionAndDestroy(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a, createNodeOp(1, "Box", map[string]any{}))
	var values []float64
	var callbackIDs []uint32
	a.SetOnAnimatedNumberFrameSync(func(cb uint32, payload map[string]any) bool {
		v, _ := payload["value"].(float64)
		values = append(values, v)
		callbackIDs = append(callbackIDs, cb)
		return true
	})
	tt := ui.NewTester(func() { a.Render() }, 200, 120)
	defer tt.Close()
	tt.Frame()

	if err := a.CreateAnimatedNumber(0, 1, nil); err == nil {
		t.Fatal("CreateAnimatedNumber(0) accepted")
	}
	if err := a.CreateAnimatedNumber(1, 67, map[string]any{"bogus": true}); err == nil {
		t.Fatal("invalid animation accepted")
	}
	if err := a.CreateAnimatedNumber(1, 67, map[string]any{"spring": "smooth"}); err != nil {
		t.Fatalf("CreateAnimatedNumber: %v", err)
	}
	tt.Frame()
	if len(values) != 0 {
		t.Fatalf("initial at-rest value emitted: %v", values)
	}
	if err := a.SetAnimatedNumberTarget(0, 2); err == nil {
		t.Fatal("SetAnimatedNumberTarget(0) accepted")
	}
	if err := a.SetAnimatedNumberTarget(1, 76); err != nil {
		t.Fatalf("SetAnimatedNumberTarget: %v", err)
	}
	tt.Frame()
	if len(values) == 0 {
		t.Fatal("no value delivered on first animation frame")
	}
	if v := values[0]; !(v > 67 && v < 76) {
		t.Fatalf("first delivered value = %v, want between 67 and 76", v)
	}
	if !tt.Animating() {
		t.Fatal("animated value did not keep the frame loop running")
	}
	tt.Advance(900 * time.Millisecond)
	if tt.Animating() {
		t.Fatal("animated value did not settle")
	}
	if last := values[len(values)-1]; last != 76 {
		t.Fatalf("final delivered value = %v, want 76", last)
	}
	for i := 1; i < len(values); i++ {
		if values[i] < values[i-1] {
			t.Fatalf("values not monotonic: %v", values)
		}
	}
	for _, id := range callbackIDs {
		if id != 1 {
			t.Fatalf("callback id = %d, want 1", id)
		}
	}

	// Reduced motion snaps and emits the target on the next frame.
	tt.SetReduceMotion(true)
	if err := a.SetAnimatedNumberTarget(1, 67); err != nil {
		t.Fatalf("SetAnimatedNumberTarget reduce motion: %v", err)
	}
	tt.Frame()
	if last := values[len(values)-1]; last != 67 {
		t.Fatalf("reduce motion value = %v, want 67", last)
	}
	if tt.Animating() {
		t.Fatal("reduce motion left animated value running")
	}

	// Destroy stops an in-flight animation and ignores later target updates.
	tt.SetReduceMotion(false)
	if err := a.SetAnimatedNumberTarget(1, 76); err != nil {
		t.Fatalf("SetAnimatedNumberTarget before destroy: %v", err)
	}
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("animated value did not restart after reduce motion")
	}
	countBefore := len(values)
	a.DestroyAnimatedNumber(1)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("destroyed animated value kept animating")
	}
	if len(values) != countBefore {
		t.Fatalf("destroyed binding emitted %d extra values", len(values)-countBefore)
	}
	if err := a.SetAnimatedNumberTarget(1, 50); err != nil {
		t.Fatalf("SetAnimatedNumberTarget after destroy: %v", err)
	}
	tt.Advance(100 * time.Millisecond)
	if len(values) != countBefore {
		t.Fatal("destroyed binding emitted after target update")
	}
}
