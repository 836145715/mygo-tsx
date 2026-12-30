package main

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

func TestComponentLabGesturePages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("swipe-actions", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "swipe-actions")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: closed / last: (none)") && tt.HasExactText("Invoice #1042")
		}, "swipe mount")
		if _, ok := tt.AccessByRole(ui.RoleList, "Inbox actions"); !ok {
			t.Fatalf("swipe list role missing; access=%v", tt.AccessAll())
		}
		area, ok := tt.Find("Swipe actions for Invoice #1042")
		if !ok {
			t.Fatalf("swipe row content missing; texts=%q", tt.Texts())
		}
		tt.Drag(
			ui.Point{X: area.Center().X, Y: area.Center().Y},
			ui.Point{X: area.Center().X - 120, Y: area.Center().Y},
		)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: invoice / last: (none)")
		}, "swipe pointer opens invoice")
		if err := tt.Click("Delete"); err != nil {
			t.Fatalf("click swipe action: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: closed / last: delete:invoice")
		}, "swipe action closes and reports")

		if err := tt.Focus("Swipe actions for Standup notes"); err != nil {
			t.Fatalf("focus swipe row: %v", err)
		}
		tt.Key(0, ui.KeyLeft)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: notes / last: delete:invoice")
		}, "swipe keyboard left opens")
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: closed / last: delete:invoice")
		}, "swipe keyboard right closes")
		if err := tt.Click("Show actions for Standup notes"); err != nil {
			t.Fatalf("click swipe toggle: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: notes / last: delete:invoice")
		}, "swipe toggle opens")
		if err := tt.Click("Pin"); err != nil {
			t.Fatalf("click swipe pin: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("swipe: closed / last: pin:notes")
		}, "swipe toggle action closes")
		closeLabPage(t, ins, tt)
	})

	t.Run("long-press", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "long-press")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: idle / count: 0")
		}, "long-press mount")
		area, ok := tt.Find("Hold to archive")
		if !ok {
			t.Fatalf("long-press surface missing; texts=%q", tt.Texts())
		}
		center := area.Center()
		// Early release cancels without firing.
		tt.Press(center, 0)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: pressing / count: 0")
		}, "long-press pressing")
		tt.Release(center)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: idle / count: 0")
		}, "long-press early release cancels")
		// Moving away cancels without firing.
		tt.Press(center, 0)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: pressing / count: 0")
		}, "long-press pressing again")
		tt.MoveTo(ui.Point{X: 2, Y: 2})
		tt.Release(ui.Point{X: 2, Y: 2})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: idle / count: 0")
		}, "long-press move cancels")
		// Holding past the timer fires once.
		tt.Press(center, 0)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: triggered / count: 1")
		}, "long-press fires")
		tt.Release(center)
		// Keyboard fallback activates immediately.
		if err := tt.Focus("Hold to archive"); err != nil {
			t.Fatalf("focus long press: %v", err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("long-press: triggered / count: 2")
		}, "long-press keyboard fallback")
		closeLabPage(t, ins, tt)
	})

	t.Run("pull-to-refresh", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "pull-to-refresh")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 0 / refreshing: no") && tt.HasExactText("Inbox item A")
		}, "pull-to-refresh mount")
		item, ok := tt.Find("Inbox item A")
		if !ok {
			t.Fatalf("pull item missing; texts=%q", tt.Texts())
		}
		start := item.Center()
		tt.Drag(ui.Point{X: start.X, Y: start.Y}, ui.Point{X: start.X, Y: start.Y + 80})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 1 / refreshing: yes")
		}, "pull drag triggers refresh")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 1 / refreshing: no")
		}, "pull refresh completes")
		if err := tt.Focus("Refresh now"); err != nil {
			t.Fatalf("focus refresh fallback: %v", err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 2 / refreshing: yes")
		}, "refresh fallback button")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 2 / refreshing: no")
		}, "refresh fallback completes")
		closeLabPage(t, ins, tt)
	})

	t.Run("pan-zoom", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "pan-zoom")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 0,0") && tt.HasExactText("Canvas overview")
		}, "pan-zoom mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Canvas viewport"); !ok {
			t.Fatalf("pan-zoom viewport role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Zoom in"); err != nil {
			t.Fatalf("zoom in: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 125% @ 0,0")
		}, "zoom in button")
		if err := tt.Click("Zoom out"); err != nil {
			t.Fatalf("zoom out: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 0,0")
		}, "zoom out button")
		if err := tt.Focus("Canvas viewport"); err != nil {
			t.Fatalf("focus pan-zoom viewport: %v", err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 24,0")
		}, "pan-zoom right key")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 24,24")
		}, "pan-zoom down key")
		tt.Key(0, ui.Key0)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 0,0")
		}, "pan-zoom reset key")
		card, ok := tt.Find("Alpha")
		if !ok {
			t.Fatalf("pan-zoom content missing; texts=%q", tt.Texts())
		}
		start := card.Center()
		tt.Drag(ui.Point{X: start.X, Y: start.Y}, ui.Point{X: start.X + 300, Y: start.Y})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 50,0")
		}, "pan-zoom drag clamps bounds")
		if err := tt.Click("Reset view"); err != nil {
			t.Fatalf("reset view: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: 100% @ 0,0")
		}, "pan-zoom reset button")
		closeLabPage(t, ins, tt)
	})

	t.Run("drop-zone", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "drop-zone")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: brief.pdf / browse: 0 / accepted: 0 / rejected: 0") &&
				tt.HasExactText("status: idle / last-reject: (none)")
		}, "drop-zone mount")
		if err := tt.Click("Browse files"); err != nil {
			t.Fatalf("browse drop zone: %v", err)
		}
		tt.MoveTo(ui.Point{X: 2, Y: 2})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: brief.pdf / browse: 1 / accepted: 0 / rejected: 0")
		}, "drop-zone browse")
		zone, ok := tt.Find("Browse files")
		if !ok {
			t.Fatalf("drop zone missing; texts=%q", tt.Texts())
		}
		tt.MoveTo(zone.Center())
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: drag-over / files: brief.pdf / browse: 1 / accepted: 0 / rejected: 0")
		}, "drop-zone drag-over hover")
		tt.MoveTo(ui.Point{X: 2, Y: 2})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: brief.pdf / browse: 1 / accepted: 0 / rejected: 0")
		}, "drop-zone hover leave")
		if err := tt.Click("Simulate drop valid"); err != nil {
			t.Fatalf("simulate valid drop: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: brief.pdf,spec.pdf,logo.png / browse: 1 / accepted: 2 / rejected: 0") &&
				tt.HasExactText("status: accepted / last-reject: (none)")
		}, "drop-zone accept valid files")
		if err := tt.Click("Simulate drop invalid"); err != nil {
			t.Fatalf("simulate invalid drop: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: brief.pdf,spec.pdf,logo.png / browse: 1 / accepted: 2 / rejected: 1") &&
				tt.HasExactText("status: rejected / last-reject: readme.exe")
		}, "drop-zone reject invalid files")
		if err := tt.Click("Remove spec.pdf"); err != nil {
			t.Fatalf("remove dropped file: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: brief.pdf,logo.png / browse: 1 / accepted: 2 / rejected: 1")
		}, "drop-zone remove file")
		if err := tt.Click("Clear files"); err != nil {
			t.Fatalf("clear drop zone files: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("drop: idle / files: (none) / browse: 1 / accepted: 2 / rejected: 1") &&
				tt.HasExactText("status: idle / last-reject: (none)")
		}, "drop-zone clear files")
		closeLabPage(t, ins, tt)
	})

	t.Run("motion-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "motion-group")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("motion: 4 items / replay: 0") && tt.HasExactText("Approved")
		}, "motion-group mount")
		if err := tt.Click("Add item"); err != nil {
			t.Fatalf("add motion item: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("motion: 5 items / replay: 0") && tt.HasExactText("Stage 5")
		}, "motion-group add")
		if err := tt.Click("Remove last"); err != nil {
			t.Fatalf("remove motion item: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("motion: 4 items / replay: 0") && !tt.HasExactText("Stage 5")
		}, "motion-group remove")
		if err := tt.Click("Replay stagger"); err != nil {
			t.Fatalf("replay motion group: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("motion: 4 items / replay: 1")
		}, "motion-group replay")
		tt.Advance(300 * time.Millisecond)
		tt.Frame()
		if !tt.HasExactText("Draft") || !tt.HasExactText("Published") {
			t.Fatalf("motion group items missing after transition; texts=%q", tt.Texts())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("text-morph", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "text-morph")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("morph: Design in motion") && tt.HasText("Design")
		}, "headless text-morph mount")
		if err := tt.Click("Next phrase"); err != nil {
			t.Fatalf("next phrase: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("morph: Motion with intent") && tt.HasText("intent")
		}, "headless text-morph next")
		if err := tt.Click("Previous phrase"); err != nil {
			t.Fatalf("previous phrase: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("morph: Design in motion")
		}, "headless text-morph previous")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-text-morph", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/text-morph")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc morph: Design in motion / 1 of 3") && tt.HasText("Design")
		}, "uiarc text-morph mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Design in motion"); !ok {
			t.Fatalf("uiarc text-morph group label missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Next phrase"); err != nil {
			t.Fatalf("uiarc next phrase: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc morph: Motion with intent / 2 of 3")
		}, "uiarc text-morph next")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Motion with intent"); !ok {
			t.Fatalf("uiarc text-morph label did not update; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Reset phrase"); err != nil {
			t.Fatalf("uiarc reset phrase: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc morph: Design in motion / 1 of 3")
		}, "uiarc text-morph reset")
		closeLabPage(t, ins, tt)
	})
}

