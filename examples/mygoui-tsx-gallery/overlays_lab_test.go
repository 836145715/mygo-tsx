package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestOverlayComponentLabPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("command-palette", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "command-palette")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("palette: closed / last: none") }, "command palette mount")
		if err := tt.Click("Open command palette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return ok && tt.Focused("Search commands")
		}, "command palette open/focus")
		tt.Type("theme")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Toggle theme") && !tt.HasExactText("New file")
		}, "command palette filter")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("palette: closed / last: toggle-theme")
		}, "command palette enter select")
		if err := tt.Click("Open command palette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Recent") && tt.HasExactText("Ctrl T") && tt.Focused("Search commands")
		}, "command palette recent + shortcut")
		tt.Key(0, ui.KeyDown)
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("palette: closed / last: new-file")
		}, "command palette arrow select")
		if err := tt.Click("Open command palette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return ok
		}, "command palette reopen")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return !ok
		}, "command palette escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("command-menu", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "command-menu")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menu: closed / last: none") }, "command menu mount")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Command menu")
			return ok && tt.Focused("Filter commands")
		}, "command menu open/focus")
		tt.Type("dup")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Duplicate") && !tt.HasExactText("Rename")
		}, "command menu filter")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menu: closed / last: duplicate") }, "command menu enter")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Command menu")
			return ok && tt.Focused("Filter commands")
		}, "command menu reopen")
		tt.Key(0, ui.KeyDown)
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menu: closed / last: rename") }, "command menu arrow")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Command menu")
			return ok
		}, "command menu reopen escape")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Command menu")
			return !ok
		}, "command menu escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("command-scope", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "command-scope")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("scopes: Workspace | Workspace / Files")
		}, "command scope mount")
		if err := tt.Click("Open scoped palette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Scoped commands")
			return ok && tt.HasExactText("Workspace / Files") && tt.HasExactText("Rename file")
		}, "command scope open")
		tt.Type("rename")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Rename file") && !tt.HasExactText("New workspace")
		}, "command scope filter")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("palette: closed / last: file-rename")
		}, "command scope select")
		if err := tt.Click("Open scoped palette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Scoped commands")
			return ok
		}, "command scope reopen")
		tt.Type("new workspace")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("palette: closed / last: ws-new")
		}, "command scope root select")
		closeLabPage(t, ins, tt)
	})

	t.Run("context-actions", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "context-actions")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("context: none / menu: closed")
		}, "context actions mount")
		if err := tt.RightClick("Right-click the card"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "File actions")
			return ok && tt.Focused("Copy link")
		}, "context actions open/focus first")
		if info, ok := tt.AccessByRole(ui.RoleMenuItem, "Archive"); !ok || !info.Disabled {
			t.Fatalf("Archive should be disabled: %+v ok=%v", info, ok)
		}
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Duplicate") }, "context actions down")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Delete") }, "context actions skip disabled")
		tt.Key(0, ui.KeyUp)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Duplicate") }, "context actions up")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "File actions")
			return !ok && tt.HasExactText("context: duplicate / menu: closed")
		}, "context actions enter select")
		if err := tt.Focus("Right-click the card"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "File actions")
			return ok && tt.Focused("Copy link")
		}, "context actions keyboard open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "File actions")
			return !ok && tt.Focused("Right-click the card")
		}, "context actions escape close/focus")
		closeLabPage(t, ins, tt)
	})

	t.Run("floating-panel", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "floating-panel")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("View options") }, "floating panel mount")
		if _, ok := tt.AccessByRole(ui.RoleDialog, "Canvas"); ok {
			t.Fatalf("floating panel should start closed")
		}
		if err := tt.Click("View options"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return ok && tt.HasExactText("Show grid") && tt.HasExactText("Show guides") && tt.HasExactText("Done")
		}, "floating panel open")
		if err := tt.Focus("Move panel"); err != nil {
			t.Fatal(err)
		}
		before, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
		if !ok {
			t.Fatalf("floating dialog missing")
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return ok && info.Bounds.X == before.Bounds.X+8 && info.Bounds.Y == before.Bounds.Y
		}, "floating panel right")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return ok && info.Bounds.X == before.Bounds.X+8 && info.Bounds.Y == before.Bounds.Y+8
		}, "floating panel down")
		if err := tt.Focus("Resize panel"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return ok && info.Bounds.W == before.Bounds.W+8
		}, "floating panel resize")
		if err := tt.Click("Done"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return !ok
		}, "floating panel close")
		if err := tt.Click("View options"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return ok
		}, "floating panel reopen")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Canvas")
			return !ok
		}, "floating panel escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("quick-preview", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "quick-preview")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "quick preview mount")
		if err := tt.Click("Preview note"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Release notes")
			return ok && tt.HasExactText("Draft 0.6 ships the new overlay family with grouped commands.")
		}, "quick preview open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Release notes")
			return !ok && tt.HasExactText("preview: closed")
		}, "quick preview escape")
		if err := tt.Click("Preview note"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Release notes")
			return ok
		}, "quick preview reopen")
		if err := tt.Click("Close preview"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "quick preview close button")
		if err := tt.Click("Preview note"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Release notes")
			return ok
		}, "quick preview reopen outside")
		tt.ClickAt(ui.Point{X: 580, Y: 380})
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "quick preview outside click")
		closeLabPage(t, ins, tt)
	})

	t.Run("task-center", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "task-center")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tasks: 3 / panel: closed / build: running")
		}, "task center mount")
		if err := tt.Click("Tasks"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Background tasks")
			return ok && tt.HasExactText("Build pipeline") && tt.HasExactText("62%")
		}, "task center open")
		if _, ok := tt.AccessByRole(ui.RoleList, "Background tasks"); !ok {
			t.Fatalf("task center list missing; access=%v", tt.AccessAll())
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Background tasks")
			return !ok && tt.HasExactText("tasks: 3 / panel: closed / build: running")
		}, "task center escape")
		if err := tt.Click("Complete build"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tasks: 3 / panel: closed / build: done")
		}, "task center complete")
		if err := tt.Click("Tasks"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Background tasks")
			return ok && tt.HasExactText("100%") && tt.HasExactText("Build complete")
		}, "task center reactive row")
		if err := tt.Click("Close tasks"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tasks: 3 / panel: closed / build: done") }, "task center close")
		if err := tt.Click("Reset tasks"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tasks: 3 / panel: closed / build: running")
		}, "task center reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("bottom-sheet", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "bottom-sheet")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("sheet: closed") }, "bottom sheet mount")
		if err := tt.Click("Open bottom sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
			return ok && tt.HasExactText("Link: studio.local/p/42")
		}, "bottom sheet open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
			return !ok && tt.HasExactText("sheet: closed")
		}, "bottom sheet escape")
		if err := tt.Click("Open bottom sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
			return ok
		}, "bottom sheet reopen")
		if err := tt.Click("Close sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("sheet: closed") }, "bottom sheet close button")
		closeLabPage(t, ins, tt)
	})

	t.Run("action-sheet", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "action-sheet")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("action: none / sheet: closed")
		}, "action sheet mount")
		if err := tt.Click("Open action sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Playlist options")
			return ok && tt.HasExactText("Share link")
		}, "action sheet open")
		if info, ok := tt.AccessByRole(ui.RoleButton, "Archive"); !ok || !info.Disabled {
			t.Fatalf("Archive should be disabled: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Duplicate"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("action: duplicate / sheet: closed")
		}, "action sheet select")
		if err := tt.Click("Open action sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Playlist options")
			return ok
		}, "action sheet reopen cancel")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("action: cancelled / sheet: closed")
		}, "action sheet cancel")
		if err := tt.Click("Open action sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Playlist options")
			return ok
		}, "action sheet reopen escape")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Playlist options")
			return !ok && tt.HasExactText("action: cancelled / sheet: closed")
		}, "action sheet escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-sheet", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/sheet")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("sheet: closed") }, "uiarc sheet mount")
		if err := tt.Click("Open sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
			return ok && tt.HasExactText("Link: studio.local/p/42")
		}, "uiarc sheet open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
			return !ok && tt.HasExactText("sheet: closed")
		}, "uiarc sheet escape")
		if err := tt.Click("Open sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Share playlist")
			return ok
		}, "uiarc sheet reopen")
		if err := tt.Click("Close sheet"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("sheet: closed") }, "uiarc sheet close")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-popconfirm", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/popconfirm")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("popconfirm: none") }, "popconfirm mount")
		// Reference Popconfirm is an unnamed role=popup bubble whose title is a
		// heading (not a named role=dialog).
		popconfirmOpen := func() bool {
			_, popup := tt.AccessByRole(ui.RolePopup, "")
			_, heading := tt.AccessByRole(ui.RoleHeading, "Delete draft?")
			return popup && heading
		}
		if err := tt.Click("Delete draft"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return popconfirmOpen() && tt.HasExactText("This cannot be undone.")
		}, "popconfirm open")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !popconfirmOpen() && tt.HasExactText("popconfirm: cancelled")
		}, "popconfirm cancel")
		if err := tt.Click("Delete draft"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return popconfirmOpen()
		}, "popconfirm reopen confirm")
		if err := tt.Click("Delete"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !popconfirmOpen() && tt.HasExactText("popconfirm: confirmed")
		}, "popconfirm confirm")
		if err := tt.Click("Delete draft"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return popconfirmOpen()
		}, "popconfirm reopen escape")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			return !popconfirmOpen()
		}, "popconfirm escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-dropdown-menu", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/dropdown-menu")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("menu: closed / action: none")
		}, "dropdown mount")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		// Reference opens menus with focus on the menu panel; the first
		// ArrowDown moves to the first enabled item (Duplicate).
		waitGallery(t, tt, ins, func() bool {
			menu, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
			return ok && menu.Focused
		}, "dropdown open/focus")
		if info, ok := tt.AccessByRole(ui.RoleMenuItem, "Archive"); !ok || !info.Disabled {
			t.Fatalf("Archive should be disabled: %+v ok=%v", info, ok)
		}
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Duplicate") }, "dropdown down")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Rename") }, "dropdown down rename")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
			return !ok && tt.HasExactText("menu: closed / action: rename")
		}, "dropdown select")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
			return ok
		}, "dropdown reopen escape")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "Actions")
			return !ok
		}, "dropdown escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-split-button", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/split-button")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("saves: 0 / last: none / menu: closed")
		}, "split button mount")
		if err := tt.Click("Save"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("saves: 1 / last: none / menu: closed")
		}, "split button primary")
		if err := tt.Click("More save options"); err != nil {
			t.Fatal(err)
		}
		// Reference opens split-button menus with focus on the menu panel;
		// ArrowDown moves through the enabled items from the first one.
		waitGallery(t, tt, ins, func() bool {
			menu, ok := tt.AccessByRole(ui.RoleMenu, "More save options")
			return ok && menu.Focused
		}, "split button menu open")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Save as draft") }, "split button down")
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Save a copy") }, "split button down copy")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "More save options")
			return !ok && tt.HasExactText("saves: 1 / last: copy / menu: closed")
		}, "split button select")
		if err := tt.Click("More save options"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "More save options")
			return ok
		}, "split button reopen escape")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenu, "More save options")
			return !ok
		}, "split button escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-command-palette", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/command-palette")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Open local CommandPalette")
		}, "uiarc command palette mount")
		if err := tt.Click("Open local CommandPalette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return ok && tt.Focused("Search commands")
		}, "uiarc command palette open/focus")
		tt.Type("invite")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Invite teammate") && !tt.HasExactText("New project")
		}, "uiarc command palette filter")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return !ok
		}, "uiarc command palette select closes")
		if err := tt.Click("Open local CommandPalette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return ok && tt.Focused("Search commands")
		}, "uiarc command palette reopen")
		tt.Type("zzz")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("No commands") }, "uiarc command palette empty")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Command palette")
			return !ok
		}, "uiarc command palette escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-flyout", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/flyout")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("flyout: closed") }, "flyout mount")
		if err := tt.Click("Open flyout"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Inspector")
			return ok && tt.HasExactText("Layer: Hero banner") && tt.HasExactText("Panel details appear here.")
		}, "flyout open")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Inspector")
			return !ok && tt.HasExactText("flyout: closed")
		}, "flyout escape")
		if err := tt.Click("Open flyout"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Inspector")
			return ok
		}, "flyout reopen")
		if err := tt.Click("Close"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Inspector")
			return !ok && tt.HasExactText("flyout: closed")
		}, "flyout close button")
		closeLabPage(t, ins, tt)
	})
}
