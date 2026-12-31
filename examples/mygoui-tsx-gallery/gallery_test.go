package main

import (
	"bytes"
	"context"
	"errors"
	"math"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/testwait"
)

var pageSummaries = map[string]string{
	"nav-button":         "Style a single action and respond to activation with OnClick.",
	"nav-checkbox":       "Binary and tri-state selection control with optional supporting description and top-aligned optical mark.",
	"nav-checkbox-group": "Select individual folders or change every enabled folder with one checkbox.",
	"nav-switch":         "Borderless pill toggle using Control tokens with smooth spring thumb translation.",
	"nav-toggle":         "Keep an action pressed until it is activated again.",
	"nav-toggle-group":   "Flush multi-select toolbar group with joined rounded corners for adjacent active items.",
	"nav-radio-group":    "Mutually exclusive choice list supporting compact inline rows or bordered option containers.",
	"nav-slider":         "A native single-thumb slider with a custom track, thumb, label, and live value.",
	"nav-toolbar":        "Group actions and toggles into a keyboard-navigable row.",
}

func TestGalleryHeadless(t *testing.T) {
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "gallery-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 920, 700)
	defer tt.Close()

	// ------------------------------------------------------------------
	// Initial mount: Headless gallery shell, mirrored category navigation,
	// and Controls/Button as the default page.
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") &&
			tt.HasExactText("theme: light / accent: Neutral / reduce-motion: off") &&
			tt.HasExactText("saved: no") &&
			tt.HasExactText("Style a single action and respond to activation with OnClick.")
	}, "gallery initial render")

	groupCounts := map[string]string{
		"Controls":                "9",
		"Inputs & Forms":          "7",
		"Pickers":                 "4",
		"Disclosure & Navigation": "4",
		"Overlays & Menus":        "10",
		"Display":                 "5",
		"Workspace":               "10",
		"Collections":             "6",
		"Commands & Search":       "9",
		"Gestures & Drop":         "5",
		"Editing & Pickers":       "10",
		"Panels & Activity":       "5",
		"Motion":                  "2",
	}
	for name, count := range groupCounts {
		if _, ok := tt.Find("nav-group-" + name); !ok {
			t.Fatalf("nav group %q missing", name)
		}
		if _, ok := tt.Find("nav-count-" + navID(name)); !ok {
			t.Fatalf("nav count for %q missing", name)
		}
		_ = count
	}
	for _, nav := range []string{
		"nav-checkbox", "nav-checkbox-group", "nav-switch", "nav-toggle",
		"nav-toggle-group", "nav-radio-group", "nav-slider", "nav-toolbar",
		"nav-input", "nav-dialog",
	} {
		if _, ok := tt.Find(nav); !ok {
			t.Fatalf("navigation entry %q missing", nav)
		}
	}
	for _, tab := range []string{"tab-Headless", "tab-UIArc", "tab-Blocks", "tab-Screens", "tab-Icons"} {
		if _, ok := tt.Find(tab); !ok {
			t.Fatalf("section tab %q missing", tab)
		}
	}

	// Sidebar shell: collapsible groups, active highlight, and filter.
	if _, ok := tt.Find("sidebar-divider"); !ok {
		t.Fatalf("sidebar divider missing")
	}
	if _, ok := tt.Find("gallery-topbar"); !ok {
		t.Fatalf("top bar missing")
	}
	if _, ok := tt.Find("tab-UIArc"); !ok {
		t.Fatalf("UIArc section tab missing")
	}
	if _, ok := tt.Find("tab-Headless"); !ok {
		t.Fatalf("Headless section tab missing")
	}
	if _, ok := tt.Find("brand-mark"); !ok {
		t.Fatalf("brand mark missing")
	}
	if _, ok := tt.Find("nav-filter-count"); !ok {
		t.Fatalf("sidebar filter count missing")
	}
	// Controls is open by default, so its first page is visible & highlighted.
	activeItem, ok := tt.Find("nav-button")
	if !ok {
		t.Fatalf("nav-button missing")
	}
	activePx := galleryPixel(tt, int(activeItem.X+3), int(activeItem.Center().Y))
	sidebarBg := galleryPixel(tt, 2, 120)
	if activePx == sidebarBg {
		t.Fatalf("active nav item is not highlighted: item=%v sidebar=%v", activePx, sidebarBg)
	}
	// Collapse Controls -> pages hide; expand again -> pages return.
	if err := tt.Click("nav-group-Controls"); err != nil {
		t.Fatalf("click Controls group: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return !ok
	}, "Controls collapsed")
	if err := tt.Click("nav-group-Controls"); err != nil {
		t.Fatalf("click Controls group again: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "Controls expanded")
	// Collapsed by default: Motion pages stay folded until its header is toggled.
	if _, ok := tt.Find("nav-motion-group"); ok {
		t.Fatalf("Motion group should start collapsed")
	}
	saveGalleryPng(t, tt, "gallery-button-light.png")

	// Sidebar filter (real Input) narrows pages and auto-expands matching groups.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatalf("Focus filter input: %v", err)
	}
	tt.Type("Motion")
	waitGallery(t, tt, ins, func() bool {
		_, motion := tt.Find("nav-motion-group")
		_, button := tt.Find("nav-button")
		_, contextActions := tt.Find("nav-context-actions")
		return motion && !button && !contextActions
	}, "sidebar filter Motion")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("Click Clear filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, motion := tt.Find("nav-motion-group")
		_, button := tt.Find("nav-button")
		return !motion && button
	}, "sidebar filter cleared")

	// Top bar sidebar toggle hides/restores the sidebar shell.
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("click Toggle sidebar: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("sidebar-divider")
		return !ok
	}, "sidebar hidden")
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("click Toggle sidebar again: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("sidebar-divider")
		return ok
	}, "sidebar shown")

	// Save draft uses the inline SVG Save icon (white floppy glyph on accent).
	if info, ok := tt.AccessByRole(ui.RoleButton, "Save draft"); !ok {
		t.Fatalf("Save draft button role missing; access=%v", tt.AccessAll())
	} else {
		iconPixels := 0
		x0 := int(info.Bounds.X) + 12
		x1 := int(info.Bounds.X) + 40
		y0 := int(info.Bounds.Center().Y) - 6
		y1 := int(info.Bounds.Center().Y) + 6
		for x := x0; x <= x1; x++ {
			for y := y0; y <= y1; y++ {
				px := galleryPixel(tt, x, y)
				if px[0] > 180 && px[1] > 150 && px[2] > 200 {
					iconPixels++
				}
			}
		}
		if iconPixels < 4 {
			t.Fatalf("Save draft leading icon not rendered (%d light pixels in %d..%d x %d..%d)", iconPixels, x0, x1, y0, y1)
		}
	}
	if err := tt.Click("Save draft"); err != nil {
		t.Fatalf("Click Save draft: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: yes") }, "button saved")
	if info, ok := tt.AccessByRole(ui.RoleButton, "Saved"); !ok || !info.Disabled {
		t.Fatalf("Saved button should be disabled: %+v ok=%v", info, ok)
	}
	if err := tt.Focus("Undo"); err != nil {
		t.Fatalf("Focus Undo: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "button undo via Space")
	if err := tt.Focus("Save draft"); err != nil {
		t.Fatalf("Focus Save draft: %v", err)
	}
	tt.Key(0, ui.KeyEnter)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: yes") }, "button save via Enter")
	// Reset via Undo for the remaining pages.
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("Click Undo: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "button undo click")

	// Code tab shows the equivalent TSX snippet and returns to Preview.
	if err := tt.Click("Code"); err != nil {
		t.Fatalf("Click tab-Code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Equivalent TSX (mygoui-tsx UIArc)") && tt.HasText("UIArcButton")
	}, "code tab")
	saveGalleryPng(t, tt, "gallery-code-light.png")
	if err := tt.Click("Preview"); err != nil {
		t.Fatalf("Click tab-Preview: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "preview tab")

	// ------------------------------------------------------------------
	// 2. Checkbox: controlled signal, click/Space/Enter, checked style.
	openPage(t, tt, ins, "nav-checkbox")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: on") }, "checkbox initial")
	saveGalleryPng(t, tt, "gallery-checkbox-light.png")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Include attachments"); !ok || !info.Checked {
		t.Fatalf("checkbox role/checked initial: %+v ok=%v", info, ok)
	}
	boxRect, ok := tt.Find("checkbox-box")
	if !ok {
		t.Fatalf("checkbox-box not found")
	}
	tt.Advance(250 * time.Millisecond)
	boxSample := func() [4]uint8 {
		return galleryPixel(tt, int(boxRect.X+1), int(boxRect.Center().Y))
	}
	onPx := boxSample()
	if onPx[0] != 0x1d || onPx[1] != 0x1d || onPx[2] != 0x1d {
		t.Fatalf("checked checkbox pixel = %v, want Neutral Control.On #1d1d1d", onPx)
	}
	clickAccess(t, tt, ins, ui.RoleCheckBox, "Include attachments")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: off") }, "checkbox click off")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Include attachments"); !ok || info.Checked {
		t.Fatalf("checkbox should be unchecked: %+v", info)
	}
	tt.Advance(300 * time.Millisecond)
	offPx := boxSample()
	if offPx == onPx {
		t.Fatalf("checkbox background unchanged after toggle: %v", offPx)
	}
	if err := tt.Focus("Include attachments"); err != nil {
		t.Fatalf("Focus checkbox: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: on") }, "checkbox Space on")
	tt.Key(0, ui.KeyEnter)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: off") }, "checkbox Enter off")
	clickAccess(t, tt, ins, ui.RoleCheckBox, "Include attachments")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: on") }, "checkbox restored on")

	// Tri-state checkbox: mixed -> on -> off -> on, aria-checked=mixed.
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tri-state: mixed") }, "tri-state initial")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Partial selection"); !ok || !info.Mixed || info.Checked {
		t.Fatalf("tri-state should be mixed initially: %+v ok=%v", info, ok)
	}
	clickAccess(t, tt, ins, ui.RoleCheckBox, "Partial selection")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tri-state: on") }, "tri-state mixed->on")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Partial selection"); !ok || !info.Checked || info.Mixed {
		t.Fatalf("tri-state should be checked after mixed->on: %+v", info)
	}
	clickAccess(t, tt, ins, ui.RoleCheckBox, "Partial selection")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tri-state: off") }, "tri-state on->off")
	if err := tt.Focus("Partial selection"); err != nil {
		t.Fatalf("Focus tri-state: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tri-state: on") }, "tri-state Space off->on")

	// ------------------------------------------------------------------
	// 3. Checkbox Group: mixed parent, select-all/clear, Space on item.
	openPage(t, tt, ins, "nav-checkbox-group")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: Photos") }, "checkbox group initial")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files"); !ok || !info.Mixed || info.Checked {
		t.Fatalf("parent should be mixed initially: %+v ok=%v", info, ok)
	}
	clickAccess(t, tt, ins, ui.RoleCheckBox, "All files")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: Photos,Videos,Documents") }, "checkbox group select all")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files"); !ok || !info.Checked || info.Mixed {
		t.Fatalf("parent should be checked after select-all: %+v", info)
	}
	clickAccess(t, tt, ins, ui.RoleCheckBox, "All files")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: (none)") }, "checkbox group clear all")
	clickAccess(t, tt, ins, ui.RoleCheckBox, "Videos")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: Videos") }, "checkbox group item click")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files"); !ok || !info.Mixed {
		t.Fatalf("parent should be mixed with one item: %+v", info)
	}
	if err := tt.Focus("Photos"); err != nil {
		t.Fatalf("Focus Photos: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: Videos,Photos") }, "checkbox group item Space")
	if err := tt.Focus("Documents"); err != nil {
		t.Fatalf("Focus Documents: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selection: Videos,Photos,Documents") }, "checkbox group all via Space")
	if info, ok := tt.AccessByRole(ui.RoleCheckBox, "All files"); !ok || !info.Checked || info.Mixed {
		t.Fatalf("parent should become checked after all items: %+v", info)
	}

	// ------------------------------------------------------------------
	// 4. Switch: click/Space/Enter and track color change.
	openPage(t, tt, ins, "nav-switch")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch initial")
	if info, ok := tt.AccessByRole(ui.RoleSwitch, "Auto-save drafts"); !ok || !info.Checked {
		t.Fatalf("switch role/checked initial: %+v ok=%v", info, ok)
	}
	track, ok := tt.Find("switch-track")
	if !ok {
		t.Fatalf("switch-track not found")
	}
	trackOn := galleryPixel(tt, int(track.X+3), int(track.Center().Y))
	clickAccess(t, tt, ins, ui.RoleSwitch, "Auto-save drafts")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: off") }, "switch click off")
	if info, ok := tt.AccessByRole(ui.RoleSwitch, "Auto-save drafts"); !ok || info.Checked {
		t.Fatalf("switch should be off: %+v", info)
	}
	tt.Frame()
	trackOff := galleryPixel(tt, int(track.X+3), int(track.Center().Y))
	if trackOff == trackOn {
		t.Fatalf("switch track color did not change: on=%v off=%v", trackOn, trackOff)
	}
	if err := tt.Focus("Auto-save drafts"); err != nil {
		t.Fatalf("Focus switch: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch Space on")
	tt.Key(0, ui.KeyEnter)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: off") }, "switch Enter off")
	clickAccess(t, tt, ins, ui.RoleSwitch, "Auto-save drafts")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("switch: on") }, "switch on again")

	// ------------------------------------------------------------------
	// 5. Toggle: pressed state, checked style, Space/Enter.
	openPage(t, tt, ins, "nav-toggle")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("toggle: off") }, "toggle initial")
	pin, ok := tt.Find("Pin note")
	if !ok {
		t.Fatalf("Pin note not found")
	}
	pinOff := galleryPixel(tt, int(pin.X+4), int(pin.Center().Y))
	if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Pin note"); !ok || info.Checked {
		t.Fatalf("toggle initial state: %+v ok=%v", info, ok)
	}
	clickAccess(t, tt, ins, ui.RoleToggleButton, "Pin note")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("toggle: on") }, "toggle click on")
	if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Pin note"); !ok || !info.Checked {
		t.Fatalf("toggle should be pressed: %+v", info)
	}
	tt.Advance(350 * time.Millisecond)
	pinOn := galleryPixel(tt, int(pin.X+4), int(pin.Center().Y))
	if pinOn == pinOff {
		t.Fatalf("toggle checked style did not change background: off=%v on=%v", pinOff, pinOn)
	}
	if err := tt.Focus("Pin note"); err != nil {
		t.Fatalf("Focus Pin note: %v", err)
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("toggle: off") }, "toggle Space off")
	tt.Key(0, ui.KeyEnter)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("toggle: on") }, "toggle Enter on")

	// ------------------------------------------------------------------
	// 6. Toggle Group: single selection, roving focus, Enter/Space.
	openPage(t, tt, ins, "nav-toggle-group")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("view: none") }, "toggle group initial")
	saveGalleryPng(t, tt, "gallery-toggle-group-light.png")
	clickAccess(t, tt, ins, ui.RoleToggleButton, "Grid")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("view: Grid") }, "toggle group click Grid")
	if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Grid"); !ok || !info.Checked {
		t.Fatalf("Grid should be checked: %+v", info)
	}
	// Clicking the selected item again stays selected (DisallowEmpty).
	clickAccess(t, tt, ins, ui.RoleToggleButton, "Grid")
	tt.Frame()
	if !tt.HasExactText("view: Grid") {
		t.Fatalf("single toggle group cleared selection: %q", tt.Texts())
	}
	if err := tt.Focus("Grid"); err != nil {
		t.Fatalf("Focus Grid: %v", err)
	}
	tt.Key(0, ui.KeyRight)
	if !tt.Focused("Board") {
		t.Fatalf("Right did not move focus to Board")
	}
	if !tt.HasExactText("view: Grid") {
		t.Fatalf("arrow focus changed selection")
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("view: Board") }, "toggle group Space selects Board")
	tt.Key(0, ui.KeyHome)
	if !tt.Focused("List") {
		t.Fatalf("Home did not move focus to List")
	}
	tt.Key(0, ui.KeyEnter)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("view: List") }, "toggle group Enter selects List")

	// ------------------------------------------------------------------
	// 7. Radio Group: click, arrow-key selection, Home/End.
	openPage(t, tt, ins, "nav-radio-group")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: Daily digest") }, "radio group initial")
	if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "Email digest"); !ok {
		t.Fatalf("radio group role missing; access=%v", tt.AccessAll())
	}
	if info, ok := tt.AccessByRole(ui.RoleRadio, "Daily digest"); !ok || !info.Checked {
		t.Fatalf("Daily digest not selected initially: %+v ok=%v", info, ok)
	}
	clickAccess(t, tt, ins, ui.RoleRadio, "Weekly digest")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: Weekly digest") }, "radio click Weekly")
	if info, ok := tt.AccessByRole(ui.RoleRadio, "Weekly digest"); !ok || !info.Checked {
		t.Fatalf("Weekly digest not checked: %+v", info)
	}
	if err := tt.Focus("Weekly digest"); err != nil {
		t.Fatalf("Focus Weekly digest: %v", err)
	}
	tt.Key(0, ui.KeyDown)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: No emails") }, "radio arrow selects next")
	tt.Key(0, ui.KeyHome)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: Daily digest") }, "radio Home selects first")
	tt.Key(0, ui.KeyEnd)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: No emails") }, "radio End selects last")
	clickAccess(t, tt, ins, ui.RoleRadio, "Daily digest")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("digest: Daily digest") }, "radio click Daily")

	// ------------------------------------------------------------------
	// 8. Slider: keyboard steps, Home/End, pointer press and signal update.
	openPage(t, tt, ins, "nav-slider")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("65%") }, "slider initial")
	saveGalleryPng(t, tt, "gallery-slider-light.png")
	slider, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
	if !ok {
		t.Fatalf("slider role/name missing; access=%v", tt.AccessAll())
	}
	if b := slider.UnclippedBounds; b.H != 36 || b.W <= 0 || b.W > 340 {
		t.Fatalf("headless slider geometry = %+v, want 36 high and at most 340 wide inside padding", b)
	}
	if err := tt.Focus("Volume"); err != nil {
		t.Fatalf("Focus slider: %v", err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("66%") }, "slider Right")
	tt.Key(0, ui.KeyEnd)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("100%") }, "slider End")
	tt.Key(0, ui.KeyHome)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("0%") }, "slider Home")
	slider, _ = tt.AccessByRole(ui.RoleSlider, "Volume")
	tt.ClickAt(ui.Point{X: slider.Bounds.X + slider.Bounds.W/2, Y: slider.Bounds.Center().Y})
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("50%") }, "slider pointer press")
	// step and format functions validated by direct key/pointer input.

	// ------------------------------------------------------------------
	// 9. Toolbar: roving focus, toggles with checked style, Clear action.
	openPage(t, tt, ins, "nav-toolbar")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("format: bold, on / italic, off") }, "toolbar initial")
	if _, ok := tt.AccessByRole(ui.RoleToolbar, "Text formatting"); !ok {
		t.Fatalf("toolbar role missing; access=%v", tt.AccessAll())
	}
	if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Bold"); !ok || !info.Checked {
		t.Fatalf("Bold should be checked: %+v ok=%v", info, ok)
	}
	clickAccess(t, tt, ins, ui.RoleToggleButton, "Italic")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("format: bold, on / italic, on") }, "toolbar italic click")
	if err := tt.Focus("Bold"); err != nil {
		t.Fatalf("Focus Bold: %v", err)
	}
	tt.Key(0, ui.KeyRight)
	if !tt.Focused("Italic") {
		t.Fatalf("Right did not move focus to Italic")
	}
	tt.Key(0, ui.KeyRight)
	if !tt.Focused("Clear") {
		t.Fatalf("Right did not move focus to Clear")
	}
	tt.Key(0, ui.KeySpace)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("format: bold, off / italic, off") }, "toolbar Clear via Space")
	tt.Key(0, ui.KeyHome)
	if !tt.Focused("Bold") {
		t.Fatalf("Home did not move focus to Bold")
	}
	tt.Key(0, ui.KeyEnter)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("format: bold, on / italic, off") }, "toolbar Bold via Enter")
	saveGalleryPng(t, tt, "gallery-toolbar-light.png")

	// ------------------------------------------------------------------
	// Undo and Redo: the final Headless page now renders a real history preview.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatalf("Focus Headless filter for undo-redo: %v", err)
	}
	tt.Type("Undo and Redo")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-undo-redo")
		return ok
	}, "Undo and Redo page filtered visible")
	if err := tt.Click("nav-undo-redo"); err != nil {
		t.Fatalf("click nav-undo-redo: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Track edits in an undo/redo history stack with branching and change notifications.") &&
			tt.HasExactText("undo-redo: First draft / undo: no / redo: no / history: 1") &&
			!tt.HasText("This page is a TODO placeholder")
	}, "Undo and Redo page")
	if err := tt.Click("Apply edit"); err != nil {
		t.Fatalf("click Apply edit: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("undo-redo: Revised draft / undo: yes / redo: no / history: 2")
	}, "Undo and Redo apply edit")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("click Undo: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("undo-redo: First draft / undo: no / redo: yes / history: 2")
	}, "Undo and Redo undo")
	if err := tt.Click("Redo"); err != nil {
		t.Fatalf("click Redo: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("undo-redo: Revised draft / undo: yes / redo: no / history: 2")
	}, "Undo and Redo redo")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("Clear filter after undo-redo: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-input")
		return ok
	}, "Headless filter cleared after undo-redo")

	// ------------------------------------------------------------------
	// UIArc tab: our own 12-group / 121-page navigation dataset replaces
	// the Headless sidebar; Foundations stays available as a pinned entry.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("Click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, foundations := tt.Find("nav-foundations")
		return foundations && tt.HasExactText("MyGo")
	}, "UIArc navigation dataset")
	if err := tt.Click("nav-foundations"); err != nil {
		t.Fatalf("Click nav-foundations: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("UIArc Foundations") &&
			tt.HasExactText("clicks: 0") &&
			tt.HasExactText("loading: no") &&
			tt.HasExactText("Ctrl K") &&
			tt.HasExactText("Esc") &&
			tt.HasExactText("neutral") && tt.HasExactText("teal") && tt.HasExactText("orchid") &&
			tt.HasExactText("Primary") && tt.HasExactText("Danger") &&
			tt.HasExactText("Small") && tt.HasExactText("Large") &&
			tt.HasExactText("Disabled") && tt.HasExactText("Loading action")
	}, "foundations initial render")
	for _, name := range []string{"spinner-small", "spinner-medium", "spinner-large"} {
		if _, ok := tt.AccessByRole(ui.RoleProgress, name); !ok {
			t.Fatalf("spinner role/name %q missing; access=%v", name, tt.AccessAll())
		}
	}
	saveGalleryPng(t, tt, "gallery-foundations-light.png")

	lightBg := galleryPixel(tt, 4, 4)
	if luminanceOf(lightBg) < 700 {
		t.Fatalf("light background pixel = %v, want near white", lightBg)
	}
	accent, ok := tt.Find("swatch-accent")
	if !ok {
		t.Fatalf("swatch-accent not found")
	}
	lightAccent := galleryPixel(tt, int(accent.Center().X), int(accent.Center().Y))
	if lightAccent[0] != 0x35 || lightAccent[1] != 0x35 || lightAccent[2] != 0x35 {
		t.Fatalf("Neutral accent swatch pixel = %v, want #353535", lightAccent)
	}

	badgeSuccess, ok := tt.Find("badge-success")
	if !ok {
		t.Fatalf("badge-success not found")
	}
	badgeDanger, ok := tt.Find("badge-danger")
	if !ok {
		t.Fatalf("badge-danger not found")
	}
	bsLight := galleryPixel(tt, int(badgeSuccess.Center().X), int(badgeSuccess.Center().Y))
	bdLight := galleryPixel(tt, int(badgeDanger.Center().X), int(badgeDanger.Center().Y))
	if bsLight == bdLight {
		t.Fatalf("success/danger badge texts/backgrounds identical: %v", bsLight)
	}

	kbd, ok := tt.Find("kbd-ctrl")
	if !ok {
		t.Fatalf("kbd-ctrl not found")
	}
	if kbd.H != 22 || kbd.W < 22 {
		t.Fatalf("kbd rect = %+v, want height 22 / min width 22", kbd)
	}
	kbdPx := galleryPixel(tt, int(kbd.X+3), int(kbd.Center().Y))
	kbdSubtle, ok := tt.Find("kbd-subtle")
	if !ok {
		t.Fatalf("kbd-subtle not found")
	}
	subtlePx := galleryPixel(tt, int(kbdSubtle.Center().X), int(kbdSubtle.Center().Y))
	if kbdPx == subtlePx {
		t.Fatalf("kbd base and subtle pixels are identical: %v", kbdPx)
	}

	sepH, ok := tt.Find("sep-h")
	if !ok {
		t.Fatalf("sep-h not found")
	}
	if sepH.H != 1 || sepH.W < 400 {
		t.Fatalf("horizontal separator rect = %+v, want 1px tall and stretched", sepH)
	}
	sepPx := galleryPixel(tt, int(sepH.Center().X), int(sepH.Center().Y))
	if sepPx == lightBg {
		t.Fatalf("separator pixel equals page background: %v", sepPx)
	}
	sepV, ok := tt.Find("sep-v")
	if !ok {
		t.Fatalf("sep-v not found")
	}
	if sepV.W != 1 || sepV.H < 10 {
		t.Fatalf("vertical separator rect = %+v, want 1px wide and stretched", sepV)
	}

	spinner, ok := tt.Find("spinner-medium")
	if !ok {
		t.Fatalf("spinner-medium not found")
	}
	if spinner.W != 18 || spinner.H != 18 {
		t.Fatalf("spinner-medium rect = %+v, want 18x18", spinner)
	}
	imgA := tt.Image()
	bufA := append([]byte(nil), imgA.Pix...)
	tt.Advance(250 * time.Millisecond)
	imgB := tt.Image()
	if bytes.Equal(bufA, imgB.Pix) {
		t.Fatalf("spinner region/image did not change after advancing time")
	}

	if main, ok := tt.Find("gallery-main"); ok {
		tt.Scroll(ui.Point{X: main.Center().X, Y: main.Center().Y}, 0, 420)
		tt.Frame()
	}
	if err := tt.Click("btn-increment"); err != nil {
		t.Fatalf("Click Increment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("clicks: 1") }, "increment click")
	if err := tt.Click("btn-disabled-click"); err == nil {
		tt.Frame()
		time.Sleep(40 * time.Millisecond)
		tt.Frame()
		if !tt.HasExactText("clicks: 1") {
			t.Fatalf("disabled button click changed count; texts=%q", tt.Texts())
		}
	}

	btn, ok := tt.Find("btn-primary")
	if !ok {
		t.Fatalf("btn-primary not found")
	}
	basePx := galleryPixel(tt, int(btn.X+6), int(btn.Center().Y))
	if err := tt.Hover("btn-primary"); err != nil {
		t.Fatalf("Hover btn-primary: %v", err)
	}
	deadline := time.Now().Add(2 * time.Second)
	var hoverPx [4]uint8
	for {
		tt.Advance(60 * time.Millisecond)
		hoverPx = galleryPixel(tt, int(btn.X+6), int(btn.Center().Y))
		if hoverPx != basePx || time.Now().After(deadline) {
			break
		}
	}
	if hoverPx == basePx {
		t.Fatalf("hover did not change primary button color: base=%v hover=%v", basePx, hoverPx)
	}
	if luminanceOf(hoverPx) <= luminanceOf(basePx) {
		t.Fatalf("primary hover should lighten the dark face in light theme: base=%v hover=%v", basePx, hoverPx)
	}
	point := ui.Point{X: btn.Center().X, Y: btn.Center().Y}
	tt.Press(point, 0)
	tt.Advance(400 * time.Millisecond)
	pressedPx := galleryPixel(tt, int(btn.X+6), int(btn.Center().Y))
	if pressedPx == hoverPx {
		t.Fatalf("pressed did not change primary button color: hover=%v pressed=%v", hoverPx, pressedPx)
	}
	tt.Release(point)
	tt.MoveTo(ui.Point{X: 2, Y: 2})
	tt.Advance(700 * time.Millisecond)

	loadingBtnBefore, ok := tt.Find("btn-loading")
	if !ok {
		t.Fatalf("btn-loading not found before loading")
	}
	if err := tt.Click("btn-start-load"); err != nil {
		t.Fatalf("Click Start load: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("loading: yes") }, "loading yes")
	tt.Advance(500 * time.Millisecond)
	loadingBtn, ok := tt.Find("btn-loading")
	if !ok {
		t.Fatalf("btn-loading not found while loading")
	}
	if loadingBtn.W <= loadingBtnBefore.W+8 {
		t.Fatalf("loading button did not widen for the spinner: before=%v during=%v", loadingBtnBefore.W, loadingBtn.W)
	}
	if err := tt.Click("btn-loading"); err == nil {
		tt.Frame()
		time.Sleep(40 * time.Millisecond)
		tt.Frame()
		if !tt.HasExactText("clicks: 1") {
			t.Fatalf("loading button click changed count; texts=%q", tt.Texts())
		}
	}
	if err := tt.Click("btn-stop-load"); err != nil {
		t.Fatalf("Click Stop load: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("loading: no") }, "loading stopped")
	tt.Advance(500 * time.Millisecond)
	if idleBtn, ok := tt.Find("btn-loading"); !ok || idleBtn.W > loadingBtnBefore.W+6 {
		t.Fatalf("loading button did not return to idle width: before=%v after=%v (%v)", loadingBtnBefore.W, idleBtn.W, ok)
	}

	if main, ok := tt.Find("gallery-main"); ok {
		tt.Scroll(ui.Point{X: main.Center().X, Y: main.Center().Y}, 0, -620)
		tt.Frame()
	}
	// Theme switch: dark + Blue accent + reduced motion.
	if err := tt.Click("Toggle theme"); err != nil {
		t.Fatalf("Click Toggle theme: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: dark / accent: Neutral / reduce-motion: off") }, "dark theme text")
	tt.Advance(700 * time.Millisecond)
	darkBg := galleryPixel(tt, 4, 4)
	if darkBg == lightBg || luminanceOf(darkBg) > 350 {
		t.Fatalf("dark background pixel = %v (light was %v), want dark", darkBg, lightBg)
	}
	bsDark := galleryPixel(tt, int(badgeSuccess.Center().X), int(badgeSuccess.Center().Y))
	if bsDark == bsLight {
		t.Fatalf("badge-success color did not follow dark theme: light=%v dark=%v", bsLight, bsDark)
	}
	saveGalleryPng(t, tt, "gallery-foundations-dark.png")

	if err := tt.Click("Appearance"); err != nil {
		t.Fatalf("Click Appearance: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: dark / accent: Violet / reduce-motion: off") }, "accent Violet text")
	if err := tt.Click("Appearance"); err != nil {
		t.Fatalf("Click Appearance again: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: dark / accent: Blue / reduce-motion: off") }, "accent Blue text")
	tt.Advance(300 * time.Millisecond)
	accentBlue := galleryPixel(tt, int(accent.Center().X), int(accent.Center().Y))
	if accentBlue[0] != 0x6b || accentBlue[1] != 0xa3 || accentBlue[2] != 0xff {
		t.Fatalf("Blue dark accent swatch pixel = %v, want #6ba3ff", accentBlue)
	}
	if err := tt.Click("Toggle motion"); err != nil {
		t.Fatalf("Click Toggle motion: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: dark / accent: Blue / reduce-motion: on") }, "reduce motion on")

	// Return to the Headless dataset for the Controls page dark-theme sweep.
	if err := tt.Click("tab-Headless"); err != nil {
		t.Fatalf("Click tab-Headless: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-toolbar")
		return ok
	}, "Headless navigation dataset restored")

	// Every Controls page mounts and reacts to the dark/Blue appearance.
	controlPages := []struct{ nav, marker string }{
		{"nav-button", "saved: no"},
		{"nav-checkbox", "checkbox: on"},
		{"nav-checkbox-group", "selection: Videos,Photos,Documents"},
		{"nav-switch", "switch: on"},
		{"nav-toggle", "toggle: on"},
		{"nav-toggle-group", "view: List"},
		{"nav-radio-group", "digest: Daily digest"},
		{"nav-slider", "50%"},
		{"nav-toolbar", "format: bold, on / italic, off"},
	}
	for _, cp := range controlPages {
		openPage(t, tt, ins, cp.nav)
		if !tt.HasExactText(cp.marker) {
			t.Fatalf("page %s marker %q missing after theme switch; texts=%q", cp.nav, cp.marker, tt.Texts())
		}
		if cp.nav == "nav-toolbar" {
			saveGalleryPng(t, tt, "gallery-toolbar-dark.png")
		}
	}
	// Checkbox checked box follows the dark Blue Control.On token (#3b82f6).
	openPage(t, tt, ins, "nav-checkbox")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: on") }, "checkbox still on in dark")
	tt.Advance(300 * time.Millisecond)
	boxDark, ok := tt.Find("checkbox-box")
	if !ok {
		t.Fatalf("checkbox-box missing in dark")
	}
	darkPx := galleryPixel(tt, int(boxDark.X+1), int(boxDark.Center().Y))
	if darkPx[0] != 0x3b || darkPx[1] != 0x82 || darkPx[2] != 0xf6 {
		t.Fatalf("dark Blue checkbox pixel = %v, want Control.On #3b82f6", darkPx)
	}
	saveGalleryPng(t, tt, "gallery-controls-dark.png")

	// Back to light; colors return.
	if err := tt.Click("Toggle theme"); err != nil {
		t.Fatalf("Click Toggle theme back: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: light / accent: Blue / reduce-motion: on") }, "light theme text")
	tt.Advance(700 * time.Millisecond)
	if back := galleryPixel(tt, 4, 4); back != lightBg {
		t.Fatalf("theme back light pixel = %v, want %v", back, lightBg)
	}

	// Cleanup.
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	waitGalleryClose(t, ins)
	if err := ins.Err(); err != nil && !errors.Is(err, context.Canceled) {
		t.Fatalf("unexpected instance error: %v", err)
	}
	st := ins.Stats()
	if st.Nodes != 0 || st.Styles != 0 || st.Callbacks != 0 || st.PendingOps != 0 {
		t.Fatalf("stats after close not zero: %+v", st)
	}
}