func TestGalleryGesturePages(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("mygoui-tsx Gallery") && tt.HasExactText("saved: no")
	}, "gesture gallery mount")

	// Headless Gestures & Drop page through the sidebar filter.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatalf("focus headless filter: %v", err)
	}
	tt.Type("Swipe Actions")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-swipe-actions")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered Swipe Actions")
	if err := tt.Click("nav-swipe-actions"); err != nil {
		t.Fatalf("click swipe actions page: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Swipe an action row or use its action button and keyboard shortcuts to reveal actions.") &&
			tt.HasExactText("swipe: closed / last: (none)") &&
			!tt.HasText("This page is a TODO placeholder")
	}, "Headless Swipe Actions page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "headless filter cleared")

	// Headless Motion group page (collapsed group auto-expands on filter).
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatalf("focus headless filter for motion: %v", err)
	}
	tt.Type("Motion Group")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-motion-group")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered Motion Group")
	if err := tt.Click("nav-motion-group"); err != nil {
		t.Fatalf("click motion group page: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Orchestrate staggered enter and exit transitions for a keyed item group.") &&
			tt.HasExactText("motion: 4 items / replay: 0") &&
			!tt.HasText("This page is a TODO placeholder")
	}, "Headless Motion Group page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear filter after motion: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "headless filter cleared after motion")

	// UIArc-only text-morph page in pages/uiarc.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("click UIArc tab: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset")
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("focus uiarc filter: %v", err)
	}
	tt.Type("text morph")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-text-morph")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered UIArc text morph")
	if err := tt.Click("nav-text-morph"); err != nil {
		t.Fatalf("click UIArc text morph: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Morph styled text through staggered word transitions with theme typography tokens.") &&
			tt.HasExactText("uiarc morph: Design in motion / 1 of 3") &&
			!tt.HasText("This page is a TODO placeholder")
	}, "UIArc Text morph page")
	if err := tt.Click("Next phrase"); err != nil {
		t.Fatalf("uiarc gallery next phrase: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("uiarc morph: Motion with intent / 2 of 3")
	}, "UIArc Text morph phrase change")
}
