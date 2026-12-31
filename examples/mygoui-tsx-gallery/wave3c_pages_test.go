package main

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// Wave 3C reference-parity regression tests for the Headless Inspector,
// Navigation Split View and Floating Panel pages/components.

func wave3cHasTextContaining(tt *ui.Tester, want string) bool {
	for _, text := range tt.Texts() {
		if strings.Contains(text, want) {
			return true
		}
	}
	return false
}

func TestWave3CInspectorPageParity(t *testing.T) {
	uiPath := buildLabUI(t)
	ins, tt := openLabPage(t, uiPath, "inspector")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Properties") && tt.HasExactText("Fill") &&
			wave3cHasTextContaining(tt, "100%") && tt.HasExactText("26")
	}, "inspector mount")

	canvas, ok := tt.AccessByRole(ui.RoleGroup, "Icon canvas")
	if !ok || !canvas.Focusable {
		t.Fatalf("canvas group = %+v ok=%v", canvas, ok)
	}
	splitter, ok := tt.AccessByRole(ui.RoleSplitter, "Inspector divider")
	if !ok || !splitter.Focusable {
		t.Fatalf("inspector splitter missing: %+v ok=%v", splitter, ok)
	}
	slider, ok := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
	if !ok || slider.Now != 26 || slider.Min != 0 || slider.Max != 56 {
		t.Fatalf("radius slider = %+v ok=%v", slider, ok)
	}
	hexField, ok := tt.AccessByRole(ui.RoleTextField, "Hex")
	if !ok || hexField.Value != "#6856d9" {
		t.Fatalf("hex field = %+v ok=%v", hexField, ok)
	}

	// Swatch selection updates the hex field and canvas fill.
	if err := tt.Click("Ocean"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		field, ok := tt.AccessByRole(ui.RoleTextField, "Hex")
		return ok && field.Value == "#2674cd"
	}, "inspector swatch")

	// Radius slider keyboard steps.
	if err := tt.Focus("Adjust Corner radius"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
		return ok && info.Now == 27
	}, "inspector radius right")
	tt.Key(0, ui.KeyLeft)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
		return ok && info.Now == 26
	}, "inspector radius left")

	// Divider keyboard step resizes the trailing pane.
	beforeSplit, _ := tt.AccessByRole(ui.RoleSplitter, "Inspector divider")
	if err := tt.Focus("Inspector divider"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyLeft)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleSplitter, "Inspector divider")
		return ok && info.Bounds.X < beforeSplit.Bounds.X
	}, "inspector divider left")

	// Zoom tools open the non-modal tool panel and preserve the canvas zoom.
	if err := tt.Click("Zoom tools"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Zoom")
		return ok && tt.HasExactText("50%") && tt.HasExactText("200%")
	}, "inspector zoom panel")
	if err := tt.Click("200%"); err != nil {
		t.Fatal(err)
	}
	if err := tt.Click("Done"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, still := tt.AccessByRole(ui.RoleDialog, "Zoom")
		return !still && wave3cHasTextContaining(tt, "200%")
	}, "inspector zoom applied")
	if err := tt.Click("Reset zoom"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return wave3cHasTextContaining(tt, "100%") && !tt.HasText("200%")
	}, "inspector reset zoom")

	// Hiding Properties removes the inspector controls from accessibility and
	// reopening restores them with the edited canvas state retained.
	if err := tt.Click("Properties"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
		return !ok
	}, "inspector hide")
	if err := tt.Click("Properties"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		field, fieldOK := tt.AccessByRole(ui.RoleTextField, "Hex")
		_, sliderOK := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
		return fieldOK && sliderOK && field.Value == "#2674cd"
	}, "inspector reopen")
	closeLabPage(t, ins, tt)
}

