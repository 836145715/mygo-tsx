package main

import (
	"bytes"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

func nonBackgroundPixelsInColumn(t *testing.T, tt *ui.Tester, r ui.Rect, width int, maxLum int) int {
	t.Helper()
	img := tt.Image()
	b := img.Bounds()
	count := 0
	for x := int(r.X + r.W - float32(width)); x < int(r.X+r.W); x++ {
		for y := int(r.Y) + 2; y < int(r.Y+r.H)-2; y++ {
			if x < 0 || y < 0 || x >= b.Dx() || y >= b.Dy() {
				continue
			}
			c := img.RGBAAt(x, y)
			if int(c.R)+int(c.G)+int(c.B) < maxLum*3 {
				count++
			}
		}
	}
	return count
}

func TestGalleryScrollAreas(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()

	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("Style a single action and respond to activation with OnClick.")
	}, "scroll test gallery mount")

	mainRect, ok := tt.Find("gallery-main")
	if !ok {
		t.Fatalf("gallery-main missing")
	}
	navScroll, ok := tt.Find("gallery-nav-scroll")
	if !ok {
		t.Fatalf("gallery-nav-scroll missing")
	}
	pageContent, ok := tt.Find("page-content")
	if !ok {
		t.Fatalf("page-content missing")
	}
	navButton, ok := tt.Find("nav-button")
	if !ok {
		t.Fatalf("nav-button missing")
	}

	// Both independent scroll regions use overlay scrollbars (reference
	// ScrollArea parity): hidden at rest, visible while scrolling.
	tt.MoveTo(ui.Point{X: 10, Y: 10})
	tt.Advance(2500 * time.Millisecond)
	tt.Frame()
	if n := nonBackgroundPixelsInColumn(t, tt, mainRect, 8, 230); n != 0 {
		t.Fatalf("main overlay scrollbar visible at rest: %d thumb pixels", n)
	}
	if n := nonBackgroundPixelsInColumn(t, tt, navScroll, 8, 230); n != 0 {
		t.Fatalf("sidebar overlay scrollbar visible at rest: %d thumb pixels", n)
	}

	// Wheel scrolling the main area moves page content while the sidebar stays put.
	t.Logf("main=%+v page=%+v navScroll=%+v", mainRect, pageContent, navScroll)
	tt.Scroll(ui.Point{X: mainRect.Center().X, Y: mainRect.Center().Y}, 0, 240)
	tt.Frame()
	if n := nonBackgroundPixelsInColumn(t, tt, mainRect, 8, 230); n < 8 {
		t.Fatalf("main scrollbar not visible while scrolling: %d thumb pixels", n)
	}
	pageAfter, ok := tt.Find("page-content")
	if !ok {
		t.Fatalf("page-content missing after main scroll")
	}
	if pageAfter.Y >= pageContent.Y-40 {
		t.Fatalf("main wheel did not scroll content: page-content y %v -> %v (rect=%+v)", pageContent.Y, pageAfter.Y, pageContent)
	}
	navAfter, ok := tt.Find("nav-button")
	if !ok {
		t.Fatalf("nav-button missing after main scroll")
	}
	if navAfter.Y != navButton.Y {
		t.Fatalf("main scroll moved sidebar nav item: %v -> %v", navButton.Y, navAfter.Y)
	}

	// Sidebar wheel scrolls its own navigation list independently.
	tt.Scroll(ui.Point{X: navScroll.Center().X, Y: navScroll.Center().Y}, 0, 200)
	tt.Frame()
	if n := nonBackgroundPixelsInColumn(t, tt, navScroll, 8, 230); n < 8 {
		t.Fatalf("sidebar scrollbar not visible while scrolling: %d thumb pixels", n)
	}
	navScrolled, ok := tt.Find("nav-button")
	if !ok || navScrolled.Y >= navButton.Y-20 {
		t.Fatalf("sidebar wheel did not scroll navigation: %v -> %+v ok=%v", navButton, navScrolled, ok)
	}

	// Reset main area to the top, open the Code tab and verify the long code
	// block scrolls inside its own visible-scrollbar viewport.
	tt.Scroll(ui.Point{X: mainRect.Center().X, Y: mainRect.Center().Y}, 0, -4000)
	tt.Frame()
	if err := tt.Click("Code"); err != nil {
		t.Fatalf("Click Code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("code-scroll")
		return ok && tt.HasExactText("Equivalent TSX (mygoui-tsx UIArc)")
	}, "code tab scroll area")
	codeScroll, ok := tt.Find("code-scroll")
	if !ok {
		t.Fatalf("code-scroll missing")
	}
	tt.MoveTo(ui.Point{X: 10, Y: 10})
	tt.Advance(200 * time.Millisecond)
	tt.Frame()
	if n := nonBackgroundPixelsInColumn(t, tt, codeScroll, 8, 235); n < 8 {
		t.Fatalf("code scrollbar not visible at rest: %d thumb pixels", n)
	}
	before := tt.Image()
	bufBefore := append([]byte(nil), before.Pix...)
	tt.Scroll(ui.Point{X: codeScroll.Center().X, Y: codeScroll.Center().Y}, 0, 160)
	tt.Frame()
	after := tt.Image()
	if bytes.Equal(bufBefore, after.Pix) {
		t.Fatalf("code block wheel did not scroll its viewport")
	}
	// Return to preview for later tests/state.
	if err := tt.Click("Preview"); err != nil {
		t.Fatalf("Click Preview: %v", err)
	}
}

func TestGalleryCompactDrawerScroll(t *testing.T) {
	ins, tt := loadGallery(t, 640, 480)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("Style a single action and respond to activation with OnClick.")
	}, "compact scroll gallery mount")
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("Toggle sidebar: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		_, nav := tt.Find("gallery-nav-scroll")
		return drawer && nav
	}, "compact drawer open")
	drawer, _ := tt.Find("sidebar-drawer")
	navScroll, _ := tt.Find("gallery-nav-scroll")
	if navScroll.H < 100 || navScroll.Y < drawer.Y || navScroll.Y+navScroll.H > drawer.Y+drawer.H+1 {
		t.Fatalf("drawer nav scroll rect = %+v outside drawer %+v", navScroll, drawer)
	}
	navButton, ok := tt.Find("nav-button")
	if !ok {
		t.Fatalf("drawer nav-button missing")
	}
	tt.Scroll(ui.Point{X: navScroll.Center().X, Y: navScroll.Center().Y}, 0, 180)
	tt.Frame()
	if n := nonBackgroundPixelsInColumn(t, tt, navScroll, 8, 230); n < 8 {
		t.Fatalf("drawer scrollbar not visible while scrolling: %d thumb pixels", n)
	}
	navAfter, ok := tt.Find("nav-button")
	if !ok || navAfter.Y >= navButton.Y-20 {
		t.Fatalf("drawer wheel did not scroll navigation: %v -> %+v ok=%v", navButton, navAfter, ok)
	}
}
