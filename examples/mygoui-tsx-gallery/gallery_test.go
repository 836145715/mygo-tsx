package main

import (
	"bytes"
	"context"
	"errors"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate test file")
	}
	return filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))
}

func buildGalleryUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "ui.tsx")
	out := filepath.Join(t.TempDir(), "ui.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build failed (run `npm install` first): %v\n%s", err, output)
	}
	return out
}

func waitGallery(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s; texts=%q", what, tt.Texts())
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func waitGalleryClose(t *testing.T, ins *mygotsx.Instance) {
	t.Helper()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
}

func saveGalleryPng(t *testing.T, tt *ui.Tester, name string) int {
	t.Helper()
	dir := os.Getenv("MYGO_TSX_GALLERY_EVIDENCE_DIR")
	if dir == "" {
		dir = t.TempDir()
	} else if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatalf("evidence dir: %v", err)
	}
	tt.Advance(250 * time.Millisecond)
	tt.Frame()
	img := tt.Image()
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode %s: %v", name, err)
	}
	data := buf.Bytes()
	if len(data) < 1000 || !bytes.HasPrefix(data, []byte{0x89, 'P', 'N', 'G'}) {
		t.Fatalf("screenshot %s looks invalid (%d bytes)", name, len(data))
	}
	path := filepath.Join(dir, name)
	if err := os.WriteFile(path, data, 0o644); err != nil {
		t.Fatalf("write %s: %v", name, err)
	}
	t.Logf("evidence %s: %dx%d, %d bytes (temp dir, not committed)", path, img.Bounds().Dx(), img.Bounds().Dy(), len(data))
	return len(data)
}

func galleryPixel(tt *ui.Tester, x, y int) [4]uint8 {
	c := tt.Image().RGBAAt(x, y)
	return [4]uint8{c.R, c.G, c.B, c.A}
}

func luminanceOf(px [4]uint8) int {
	return int(px[0]) + int(px[1]) + int(px[2])
}

var pageSummaries = map[string]string{
	"nav-button":         "Style a single action and respond to activation with OnClick.",
	"nav-checkbox":       "Bind a custom check mark to a boolean signal.",
	"nav-checkbox-group": "Select individual items or change all visible items together.",
	"nav-switch":         "Turn a setting on or off with a custom track and thumb.",
	"nav-toggle":         "Keep a button pressed until the next activation.",
	"nav-toggle-group":   "Combine related toggles with one keyboard entry point.",
	"nav-radio-group":    "Choose one value from a named set of options.",
	"nav-slider":         "Drag a thumb along a track to adjust a numeric value.",
	"nav-toolbar":        "Group actions and toggles into a keyboard-navigable row.",
}

func openPage(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, navLabel string) {
	t.Helper()
	if err := tt.Click(navLabel); err != nil {
		t.Fatalf("click %s: %v", navLabel, err)
	}
	summary := pageSummaries[navLabel]
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText(summary) }, "page "+navLabel)
}

func clickAccess(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, role ui.AccessRole, name string) {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("access %v %q missing; all=%v", role, name, tt.AccessAll())
	}
	tt.ClickAt(info.Bounds.Center())
	tt.Frame()
	if err := ins.Err(); err != nil {
		t.Fatalf("click access %q: %v", name, err)
	}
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
		return tt.HasExactText("mygoui-tsx Gallery") &&
			tt.HasExactText("theme: light / accent: Violet / reduce-motion: off") &&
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
		"nav-input", "nav-dialog", "nav-foundations",
	} {
		if _, ok := tt.Find(nav); !ok {
			t.Fatalf("navigation entry %q missing", nav)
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
	if onPx[0] != 0x77 || onPx[1] != 0x47 || onPx[2] != 0xff {
		t.Fatalf("checked checkbox pixel = %v, want Violet accent #7747ff", onPx)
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
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("volume: 65%") }, "slider initial")
	saveGalleryPng(t, tt, "gallery-slider-light.png")
	slider, ok := tt.AccessByRole(ui.RoleSlider, "Volume")
	if !ok {
		t.Fatalf("slider role/name missing; access=%v", tt.AccessAll())
	}
	if err := tt.Focus("Volume"); err != nil {
		t.Fatalf("Focus slider: %v", err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("volume: 66%") }, "slider Right")
	tt.Key(0, ui.KeyEnd)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("volume: 100%") }, "slider End")
	tt.Key(0, ui.KeyHome)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("volume: 0%") }, "slider Home")
	slider, _ = tt.AccessByRole(ui.RoleSlider, "Volume")
	tt.ClickAt(ui.Point{X: slider.Bounds.X + slider.Bounds.W/2, Y: slider.Bounds.Center().Y})
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("volume: 50%") }, "slider pointer press")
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
	// Placeholder navigation: non-Control pages show clear TODO/progress.
	if err := tt.Click("nav-input"); err != nil {
		t.Fatalf("click nav-input: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Progress: 9/86 Headless examples implemented; Controls (9/9) complete, remaining 12 groups are navigation placeholders.") &&
			tt.HasText("Input is listed in the mirrored mygoui Headless navigation.")
	}, "placeholder Input page")
	if !tt.HasText("TODO") {
		t.Fatalf("placeholder TODO badge missing")
	}

	// ------------------------------------------------------------------
	// Foundations page: keep the previous UIArc theme/base component
	// coverage (theme tokens, Badge, Kbd, Separator, Spinner, Button).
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
	if lightAccent[0] != 0x77 || lightAccent[1] != 0x47 || lightAccent[2] != 0xff {
		t.Fatalf("Violet accent swatch pixel = %v, want #7747ff", lightAccent)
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

	// Theme switch: dark + Blue accent + reduced motion.
	if err := tt.Click("Toggle theme"); err != nil {
		t.Fatalf("Click Toggle theme: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("theme: dark / accent: Violet / reduce-motion: off") }, "dark theme text")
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

	if err := tt.Click("Next accent"); err != nil {
		t.Fatalf("Click Next accent: %v", err)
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

	// Every Controls page mounts and reacts to the dark/Blue appearance.
	controlPages := []struct{ nav, marker string }{
		{"nav-button", "saved: no"},
		{"nav-checkbox", "checkbox: on"},
		{"nav-checkbox-group", "selection: Videos,Photos,Documents"},
		{"nav-switch", "switch: on"},
		{"nav-toggle", "toggle: on"},
		{"nav-toggle-group", "view: List"},
		{"nav-radio-group", "digest: Daily digest"},
		{"nav-slider", "volume: 50%"},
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
	// Checkbox checked box follows the Blue dark accent (#6ba3ff).
	openPage(t, tt, ins, "nav-checkbox")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("checkbox: on") }, "checkbox still on in dark")
	tt.Advance(300 * time.Millisecond)
	boxDark, ok := tt.Find("checkbox-box")
	if !ok {
		t.Fatalf("checkbox-box missing in dark")
	}
	darkPx := galleryPixel(tt, int(boxDark.X+1), int(boxDark.Center().Y))
	if darkPx[0] != 0x6b || darkPx[1] != 0xa3 || darkPx[2] != 0xff {
		t.Fatalf("dark Blue checkbox pixel = %v, want #6ba3ff", darkPx)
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