func TestWave3CNavigationSplitViewPageParity(t *testing.T) {
	uiPath := buildLabUI(t)
	ins, tt := openLabPage(t, uiPath, "navigation-split-view")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Settings sections") && tt.HasExactText("General") &&
			tt.HasExactText("Keyboard") && tt.HasExactText("Workspace name") &&
			tt.HasExactText("Studio") && tt.HasExactText("Dark appearance") &&
			tt.HasExactText("Apply")
	}, "navigation split mount")

	tree, ok := tt.AccessByRole(ui.RoleTree, "Settings sections")
	if !ok || !tree.Focusable {
		t.Fatalf("navigation tree = %+v ok=%v", tree, ok)
	}
	splitter, ok := tt.AccessByRole(ui.RoleSplitter, "Navigation divider")
	if !ok || !splitter.Focusable {
		t.Fatalf("navigation splitter missing: %+v ok=%v", splitter, ok)
	}
	if err := tt.Focus("Navigation divider"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleSplitter, "Navigation divider")
		return ok && info.Bounds.X > splitter.Bounds.X
	}, "navigation divider right")

	// Form submit -> Applied; empty workspace name shows validation.
	if err := tt.Click("Apply"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Applied") }, "navigation applied")
	field := acceptAccess(t, tt, ui.RoleTextField, "Workspace name")
	tt.ClickAt(field.Bounds.Center())
	tt.Frame()
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "Workspace name")
		return ok && info.Value == "" && info.Focused
	}, "navigation clear workspace name")
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasExactText("Applied")
	}, "navigation edit resets applied")
	if err := tt.Click("Apply"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Enter a workspace name.")
	}, "navigation validation")
	field = acceptAccess(t, tt, ui.RoleTextField, "Workspace name")
	tt.ClickAt(field.Bounds.Center())
	tt.Frame()
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("Acme")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Acme") && !tt.HasExactText("Enter a workspace name.")
	}, "navigation valid name")
	if err := tt.Click("Apply"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Applied") && !tt.HasExactText("Enter a workspace name.")
	}, "navigation reapplied")

	// Dark appearance switches the local themed scope.
	before, ok := tt.AccessByRole(ui.RoleCheckBox, "Dark appearance")
	if !ok {
		t.Fatalf("dark appearance checkbox missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Dark appearance"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		after, ok := tt.AccessByRole(ui.RoleCheckBox, "Dark appearance")
		return ok && after.Checked != before.Checked
	}, "navigation appearance toggle")

	// Sidebar selection swaps detail and retains the tree.
	if err := tt.Click("Keyboard"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Toggle appearance") && tt.HasExactText("Reset shortcut") &&
			!tt.HasText("Workspace name")
	}, "navigation keyboard detail")
	if err := tt.Click("Reset shortcut"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Record shortcut") || !tt.HasExactText("Ctrl+Shift+D")
	}, "navigation reset shortcut")
	if err := tt.Click("General"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Workspace name") && tt.HasExactText("Apply")
	}, "navigation general detail")
	closeLabPage(t, ins, tt)
}

func TestWave3CNavigationSplitViewCompactDrawer(t *testing.T) {
	uiPath := buildLabUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "lab-navigation-compact",
		Props: map[string]any{"page": "navigation-split-view"},
	})
	if err != nil {
		t.Fatalf("Load compact lab page: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 380, 420)
	t.Cleanup(func() { tt.Close() })
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Settings") && tt.HasExactText("Workspace name") && tt.HasExactText("Apply")
	}, "compact navigation mount")
	if _, ok := tt.AccessByRole(ui.RoleTree, "Settings sections"); ok {
		t.Fatalf("compact split view should keep the sidebar out of the inline tree")
	}
	if err := tt.Click("Settings"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, dialog := tt.AccessByRole(ui.RoleDialog, "Navigation")
		_, tree := tt.AccessByRole(ui.RoleTree, "Settings sections")
		return dialog && tree
	}, "compact drawer open")
	if err := tt.Click("Keyboard"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, dialog := tt.AccessByRole(ui.RoleDialog, "Navigation")
		return !dialog && tt.HasExactText("Toggle appearance")
	}, "compact drawer select page")
	if err := tt.Click("Settings"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, dialog := tt.AccessByRole(ui.RoleDialog, "Navigation")
		return dialog
	}, "compact drawer reopen")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, dialog := tt.AccessByRole(ui.RoleDialog, "Navigation")
		return !dialog
	}, "compact drawer escape")
	closeLabPage(t, ins, tt)
}

func TestWave3CFloatingPanelPageParity(t *testing.T) {
	uiPath := buildLabUI(t)
	ins, tt := openLabPage(t, uiPath, "floating-panel")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("View options") }, "floating mount")
	trigger, ok := tt.AccessByRole(ui.RoleButton, "View options")
	if !ok || trigger.Expanded {
		t.Fatalf("floating trigger = %+v ok=%v", trigger, ok)
	}
	if err := tt.Click("View options"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return ok && info.Bounds.W == 264 && info.Bounds.H == 184
	}, "floating open")

	// Non-modal: pressing outside keeps the panel open.
	tt.ClickAt(ui.Point{X: 10, Y: 400})
	tt.Frame()
	if _, ok := tt.AccessByRole(ui.RoleDialog, "Canvas"); !ok {
		t.Fatalf("outside press should not dismiss a non-modal floating panel")
	}

	if err := tt.Focus("Move panel"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	tt.Key(0, ui.KeyDown)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return ok && info.Bounds.X == 88 && info.Bounds.Y == 128
	}, "floating move keys")
	if err := tt.Focus("Resize panel"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return ok && info.Bounds.W == 272
	}, "floating resize key")

	// Pointer drag moves the panel; Escape cancels an active drag, then a
	// further Escape dismisses the dialog.
	handle, ok := tt.Find("Move panel")
	if !ok {
		t.Fatalf("move panel handle not found")
	}
	start := handle.Center()
	tt.Press(start, 0)
	tt.MoveTo(ui.Point{X: start.X + 24, Y: start.Y + 12})
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return ok && info.Bounds.X == 112 && info.Bounds.Y == 140
	}, "floating pointer drag")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return ok && info.Bounds.X == 88 && info.Bounds.Y == 128
	}, "floating escape cancels drag")
	if err := tt.Click("Done"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return !ok
	}, "floating done close")
	if err := tt.Click("View options"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return ok
	}, "floating reopen")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		return !ok
	}, "floating escape close")
	closeLabPage(t, ins, tt)
}