func loadGallery(t *testing.T, width, height float32) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "gallery-test"})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, width, height)
	t.Cleanup(func() { tt.Close() })
	// The first frame applies the mount batch before the async window-size
	// reply (which drives the responsive layout) arrives from JS. Waiting for
	// that second batch keeps clicks deterministic on slower/race runs; at the
	// core default 920x700 the reply does not trigger another render.
	testwait.Wait(t, tt, ins, 10*time.Second, func() bool {
		return (width == 920 && height == 700) || ins.Stats().Batches >= 2
	}, "gallery initial window-size batch")
	tt.Frame()
	return ins, tt
}

// groupCountText reads the sidebar count rendered right after a group header
// label (Texts order: nav-group-<title>, <title>, <count>).
func groupCountText(t *testing.T, tt *ui.Tester, title string) string {
	t.Helper()
	texts := tt.Texts()
	label := "nav-group-" + title
	for i, text := range texts {
		if text != label {
			continue
		}
		for j := i + 1; j < len(texts) && j <= i+5; j++ {
			candidate := texts[j]
			if candidate == "" {
				continue
			}
			allDigits := true
			for _, r := range candidate {
				if r < '0' || r > '9' {
					allDigits = false
					break
				}
			}
			if allDigits {
				return candidate
			}
		}
	}
	t.Fatalf("sidebar count for %q not found in %q", title, texts)
	return ""
}

