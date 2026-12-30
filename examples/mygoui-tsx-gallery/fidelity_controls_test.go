package main

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

// thumbSpan returns the inclusive horizontal span of white thumb pixels along
// the center of a switch track.
func thumbSpan(tt *ui.Tester, track ui.Rect) (left, right int, ok bool) {
	y := int(track.Center().Y)
	x0 := int(track.X)
	x1 := int(track.X + track.W - 1)
	for x := x0; x <= x1; x++ {
		c := galleryPixel(tt, x, y)
		if c[0] >= 253 && c[1] >= 253 && c[2] >= 253 {
			if !ok {
				left, ok = x, true
			}
			right = x
		}
	}
	return left, right, ok
}

// TestSwitchThumbAnimationAndReducedMotion verifies UIArcSwitch's reference
// spring thumb translation, track color transition, and instant reduced-motion
// state using deterministic Tester clock frames.
func TestSwitchThumbAnimationAndReducedMotion(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		tt.Close()
	}()

	openPage(t, tt, ins, "nav-switch")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch initial")
	track, ok := tt.Find("switch-track")
	if !ok {
		t.Fatalf("switch-track missing; texts=%q", tt.Texts())
	}
	tt.Advance(500 * time.Millisecond)
	tt.Frame()
	left0, right0, ok := thumbSpan(tt, track)
	if !ok {
		t.Fatalf("checked thumb white span missing in track %+v", track)
	}
	centerOn := float32(left0+right0) / 2
	if centerOn < track.X+track.W*0.65 {
		t.Fatalf("checked thumb center = %.1f, want right side of track %+v", centerOn, track)
	}
	trackOnPx := galleryPixel(tt, int(track.X+track.W-4), int(track.Center().Y))

	clickAccess(t, tt, ins, ui.RoleSwitch, "Auto-save drafts")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: off") }, "switch off click")
	// t=0: thumb still near its previous right position, not snapped left.
	l0, r0, ok := thumbSpan(tt, track)
	if !ok {
		t.Fatalf("thumb missing immediately after toggle")
	}
	center0 := float32(l0+r0) / 2
	if center0 < track.X+track.W*0.55 {
		t.Fatalf("thumb snapped instantly off (center=%.1f) without animation", center0)
	}
	// Move the pointer off the row so the settled target is Control.Track.
	tt.MoveTo(ui.Point{X: 4, Y: 4})
	tt.Frame()

	// 60ms (~20% of 300ms thumb spring): thumb partway across, track color between.
	tt.Advance(60 * time.Millisecond)
	tt.Frame()
	l1, r1, ok := thumbSpan(tt, track)
	if !ok {
		t.Fatalf("thumb missing at 60ms")
	}
	centerMid := float32(l1+r1) / 2
	if !(centerMid < centerOn-2 && centerMid > track.X+track.W*0.35) {
		t.Fatalf("thumb at 60ms center = %.1f, want between off and on (on=%.1f, track=%+v)", centerMid, centerOn, track)
	}
	midPx := galleryPixel(tt, int(track.X+track.W-4), int(track.Center().Y))
	if midPx == trackOnPx {
		t.Fatalf("track color unchanged at 60ms: %v", midPx)
	}
	if isNeutralGray(midPx) && (midPx[0] == 0xe4 || midPx[0] == 0xe3 || midPx[0] == 0xe2) {
		t.Fatalf("track color already snapped to off target at 60ms: %v", midPx)
	}

	// 600ms: settled at left, neutral track.
	tt.Advance(540 * time.Millisecond)
	tt.Frame()
	l2, r2, ok := thumbSpan(tt, track)
	if !ok {
		t.Fatalf("thumb missing after settle")
	}
	centerOff := float32(l2+r2) / 2
	if centerOff > track.X+track.W*0.35 {
		t.Fatalf("thumb settled center = %.1f, want left side of track %+v", centerOff, track)
	}
	settledPx := galleryPixel(tt, int(track.X+track.W-4), int(track.Center().Y))
	if settledPx == trackOnPx || !isNeutralGray(settledPx) {
		t.Fatalf("settled track pixel = %v, want neutral Control.Track (on=%v)", settledPx, trackOnPx)
	}
	// Hovering the option row switches the track to Control.TrackHover.
	if row, ok := tt.Find("Auto-save drafts"); ok {
		tt.MoveTo(row.Center())
		tt.Frame()
		tt.Advance(400 * time.Millisecond)
		tt.Frame()
		hoverPx := galleryPixel(tt, int(track.X+track.W-4), int(track.Center().Y))
		if hoverPx == settledPx || !isNeutralGray(hoverPx) {
			t.Fatalf("hover track pixel = %v, want Control.TrackHover different from %v", hoverPx, settledPx)
		}
		if hoverPx[0] >= settledPx[0] {
			t.Fatalf("hover track pixel = %v, want darker than resting %v", hoverPx, settledPx)
		}
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		tt.Frame()
		tt.Advance(400 * time.Millisecond)
		tt.Frame()
	}

	// Reduced motion: toggling snaps thumb and colors on the very first frame.
	if err := tt.Click("Toggle motion"); err != nil {
		t.Fatalf("click Toggle motion: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: light / accent: Neutral / reduce-motion: on") }, "reduce motion on")
	tt.Advance(500 * time.Millisecond)
	tt.Frame()
	clickAccess(t, tt, ins, ui.RoleSwitch, "Auto-save drafts")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch on reduced")
	// No Advance: reduced motion must already show the end state.
	l3, r3, ok := thumbSpan(tt, track)
	if !ok {
		t.Fatalf("thumb missing in reduced motion")
	}
	centerReduced := float32(l3+r3) / 2
	if centerReduced < track.X+track.W*0.65 {
		t.Fatalf("reduced motion thumb center = %.1f, want right side instantly", centerReduced)
	}
	reducedPx := galleryPixel(tt, int(track.X+4), int(track.Center().Y))
	// On accent for Neutral Control.On is #1d1d1d.
	if reducedPx[0] != 0x1d || reducedPx[1] != 0x1d || reducedPx[2] != 0x1d {
		t.Fatalf("reduced motion track pixel = %v, want instant #1d1d1d", reducedPx)
	}
}
