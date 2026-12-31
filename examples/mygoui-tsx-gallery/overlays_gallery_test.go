package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestGalleryOverlayWavePages(t *testing.T) {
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
	}, "overlay gallery mount")

	// Headless Commands & Search page through the sidebar filter.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Command Palette")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-command-palette")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered Command Palette")
	if err := tt.Click("nav-command-palette"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Search and run grouped commands with keyboard navigation.") &&
			tt.HasExactText("palette: closed / last: none")
	}, "Headless Command Palette page")
	if err := tt.Click("Open command palette"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
		return ok
	}, "gallery Headless command palette open")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
		return !ok
	}, "gallery Headless command palette escape")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "Headless filter cleared")

	// Headless Panels & Activity page.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Bottom Sheet")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-bottom-sheet")
		return item
	}, "filtered Bottom Sheet")
	if err := tt.Click("nav-bottom-sheet"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Open a modal sheet anchored to the bottom edge.") &&
			tt.HasExactText("sheet: closed")
	}, "Headless Bottom Sheet page")
	if err := tt.Click("Open bottom sheet"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
		return ok
	}, "gallery bottom sheet open")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
		return !ok
	}, "gallery bottom sheet escape")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "Headless filter cleared after bottom sheet")

	// UIArc-only pages live in pages/uiarc and resolve through UIARC_MODULE_MAP.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset")
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Command palette")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-command-palette")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered UIArc command palette")
	if err := tt.Click("nav-command-palette"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Search grouped commands in a styled modal palette.") &&
			tt.HasExactText("Open local CommandPalette") &&
			tt.HasText("Or press Cmd+K anywhere for Gallery's global palette.")
	}, "UIArc Command palette page")
	if err := tt.Click("Open local CommandPalette"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
		return ok
	}, "gallery UIArc command palette open")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
		return !ok
	}, "gallery UIArc command palette escape")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "UIArc filter cleared")

	if err := tt.Focus("Filter components"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Flyout")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-flyout")
		return item
	}, "filtered UIArc flyout")
	if err := tt.Click("nav-flyout"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Open a styled anchored flyout panel with rich content.") &&
			tt.HasExactText("flyout: closed")
	}, "UIArc Flyout page")
	if err := tt.Click("Open flyout"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Inspector")
		return ok
	}, "gallery flyout open")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Inspector")
		return !ok
	}, "gallery flyout escape")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "UIArc filter cleared after flyout")
}