func checkGroups(t *testing.T, tt *ui.Tester, counts map[string]string) {
	t.Helper()
	for title, want := range counts {
		if _, ok := tt.Find("nav-group-" + title); !ok {
			t.Fatalf("nav group %q missing", title)
		}
		if got := groupCountText(t, tt, title); got != want {
			t.Fatalf("nav count for %q = %q, want %q", title, got, want)
		}
	}
}

func assertHorizontallyInside(t *testing.T, tt *ui.Tester, label string, width float32) {
	t.Helper()
	r, ok := tt.Find(label)
	if !ok {
		t.Fatalf("%s missing", label)
	}
	if r.X < -0.5 || r.X+r.W > width+0.5 {
		t.Fatalf("%s overflows horizontally at width %.0f: rect=%+v", label, width, r)
	}
}

func TestGalleryTabNavigationDatasets(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()

	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "initial Headless gallery")

	headlessCounts := map[string]string{
		"Controls":                "9",
		"Inputs & Forms":          "7",
		"Pickers":                 "4",
		"Disclosure & Navigation": "4",
		"Overlays & Menus":        "10",
		"Display":                 "5",
		"Workspace":               "10",
		"Collections":             "6",
		"Commands & Search":       "9",
		"Gestures & Drop":         "5",
		"Editing & Pickers":       "10",
		"Panels & Activity":       "5",
		"Motion":                  "2",
	}
	checkGroups(t, tt, headlessCounts)
	if _, ok := tt.Find("nav-foundations"); ok {
		t.Fatalf("Headless dataset must not include UIArc Foundations")
	}
	if _, ok := tt.Find("nav-motion-group"); ok {
		t.Fatalf("Motion group should start collapsed in Headless")
	}

	// Active tab background highlight (topbar background vs active pill).
	tt.Advance(300 * time.Millisecond)
	topbarBg := galleryPixel(tt, 4, 4)
	headlessTab, ok := tt.Find("tab-Headless")
	if !ok {
		t.Fatalf("tab-Headless missing")
	}
	activeTabPx := galleryPixel(tt, int(headlessTab.X+2), int(headlessTab.Center().Y))
	if activeTabPx == topbarBg {
		t.Fatalf("active tab-Headless is not highlighted: px=%v bg=%v", activeTabPx, topbarBg)
	}

	// Switch to UIArc: sidebar dataset changes to 12 groups / 121 pages.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("Click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, charts := tt.Find("nav-group-Charts")
		_, inputsForm := tt.Find("nav-group-Inputs & Form")
		_, foundations := tt.Find("nav-foundations")
		return charts && inputsForm && foundations && tt.HasExactText("saved: no")
	}, "UIArc dataset and default Button preview")
	uiarcCounts := map[string]string{
		"Controls":           "16",
		"Inputs & Form":      "16",
		"Pickers":            "6",
		"Dates & Color":      "7",
		"Tables & Lists":     "7",
		"Overlays & Menus":   "14",
		"Display & Feedback": "18",
		"Navigation":         "7",
		"Developer":          "4",
		"Motion & Media":     "11",
		"Charts":             "6",
		"Desktop & Shell":    "9",
	}
	checkGroups(t, tt, uiarcCounts)
	for _, gone := range []string{"Inputs & Forms", "Disclosure & Navigation", "Workspace", "Collections"} {
		if _, ok := tt.Find("nav-group-" + gone); ok {
			t.Fatalf("Headless group %q leaked into UIArc dataset", gone)
		}
	}
	if _, ok := tt.Find("nav-calendar"); ok {
		t.Fatalf("Dates & Color should start collapsed in UIArc")
	}
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter input: %v", err)
	}
	tt.Type("Calendar")
	waitGallery(t, tt, ins, func() bool {
		_, group := tt.Find("nav-group-Dates & Color")
		_, cal := tt.Find("nav-calendar")
		_, button := tt.Find("nav-button")
		return group && cal && !button
	}, "UIArc Filter components Calendar")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("Clear UIArc filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, cal := tt.Find("nav-calendar")
		_, button := tt.Find("nav-button")
		return !cal && button
	}, "UIArc filter cleared restores collapsed group")

	// Active page in UIArc is Controls/Button with the real mapped preview.
	if _, ok := tt.Find("nav-button"); !ok {
		t.Fatalf("UIArc nav-button missing")
	}
	tt.Advance(300 * time.Millisecond)
	uiarcTab, _ := tt.Find("tab-UIArc")
	uiarcTabPx := galleryPixel(tt, int(uiarcTab.X+2), int(uiarcTab.Center().Y))
	headlessTabPx := galleryPixel(tt, int(headlessTab.X+2), int(headlessTab.Center().Y))
	if uiarcTabPx == topbarBg || headlessTabPx != topbarBg {
		t.Fatalf("tab highlight did not switch: uiarc=%v headless=%v bg=%v", uiarcTabPx, headlessTabPx, topbarBg)
	}

	// UIArc Navigation group now renders a real pagination preview.
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter for pagination: %v", err)
	}
	tt.Type("Pagination")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-pagination")
		return item
	}, "UIArc Pagination filtered visible")
	if err := tt.Click("nav-pagination"); err != nil {
		t.Fatalf("Click nav-pagination: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Ellipsis-folding page bar driven by PaginationState with keyboard navigation and compact variant.") &&
			tt.HasExactText("Showing items 1–20 of 240 (page 1 of 12)")
	}, "UIArc Pagination page")
	if err := tt.Click("Next page"); err != nil {
		t.Fatalf("Click Next page: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Showing items 21–40 of 240 (page 2 of 12)")
	}, "UIArc Pagination next")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("Clear UIArc filter after pagination: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, button := tt.Find("nav-button")
		return button
	}, "UIArc filter cleared after pagination")

	// Implemented UIArc page in another group still uses the mapped preview.
	// Collapse the 16-page Controls group so Inputs & Form comes into view.
	if err := tt.Click("nav-group-Controls"); err != nil {
		t.Fatalf("collapse UIArc Controls: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, button := tt.Find("nav-button")
		_, slider := tt.Find("nav-slider")
		return !button && slider
	}, "UIArc Controls collapsed")
	if err := tt.Click("nav-slider"); err != nil {
		t.Fatalf("Click UIArc nav-slider: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return hasAnyTextContaining(tt, "Volume: 64%") && tt.HasExactText("Slider & Range")
	}, "UIArc mapped Slider preview")
	master, ok := tt.AccessByRole(ui.RoleSlider, "Master volume")
	if !ok || master.UnclippedBounds.H != 28 || master.Min != 0 || master.Max != 100 || master.Step != 1 || master.Now != 64 {
		t.Fatalf("UIArc master slider = %+v (found=%t), want height 28 and native range 0..100, step 1, value 64", master, ok)
	}
	if err := tt.Focus("Master volume"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 65%") }, "UIArc slider native keyboard step")
	lowEnd, lowOK := tt.AccessByRole(ui.RoleSlider, "Price range minimum")
	highEnd, highOK := tt.AccessByRole(ui.RoleSlider, "Price range maximum")
	if !lowOK || !highOK || lowEnd.Now != 25 || highEnd.Now != 75 || lowEnd.Step != 1 || highEnd.UnclippedBounds.H != 28 {
		t.Fatalf("UIArc range endpoints = (%+v, %+v), found = (%t, %t)", lowEnd, highEnd, lowOK, highOK)
	}
	if err := tt.Focus("Price range minimum"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 65% · Range: $26–$75") }, "UIArc range keyboard step")
	stepper, ok := tt.AccessByRole(ui.RoleStepper, "Volume stepper")
	if !ok || !stepper.Focusable || stepper.Step != 5 || stepper.Min != 0 || stepper.Max != 100 || stepper.Now != 65 {
		t.Fatalf("UIArc stepper = %+v, found=%t", stepper, ok)
	}
	if err := tt.Focus("Volume stepper"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyUp)
	waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 70% · Range: $26–$75") }, "UIArc stepper keyboard step")
	stepBounds := stepper.Bounds
	tt.ClickAt(ui.Point{X: stepBounds.X + stepBounds.W - 10, Y: stepBounds.Center().Y})
	waitGallery(t, tt, ins, func() bool { return hasAnyTextContaining(tt, "Volume: 75% · Range: $26–$75") }, "UIArc stepper button step")

	// Headless page selection survives section round-trips.
	if err := tt.Click("tab-Headless"); err != nil {
		t.Fatalf("Click tab-Headless: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-toolbar")
		_, charts := tt.Find("nav-group-Charts")
		return ok && !charts
	}, "Headless dataset restored")
	if err := tt.Click("nav-checkbox"); err != nil {
		t.Fatalf("Click Headless nav-checkbox: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: on") }, "Headless checkbox page")
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("Click tab-UIArc again: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Slider & Range") }, "UIArc state preserved")
	if err := tt.Click("tab-Headless"); err != nil {
		t.Fatalf("Click tab-Headless again: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-checkbox")
		return ok && tt.HasExactText("checkbox: on")
	}, "Headless checkbox state preserved")

	// Blocks dataset: 5 groups / 22 real composed block pages.
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("Click tab-Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back.") &&
			tt.HasExactText("Overview") && tt.HasExactText("Monthly recurring revenue")
	}, "Blocks default page")
	checkGroups(t, tt, map[string]string{
		"Analytics":          "6",
		"Commerce & Finance": "3",
		"Workspace & Team":   "5",
		"AI & Developer":     "6",
		"Desktop Chrome":     "2",
	})
	if tt.HasText("This page is a TODO placeholder") || tt.HasExactText("Progress: 0/22 Blocks implemented; this section is a navigation placeholder for a later slice.") {
		t.Fatalf("Blocks page should not show placeholder copy; texts=%q", tt.Texts())
	}
	if err := tt.Click("nav-plan-billing"); err != nil {
		t.Fatalf("Click nav-plan-billing: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Subscription & quotas") && tt.HasExactText("Switch billing cadence or compare tier allowances") &&
			tt.HasText("Team")
	}, "Blocks Subscription & quotas page")

	// Screens dataset: 7 groups / 12 real composed screen pages.
	if err := tt.Click("tab-Screens"); err != nil {
		t.Fatalf("Click tab-Screens: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Product analytics app with site sidebar, clickable KPI cards, baseline comparison chart, and breakdown tabs.") &&
			tt.HasExactText("halden.io") && tt.HasExactText("Visitors")
	}, "Screens default page")
	checkGroups(t, tt, map[string]string{
		"Dashboards":          "2",
		"Projects":            "3",
		"Calendars":           "1",
		"Inbox & Support":     "2",
		"People & Operations": "1",
		"Workspace & AI":      "2",
		"Commerce":            "1",
	})
	if tt.HasText("This page is a TODO placeholder") || tt.HasExactText("Progress: 0/12 Screens implemented; this section is a navigation placeholder for a later slice.") {
		t.Fatalf("Screens page should not show placeholder copy; texts=%q", tt.Texts())
	}

	// Icons placeholder dataset.
	if err := tt.Click("tab-Icons"); err != nil {
		t.Fatalf("Click tab-Icons: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, group := tt.Find("nav-group-Icons")
		_, browse := tt.Find("nav-browse-icons")
		return group && browse && tt.HasExactText("Icons tab is a navigation placeholder for the dynamic Lucide icon browser in mygoui.")
	}, "Icons placeholder")
	if !tt.HasText("Browse Icons is listed in the mirrored mygoui Icons navigation.") {
		t.Fatalf("Icons placeholder page text missing")
	}

	// Brand home returns to Headless Controls/Button.
	if err := tt.Click("MyGo UI Home"); err != nil {
		t.Fatalf("Click brand home: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-toolbar")
		return ok && tt.HasExactText("saved: no") && tt.HasExactText("Style a single action and respond to activation with OnClick.")
	}, "brand home returns Headless Button")
}

