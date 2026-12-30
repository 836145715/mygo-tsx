package main

import (
	"testing"
	"time"
)

// TestGalleryFocusLossKeepsContentCrisp guards against the inactive-window
// regression where the root ThemeProvider was a scoped ui.Themed subtree while
// the window kept MyGo's default theme. Losing focus then re-set the window
// theme and crossfaded the whole page from the default palette back to the app
// palette. With a window-level root theme only accent-colored elements fade to
// InactiveAccent; background, surfaces and text stay put.
func TestGalleryFocusLossKeepsContentCrisp(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 900)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("mygoui-tsx Gallery") && tt.HasExactText("Save draft")
	}, "gallery mount")
	tt.Advance(600 * time.Millisecond)
	tt.Frame()

	card, ok := tt.Find("preview-card")
	if !ok {
		t.Fatalf("preview-card missing; texts=%q", tt.Texts())
	}
	btn, ok := tt.Find("Save draft")
	if !ok {
		t.Fatalf("Save draft button missing; texts=%q", tt.Texts())
	}
	bgPt := [2]int{4, 120}
	cardPt := [2]int{int(card.X + card.W - 14), int(card.Y + 14)}
	titlePt := [2]int{int(btn.X + 8), int(btn.Center().Y)}
	bg0 := galleryPixel(tt, bgPt[0], bgPt[1])
	card0 := galleryPixel(tt, cardPt[0], cardPt[1])
	btn0 := galleryPixel(tt, titlePt[0], titlePt[1])
	if btn0 == bg0 {
		t.Fatalf("accent button pixel %v matches page background %v; sample moved", btn0, bg0)
	}

	tt.SetWindowActive(false)
	tt.Frame()
	// The first inactive frame must not flash a different palette.
	if got := galleryPixel(tt, cardPt[0], cardPt[1]); got != card0 {
		t.Fatalf("inactive immediate preview surface = %v, want %v (whole-page palette crossfade)", got, card0)
	}
	if got := galleryPixel(tt, bgPt[0], bgPt[1]); got != bg0 {
		t.Fatalf("inactive immediate page background = %v, want %v", got, bg0)
	}
	if got := galleryPixel(tt, titlePt[0], titlePt[1]); !colorNear(got, btn0, 24) {
		t.Fatalf("inactive immediate accent button = %v, want near active %v", got, btn0)
	}

	tt.Advance(700 * time.Millisecond)
	tt.Frame()
	if got := galleryPixel(tt, cardPt[0], cardPt[1]); got != card0 {
		t.Fatalf("inactive settled preview surface = %v, want %v", got, card0)
	}
	if got := galleryPixel(tt, bgPt[0], bgPt[1]); got != bg0 {
		t.Fatalf("inactive settled page background = %v, want %v", got, bg0)
	}
	btn1 := galleryPixel(tt, titlePt[0], titlePt[1])
	if !isNeutralGray(btn1) {
		t.Fatalf("inactive settled accent button = %v, want InactiveAccent gray", btn1)
	}

	tt.SetWindowActive(true)
	tt.Advance(700 * time.Millisecond)
	tt.Frame()
	if got := galleryPixel(tt, titlePt[0], titlePt[1]); !colorNear(got, btn0, 6) {
		t.Fatalf("reactivated accent button = %v, want near %v", got, btn0)
	}
}

func colorNear(a, b [4]uint8, tol int) bool {
	diff := func(x, y uint8) int {
		if x > y {
			return int(x - y)
		}
		return int(y - x)
	}
	return diff(a[0], b[0]) <= tol && diff(a[1], b[1]) <= tol && diff(a[2], b[2]) <= tol
}

func isNeutralGray(c [4]uint8) bool {
	vals := []int{int(c[0]), int(c[1]), int(c[2])}
	lo, hi := vals[0], vals[0]
	for _, v := range vals[1:] {
		if v < lo {
			lo = v
		}
		if v > hi {
			hi = v
		}
	}
	return hi-lo <= 4
}
