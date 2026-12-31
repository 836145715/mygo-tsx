package main

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

// Headless evidence for the Wave 3 Overlay adaptation: measured popup panels,
// reference geometry, keyboard/focus, hover timing, filters and swipe.
func TestOverlayParityEvidence(t *testing.T) {
	uiPath := buildLabUI(t)
	settle := func(tt *ui.Tester) {
		tt.Advance(600 * time.Millisecond)
		tt.Frame()
	}

	t.Run("select-overlay", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "select")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Weekly") }, "select mount")
		trigger, ok := tt.Find("Email digest")
		if !ok || trigger.H < 43 || trigger.H > 45 || trigger.W < 139 {
			t.Fatalf("select trigger geometry=%+v ok=%v, want minH44 minW140", trigger, ok)
		}
		if err := tt.Focus("Email digest"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Email digest")
			return ok
		}, "select ArrowDown open")
		settle(tt)
		list, _ := tt.AccessByRole(ui.RoleList, "Email digest")
		if list.Bounds.W < trigger.W-1 || list.Bounds.W > trigger.W+1 {
			t.Fatalf("select matchWidth list=%+v trigger=%+v", list.Bounds, trigger)
		}
		option, ok := tt.AccessByRole(ui.RoleListItem, "Daily")
		if !ok || option.Bounds.H < 35 || option.Bounds.H > 37 {
			t.Fatalf("select option geometry=%+v ok=%v, want minH36", option.Bounds, ok)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Email digest")
			return !ok && tt.Focused("Email digest")
		}, "select Escape closes and restores focus")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Email digest")
			return ok
		}, "select reopen for typeahead")
		tt.Key(0, ui.KeyM)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Monthly") }, "select typeahead focuses Monthly")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Monthly") }, "select typeahead Enter")
		closeLabPage(t, ins, tt)
	})

	t.Run("multi-select-chips", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "multi-select")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("selected: Photos") && tt.HasExactText("Media")
		}, "multi-select mount")
		if err := tt.Click("Media"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Media")
			return ok
		}, "multi-select open")
		if err := tt.Click("Videos"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Photos,Videos") }, "multi-select toggle Videos")
		if err := tt.Click("Documents"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("selected: Photos,Videos,Documents") && tt.HasExactText("+1")
		}, "multi-select +N chip")
		if err := tt.Click("Remove Photos"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Videos,Documents") }, "multi-select remove chip")
		if err := tt.Click("Clear selection"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: (none)") }, "multi-select clear")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Media")
			return !ok
		}, "multi-select Escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("combobox-shell", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "combobox")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: (empty)")
		}, "combobox mount")
		if err := tt.Focus("Framework"); err != nil {
			t.Fatal(err)
		}
		tt.Type("sv")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: sv") && tt.HasExactText("Svelte")
		}, "combobox filtered")
		settle(tt)
		option, ok := tt.AccessByRole(ui.RoleListItem, "Svelte")
		if !ok || option.Bounds.H < 35 || option.Bounds.H > 37 {
			t.Fatalf("combobox option geometry=%+v ok=%v, want minH36", option.Bounds, ok)
		}
		if err := tt.Click("Clear"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: (empty)")
		}, "combobox clear")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Framework")
			return !ok
		}, "combobox Escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("tooltip-hover-inverse", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tooltip")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: no") }, "tooltip mount")
		if _, ok := tt.AccessByRole(ui.RoleTooltip, "Add to reading list"); ok {
			t.Fatalf("tooltip should start hidden")
		}
		if err := tt.Hover("Save"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Add to reading list")
		}, "tooltip hover open after 600ms delay")
		if _, ok := tt.AccessByRole(ui.RoleTooltip, "Add to reading list"); !ok {
			t.Fatalf("tooltip role missing; access=%v", tt.AccessAll())
		}
		tt.MoveTo(ui.Point{X: 560, Y: 380})
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("Add to reading list") }, "tooltip hover close")
		if err := tt.Click("Save"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("saved: yes") && tt.HasExactText("Saved") }, "tooltip toggle saved")
		if err := tt.Hover("Saved"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Remove from reading list")
		}, "tooltip resolved hint updates")
		closeLabPage(t, ins, tt)
	})

	t.Run("hover-card-delay", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "preview-card")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "preview-card mount")
		if err := tt.Hover("Preview plan"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("preview: open") && tt.HasExactText("Pro plan")
		}, "preview-card hover open")
		tt.MoveTo(ui.Point{X: 560, Y: 380})
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "preview-card hover close")
		closeLabPage(t, ins, tt)
	})

	t.Run("popconfirm-autofocus", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/popconfirm")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("popconfirm: none") }, "popconfirm mount")
		if err := tt.Click("Delete draft"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Delete draft?")
			return ok && tt.Focused("Cancel")
		}, "popconfirm destructive focuses Cancel")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Delete draft?")
			return !ok
		}, "popconfirm Escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("dialog-structured-geometry", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "dialog")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("dialog: closed / project: Northwind") }, "dialog mount")
		if err := tt.Click("Rename project"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename project")
			return ok && tt.HasExactText("Project name")
		}, "dialog open")
		settle(tt)
		dialog, _ := tt.AccessByRole(ui.RoleDialog, "Rename project")
		if dialog.Bounds.W < 439 || dialog.Bounds.W > 441 {
			t.Fatalf("dialog width=%v, want 440", dialog.Bounds.W)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Save"); !ok {
			t.Fatalf("dialog footer Save action missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Close"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("dialog: closed / project: Northwind") }, "dialog close button")
		closeLabPage(t, ins, tt)
	})

	t.Run("menu-geometry-and-focus", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/dropdown-menu")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("menu: closed / action: none")
		}, "dropdown mount")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
			return ok && tt.Focused("Duplicate")
		}, "dropdown open/focus")
		settle(tt)
		row, ok := tt.AccessByRole(ui.RoleMenuItem, "Duplicate")
		if !ok || row.Bounds.H < 33 || row.Bounds.H > 35 {
			t.Fatalf("menu row geometry=%+v ok=%v, want minH34", row.Bounds, ok)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
			return !ok && tt.Focused("Actions")
		}, "dropdown Escape restores trigger focus")
		closeLabPage(t, ins, tt)
	})

	t.Run("notification-filters-and-actions", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "notification-center")
		tt.Resize(600, 760)
		tt.Frame()
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("unread: 2") }, "notification mount")
		if err := tt.Click("Notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deploy finished") && tt.HasExactText("2 unread") && tt.HasExactText("1 read")
		}, "notification open")
		settle(tt)
		panel, ok := tt.AccessByRole(ui.RoleDialog, "Notifications")
		if !ok || panel.Bounds.W < 379 || panel.Bounds.W > 381 {
			t.Fatalf("notification panel=%+v ok=%v, want width 380", panel.Bounds, ok)
		}
		if err := tt.Click("Unread"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deploy finished") && !tt.HasExactText("Token rotated")
		}, "notification Unread filter")
		if err := tt.Click("Mark read Deploy finished"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 1") && !tt.HasExactText("Deploy finished") && tt.HasExactText("New comment")
		}, "notification mark read filters row")
		if err := tt.Click("Mark read New comment"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 0") && tt.HasExactText("Nothing unread") && tt.HasExactText("View all")
		}, "notification empty unread state")
		if err := tt.Click("View all"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Token rotated") && tt.HasExactText("3 read")
		}, "notification View all")
		if err := tt.Click("Clear read"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Token rotated") && tt.HasExactText("All clear") && !tt.HasExactText("3 read")
		}, "notification clear read")
		closeLabPage(t, ins, tt)
	})

	t.Run("filter-toolbar-popover", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:filter-toolbar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=status")
		}, "filter toolbar mount")
		if err := tt.Click("Add filter"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Status")
			return ok
		}, "filter popover open")
		if err := tt.Click("Status"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Back to fields")
			return ok
		}, "filter popover drill-in")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Back to fields")
			return !ok && tt.Focused("Add filter")
		}, "filter popover Escape restores trigger")
		closeLabPage(t, ins, tt)
	})

	t.Run("toast-card-close-and-swipe", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "toast-stack")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 3") && tt.HasExactText("Changes saved") && tt.HasExactText("Link copied")
		}, "toast stack mount")
		if err := tt.Hover("Link copied"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Undo")
			return ok && info.Bounds.H >= 20
		}, "toast deck expands on hover")
		if err := tt.Click("Undo"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 2") && !tt.HasExactText("Changes saved")
		}, "toast action dismisses card")
		if err := tt.Hover("Link copied"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Dismiss Sync paused")
			return ok && info.Bounds.H >= 20
		}, "toast deck expands again after dismissal")
		if err := tt.Click("Dismiss Sync paused"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 1") && !tt.HasExactText("Sync paused")
		}, "toast close button")
		card, ok := tt.Find("Link copied")
		if !ok {
			t.Fatalf("newest toast title missing")
		}
		start := ui.Point{X: card.Center().X, Y: card.Center().Y}
		tt.Drag(start, ui.Point{X: start.X + 200, Y: start.Y})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 0") && !tt.HasExactText("Link copied")
		}, "toast swipe dismiss")
		closeLabPage(t, ins, tt)
	})
}