func TestGalleryResponsiveLayout(t *testing.T) {
	ins, tt := loadGallery(t, 1280, 800)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()

	waitGallery(t, tt, ins, func() bool {
		_, stacked := tt.Find("gallery-mobile-tabs")
		return !stacked && tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "responsive gallery initial")

	// --------------------------------------------------------------
	// Wide desktop: docked 248px sidebar, inline tabs, full text actions.
	wideNav, ok := tt.Find("gallery-nav")
	if !ok {
		t.Fatalf("wide layout: sidebar missing")
	}
	if math.Abs(float64(wideNav.W-248)) > 2 {
		t.Fatalf("wide sidebar width = %v, want 248", wideNav.W)
	}
	if _, ok := tt.Find("sidebar-divider"); !ok {
		t.Fatalf("wide layout: sidebar divider missing")
	}
	if _, ok := tt.Find("gallery-mobile-tabs"); ok {
		t.Fatalf("wide layout: stacked mobile tabs should be absent")
	}
	wideTitle, ok := tt.Find("page-title")
	if !ok {
		t.Fatalf("wide layout: page-title missing")
	}
	wideMain, ok := tt.Find("gallery-main")
	if !ok {
		t.Fatalf("wide layout: gallery-main missing")
	}
	if wideMain.W < 840 || wideMain.X+wideMain.W > 1093 {
		t.Fatalf("wide main rect = %+v, want content area filling remaining width beside sidebar and inspector", wideMain)
	}
	if _, ok := tt.Find("gallery-inspector"); !ok {
		t.Fatalf("wide layout: page inspector missing")
	}
	wideTopbar, ok := tt.Find("gallery-topbar")
	if !ok || math.Abs(float64(wideTopbar.H-52)) > 1 {
		t.Fatalf("wide topbar rect = %+v ok=%v, want height 52", wideTopbar, ok)
	}
	nextAccent, ok := tt.Find("Appearance")
	if !ok || nextAccent.W < 70 {
		t.Fatalf("wide Next accent button = %+v ok=%v, want text button", nextAccent, ok)
	}
	if _, ok := tt.Find("Search trigger"); !ok {
		t.Fatalf("wide Search trigger missing")
	}
	if !tt.HasExactText("Ctrl K") {
		t.Fatalf("wide toolbar should show Ctrl K hint")
	}

	// --------------------------------------------------------------
	// Medium 900x700: docked 248 sidebar, stacked tab row, text actions.
	tt.Resize(900, 700)
	waitGallery(t, tt, ins, func() bool {
		nav, ok := tt.Find("gallery-nav")
		if !ok {
			return false
		}
		accent, accentOk := tt.Find("Appearance")
		_, tabs := tt.Find("gallery-mobile-tabs")
		return accentOk && accent.W >= 70 && tabs && math.Abs(float64(nav.W-248)) <= 2
	}, "medium 900x700 layout")
	if _, ok := tt.Find("sidebar-divider"); !ok {
		t.Fatalf("medium layout: docked sidebar missing")
	}
	mediumTopbar, _ := tt.Find("gallery-topbar")
	if mediumTopbar.H < 80 {
		t.Fatalf("medium stacked topbar height = %v, want >= 80", mediumTopbar.H)
	}
	mediumTabs, ok := tt.Find("gallery-mobile-tabs")
	if !ok {
		t.Fatalf("medium layout: mobile tabs row missing")
	}
	if mediumTabs.Y < 52 {
		t.Fatalf("medium layout: tab row should sit below main bar, rect=%+v", mediumTabs)
	}
	mediumAccent, ok := tt.Find("Appearance")
	if !ok || mediumAccent.W < 70 {
		t.Fatalf("medium Appearance button = %+v ok=%v, want text button", mediumAccent, ok)
	}
	if _, ok := tt.Find("gallery-inspector"); ok {
		t.Fatalf("medium layout: inspector should be hidden below 1180px")
	}
	mediumMain, ok := tt.Find("gallery-main")
	if !ok || mediumMain.X+mediumMain.W > 901 {
		t.Fatalf("medium main rect = %+v overflows 900px", mediumMain)
	}
	tt.Advance(300 * time.Millisecond)
	assertHorizontallyInside(t, tt, "page-content", 900)
	if _, ok := tt.Find("api-header"); ok {
		t.Fatalf("medium layout: API table should stack when its stage is under 640px")
	}
	assertHorizontallyInside(t, tt, "api-table", 900)
	assertHorizontallyInside(t, tt, "keyboard-table", 900)
	assertHorizontallyInside(t, tt, "preview-card", 900)
	if err := tt.Click("Code"); err != nil {
		t.Fatalf("medium Click Code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("code-block")
		return ok && tt.HasExactText("Equivalent TSX (mygoui-tsx UIArc)")
	}, "medium Code tab")
	assertHorizontallyInside(t, tt, "code-block", 900)
	if err := tt.Click("Preview"); err != nil {
		t.Fatalf("medium Click Preview: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("preview-card")
		return ok
	}, "medium Preview tab")

	// --------------------------------------------------------------
	// Narrow 640x480: sidebar collapsed (drawer), stacked tabs, stacked API
	// table, smaller title/preview card, no horizontal overflow, interactions work.
	tt.Resize(640, 480)
	waitGallery(t, tt, ins, func() bool {
		_, nav := tt.Find("gallery-nav")
		accent, accentOk := tt.Find("Appearance")
		_, tabs := tt.Find("gallery-mobile-tabs")
		return !nav && accentOk && accent.W <= 38 && tabs
	}, "narrow 640x480 layout")
	if _, ok := tt.Find("sidebar-divider"); ok {
		t.Fatalf("narrow layout: docked sidebar divider should be hidden")
	}
	narrowMain, ok := tt.Find("gallery-main")
	if !ok || math.Abs(float64(narrowMain.W-640)) > 1 || narrowMain.X > 1 {
		t.Fatalf("narrow main rect = %+v, want full 640px width", narrowMain)
	}
	narrowTopbar, _ := tt.Find("gallery-topbar")
	if narrowTopbar.H < 80 {
		t.Fatalf("narrow stacked topbar height = %v, want >= 80", narrowTopbar.H)
	}
	if narrowMain.Y+1 < narrowTopbar.Y+narrowTopbar.H {
		t.Fatalf("narrow topbar overlaps content: topbar=%+v main=%+v", narrowTopbar, narrowMain)
	}
	narrowAccent, ok := tt.Find("Appearance")
	if !ok || narrowAccent.W > 38 {
		t.Fatalf("narrow Next accent button = %+v ok=%v, want compact icon button", narrowAccent, ok)
	}
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("narrow Toggle sidebar open: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		_, nav := tt.Find("gallery-nav")
		return drawer && nav
	}, "narrow sidebar drawer open")
	drawer, ok := tt.Find("sidebar-drawer")
	if !ok || drawer.X < 0 || drawer.X+drawer.W > 641 || drawer.W > 310 {
		t.Fatalf("drawer rect = %+v ok=%v, want within 640px and <=310 wide", drawer, ok)
	}
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("narrow Toggle sidebar close: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		return !drawer
	}, "narrow sidebar drawer closed")

	if _, ok := tt.Find("page-title"); !ok {
		t.Fatalf("narrow page-title missing")
	}
	if _, ok := tt.Find("api-header"); ok {
		t.Fatalf("narrow layout: API table should stack and hide column header")
	}
	assertHorizontallyInside(t, tt, "page-content", 640)
	assertHorizontallyInside(t, tt, "api-table", 640)
	assertHorizontallyInside(t, tt, "keyboard-table", 640)
	assertHorizontallyInside(t, tt, "preview-card", 640)
	previewCard, _ := tt.Find("preview-card")
	if previewCard.H > 350 {
		t.Fatalf("narrow preview card height = %v, want compact card", previewCard.H)
	}
	if !tt.HasText("Names the button and follows reactive text.") {
		t.Fatalf("narrow stacked API description missing")
	}
	if err := tt.Click("Code"); err != nil {
		t.Fatalf("narrow Click Code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("code-block")
		return ok
	}, "narrow Code tab")
	assertHorizontallyInside(t, tt, "code-block", 640)
	if err := tt.Click("Preview"); err != nil {
		t.Fatalf("narrow Click Preview: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("preview-card")
		return ok
	}, "narrow Preview tab")

	// Key interaction still works in the narrow layout.
	if err := tt.Click("Save draft"); err != nil {
		t.Fatalf("narrow Click Save draft: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: yes") }, "narrow Save draft")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("narrow Click Undo: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "narrow Undo")

	// Navigate through the drawer: page changes and the drawer closes.
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("narrow open drawer for nav: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		return drawer
	}, "narrow drawer open for navigation")
	if err := tt.Click("nav-checkbox"); err != nil {
		t.Fatalf("narrow drawer nav-checkbox: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		return !drawer && tt.HasExactText("checkbox: on")
	}, "narrow drawer navigation closes drawer")
	assertHorizontallyInside(t, tt, "page-content", 640)
	assertHorizontallyInside(t, tt, "api-table", 640)

	// --------------------------------------------------------------
	// Back to wide: sidebar returns and inline tabs are restored.
	tt.Resize(1280, 800)
	waitGallery(t, tt, ins, func() bool {
		nav, ok := tt.Find("gallery-nav")
		_, tabs := tt.Find("gallery-mobile-tabs")
		_, drawer := tt.Find("sidebar-drawer")
		return ok && math.Abs(float64(nav.W-248)) <= 2 && !tabs && !drawer
	}, "resize back to wide layout")

	// --------------------------------------------------------------
	// Phone 360x640: icon-only top bar, all 5 tabs fit, stacked tables/code,
	// and the drawer still reaches navigation.
	tt.Resize(360, 640)
	waitGallery(t, tt, ins, func() bool {
		_, nav := tt.Find("gallery-nav")
		accent, ok := tt.Find("Appearance")
		_, tabs := tt.Find("gallery-mobile-tabs")
		return !nav && ok && accent.W <= 32 && tabs
	}, "phone 360x640 layout")
	phoneTitle, ok := tt.Find("page-title")
	if !ok || phoneTitle.H >= wideTitle.H {
		t.Fatalf("phone title height = %v ok=%v, want smaller than wide title height %v", phoneTitle.H, ok, wideTitle.H)
	}
	phoneTopbar, _ := tt.Find("gallery-topbar")
	if phoneTopbar.W > 360.5 || phoneTopbar.H < 80 {
		t.Fatalf("phone topbar rect = %+v, want stacked bar within 360px", phoneTopbar)
	}
	for _, tab := range []string{"tab-Headless", "tab-UIArc", "tab-Blocks", "tab-Screens", "tab-Icons"} {
		assertHorizontallyInside(t, tt, tab, 360)
	}
	searchTrigger, ok := tt.Find("Search trigger")
	if !ok || searchTrigger.W > 36 {
		t.Fatalf("phone Search trigger = %+v ok=%v, want icon-only 34", searchTrigger, ok)
	}
	brand, _ := tt.Find("MyGo UI Home")
	if brand.W > 70 {
		t.Fatalf("phone brand button width = %v, want icon-only mark", brand.W)
	}
	assertHorizontallyInside(t, tt, "page-content", 360)
	assertHorizontallyInside(t, tt, "api-table", 360)
	assertHorizontallyInside(t, tt, "keyboard-table", 360)
	assertHorizontallyInside(t, tt, "preview-card", 360)
	if _, ok := tt.Find("api-header"); ok {
		t.Fatalf("phone layout: API table should be stacked")
	}
	if err := tt.Click("Code"); err != nil {
		t.Fatalf("phone Click Code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("code-block")
		return ok
	}, "phone Code tab")
	assertHorizontallyInside(t, tt, "code-block", 360)
	if err := tt.Click("Preview"); err != nil {
		t.Fatalf("phone Click Preview: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("preview-card")
		return ok
	}, "phone Preview tab")
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("phone Toggle sidebar open: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		drawer, ok := tt.Find("sidebar-drawer")
		return ok && drawer.X+drawer.W <= 361
	}, "phone drawer open")
	if err := tt.Click("nav-checkbox"); err != nil {
		t.Fatalf("phone drawer nav-checkbox: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		return !drawer && tt.HasExactText("checkbox: on")
	}, "phone drawer navigation")
	assertHorizontallyInside(t, tt, "page-content", 360)
	assertHorizontallyInside(t, tt, "api-table", 360)
}

func navID(title string) string {
	switch title {
	case "Controls":
		return "controls"
	case "Inputs & Forms":
		return "inputs"
	case "Pickers":
		return "pickers"
	case "Disclosure & Navigation":
		return "disclosure"
	case "Overlays & Menus":
		return "overlays"
	case "Display":
		return "display"
	case "Workspace":
		return "workspace"
	case "Collections":
		return "collections"
	case "Commands & Search":
		return "commands"
	case "Gestures & Drop":
		return "gestures"
	case "Editing & Pickers":
		return "editing"
	case "Panels & Activity":
		return "panels"
	case "Motion":
		return "motion"
	}
	return title
}
