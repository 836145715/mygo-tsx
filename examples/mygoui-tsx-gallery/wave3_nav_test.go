package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestGalleryWave3NavRoutes(t *testing.T) {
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
	}, "wave3 gallery mount")

	headlessPages := []struct{ id, title, summary string }{
		{"workspace", "Workspace", "Read messages, swipe to archive and undo changes across the mailbox."},
		{"split-pane", "Split Pane", "Drag the divider or use keyboard steps to resize two panes."},
		{"resizable-group", "Resizable Group", "Resize three adjacent panes with draggable, keyboard-accessible separators."},
		{"sidebar", "Sidebar", "Navigate grouped entries with selection, collapse and a compact rail mode."},
		{"inspector", "Inspector", "Pan and zoom the canvas, pick a fill and drag the radius control. Hide and reopen Properties to resume editing."},
		{"navigation-split-view", "Navigation Split View", "Edit a workspace name, switch appearance and record a shortcut. Settings sections move into a drawer on narrow screens."},
		{"title-bar", "Title Bar", "Compose interactive controls inside a draggable window header. This embedded preview ignores host gestures."},
		{"navigation-stack", "Navigation Stack", "Push linked pages onto a history stack and navigate back with one action."},
		{"document-tabs", "Document Tabs", "Select, close, add and overflow document tabs in a workspace editor strip."},
		{"breadcrumb", "Breadcrumb", "Show a clickable trail with current and disabled entries for hierarchical navigation."},
		{"keyboard-hint", "Keyboard Hint", "Display shortcut hints as scannable keycaps paired with actions."},
		{"find-bar", "Find Bar", "Search text with live match counts, next/previous cycling and close."},
	}
	for _, page := range headlessPages {
		if err := tt.Focus("Filter Headless"); err != nil {
			t.Fatalf("focus Headless filter: %v", err)
		}
		tt.Type(page.title)
		waitGallery(t, tt, ins, func() bool {
			_, item := tt.Find("nav-" + page.id)
			_, button := tt.Find("nav-button")
			return item && !button
		}, "filtered Headless "+page.id)
		if err := tt.Click("nav-" + page.id); err != nil {
			t.Fatalf("click nav-%s: %v", page.id, err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText(page.summary) && !tt.HasText("This page is a TODO placeholder")
		}, "Headless page "+page.id)
		if err := tt.Click("Clear filter"); err != nil {
			t.Fatalf("clear Headless filter after %s: %v", page.id, err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.Find("nav-button")
			return ok
		}, "Headless filter cleared after "+page.id)
	}

	// Real Headless workspace interaction through the gallery shell.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Workspace")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-workspace")
		_, button := tt.Find("nav-button")
		return ok && !button
	}, "filtered Workspace")
	if err := tt.Click("nav-workspace"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Inbox") && tt.HasExactText("Archive") &&
			tt.HasExactText("Review the release notes") && tt.HasExactText("Mail")
	}, "gallery Workspace page")
	if err := tt.Click("Folders"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasExactText("Sent")
	}, "gallery Workspace toggle")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "Headless filter cleared after workspace")

	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset for wave3 routes")
	uiarcPages := []struct{ id, title, summary string }{
		{"breadcrumb", "Breadcrumb", "Reactive navigation trail with chevron separators and Medium active segment."},
		{"pagination", "Pagination", "Ellipsis-folding page bar driven by PaginationState with keyboard navigation and compact variant."},
		{"steps", "Steps", "Horizontal and vertical multi-step wizard indicator with completed checkmarks, current ring, and error states."},
		{"document-tabs", "Document tabs", "IDE-style reorderable document tab strip built on beta.13 TabsBase with close buttons, dirty dots, pinned tabs, and + button."},
		{"title-bar", "Title bar & Window", "Draggable native-integrated TitleBar clearing macOS traffic lights via Context.TitleBar plus WindowOptions & ApplyWindowTheme."},
		{"scaffold", "Scaffold", "Full desktop shell uniting TitleBar, collapsible Sidebar, main Content, optional right Inspector, and StatusBar."},
		{"sidebar", "Sidebar", "Neutral navigation sidebar with collapsible SidebarSectionWith counts, search header, and keyboard type-ahead."},
		{"split-pane", "Split pane", "Resizable split container with centered 4×32px pill hover grip, Limits clamping, and Collapsed animation."},
		{"toolbar-and-status-bar", "Toolbar & Status bar", "Keyboard FocusGroup Toolbar that preserves button borders, paired with bottom StatusBar, Separator, and ZStack."},
		{"theme-and-utilities", "Theme & Utilities", "KitProvider, ThemeScope, ThemeSwitch, Oklab Tokens/Palette/NeutralScale, MotionTokens, Resource, Debounce, BindShortcut, and BackDrag."},
		{"blocks-and-chrome", "Blocks & Chrome", "Ready-made composition blocks: StatCard, PropertyList, KeyValue, PageHeader, SettingsSection, SettingsShell, MasterDetail, and ConfirmFlow."},
	}
	for _, page := range uiarcPages {
		if err := tt.Focus("Filter components"); err != nil {
			t.Fatalf("focus UIArc filter: %v", err)
		}
		tt.Type(page.title)
		waitGallery(t, tt, ins, func() bool {
			_, item := tt.Find("nav-" + page.id)
			_, button := tt.Find("nav-button")
			return item && !button
		}, "filtered UIArc "+page.id)
		if err := tt.Click("nav-" + page.id); err != nil {
			t.Fatalf("click UIArc nav-%s: %v", page.id, err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText(page.summary) && !tt.HasText("This page is a TODO placeholder")
		}, "UIArc page "+page.id)
		if err := tt.Click("Clear filter"); err != nil {
			t.Fatalf("clear UIArc filter after %s: %v", page.id, err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.Find("nav-button")
			return ok
		}, "UIArc filter cleared after "+page.id)
	}
}

func TestComponentLabWave3NavPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("workspace", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "workspace")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Mail") && tt.HasExactText("Folders") &&
				tt.HasExactText("Inbox") && tt.HasExactText("Sent") &&
				tt.HasExactText("Archive") && tt.HasExactText("Review the release notes")
		}, "workspace mount")
		if err := tt.Click("Sent"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Shared the prototype") &&
				tt.HasExactText("The new build is ready for your team to try.")
		}, "workspace folder switch")
		if err := tt.Click("Inbox"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Review the release notes")
		}, "workspace folder back")
		if err := tt.Click("Folders"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Sent")
		}, "workspace sidebar off")
		if err := tt.Click("Folders"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Sent")
		}, "workspace sidebar on")
		if err := tt.Click("Details"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Could you check the migration steps before we publish on Friday?")
		}, "workspace inspector off")
		if err := tt.Click("Details"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Could you check the migration steps before we publish on Friday?")
		}, "workspace inspector on")
		closeLabPage(t, ins, tt)
	})

	t.Run("split-pane", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "split-pane")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("split: 200px") }, "split mount")
		if err := tt.Click("Grow first pane"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("split: 220px") }, "split grow")
		if err := tt.Click("Shrink first pane"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("split: 200px") }, "split shrink")
		if _, ok := tt.AccessByRole(ui.RoleSplitter, "Split preview"); !ok {
			t.Fatalf("split splitter role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("resizable-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "resizable-group")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("widths: 160/160/160") }, "resizable group mount")
		if _, ok := tt.AccessByRole(ui.RoleSeparator, "Resize panes"); !ok {
			t.Fatalf("resizable separator role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("sidebar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "sidebar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("sidebar: inbox / collapsed: no")
		}, "sidebar mount")
		if err := tt.Click("Drafts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("sidebar: drafts / collapsed: no")
		}, "sidebar selection")
		if err := tt.Click("Collapse sidebar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("sidebar: drafts / collapsed: yes")
		}, "sidebar collapse")
		closeLabPage(t, ins, tt)
	})

	t.Run("inspector", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "inspector")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Properties") && tt.HasExactText("Fill") &&
				hasAnyTextContaining(tt, "100%") && tt.HasExactText("26")
		}, "inspector mount")
		if err := tt.Click("Properties"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
			return !ok
		}, "inspector hide properties")
		if err := tt.Click("Properties"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleSlider, "Adjust Corner radius")
			return ok
		}, "inspector reopen properties")
		closeLabPage(t, ins, tt)
	})

	t.Run("navigation-split-view", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "navigation-split-view")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Settings sections") && tt.HasExactText("General") &&
				tt.HasExactText("Keyboard") && tt.HasExactText("Workspace name") &&
				tt.HasExactText("Studio") && tt.HasExactText("Dark appearance") &&
				tt.HasExactText("Apply")
		}, "navigation split mount")
		if err := tt.Click("Keyboard"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Toggle appearance") && tt.HasExactText("Reset shortcut") &&
				!tt.HasText("Workspace name")
		}, "navigation split keyboard detail")
		if err := tt.Click("General"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Workspace name") && tt.HasExactText("Apply")
		}, "navigation split general detail")
		closeLabPage(t, ins, tt)
	})

	t.Run("title-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "title-bar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Document tools") && tt.HasExactText("Draft") && tt.HasExactText("Pinned")
		}, "title bar mount")
		if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Pinned"); !ok || info.Checked {
			t.Fatalf("pinned initial: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Pinned"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Pinned")
			return ok && info.Checked
		}, "title bar pinned")
		closeLabPage(t, ins, tt)
	})

	t.Run("navigation-stack", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "navigation-stack")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("stack: home") }, "navigation stack mount")
		if err := tt.Click("Details"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("stack: details") }, "navigation stack push")
		if err := tt.Click("Back"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("stack: home") }, "navigation stack back")
		closeLabPage(t, ins, tt)
	})

	t.Run("document-tabs", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "document-tabs")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("document-tabs: app / 4 open")
		}, "document tabs mount")
		if err := tt.Click("Theme.ts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("document-tabs: theme / 4 open")
		}, "document tabs select")
		if err := tt.Click("More tabs (1)"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("README.md") }, "document tabs overflow")
		if err := tt.Click("Close Theme.ts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("document-tabs: notes / 3 open")
		}, "document tabs close")
		if err := tt.Click("New tab"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("document-tabs: untitled-5 / 4 open")
		}, "document tabs add")
		closeLabPage(t, ins, tt)
	})

	t.Run("breadcrumb", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "breadcrumb")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("breadcrumb: last none") }, "breadcrumb mount")
		if err := tt.Click("Projects"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("breadcrumb: last Projects") }, "breadcrumb navigate")
		closeLabPage(t, ins, tt)
	})

	t.Run("keyboard-hint", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "keyboard-hint")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("hint: none") }, "keyboard hint mount")
		if err := tt.Click("Command palette"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("hint: Command palette") }, "keyboard hint click")
		closeLabPage(t, ins, tt)
	})

	t.Run("find-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "find-bar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("find: open / last none") && tt.HasExactText("1 of 5")
		}, "find bar mount")
		if err := tt.Click("Next match"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("find: open / last next") && tt.HasExactText("2 of 5")
		}, "find bar next")
		if err := tt.Click("Close find"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("find: closed / last close") }, "find bar close")
		if err := tt.Click("Open find bar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("find: open / last close") }, "find bar reopen")
		closeLabPage(t, ins, tt)
	})
}

func TestComponentLabWave3UIArcWorkspacePages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc-breadcrumb", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:breadcrumb")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Navigation path") && tt.HasExactText("Components") && tt.HasExactText("Settings")
		}, "uiarc breadcrumb mount")
		if err := tt.Click("Tables & Lists"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Tables & Lists") && !tt.HasExactText("Settings")
		}, "uiarc breadcrumb truncate path")
		if err := tt.Click("Restore full path"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Tree table") && tt.HasExactText("Settings")
		}, "uiarc breadcrumb restore path")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-pagination", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:pagination")
		waitGallery(t, tt, ins, func() bool {
			return hasAnyTextContaining(tt, "of 240 (page 1 of 12)")
		}, "uiarc pagination mount")
		if err := tt.Click("Next page"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return hasAnyTextContaining(tt, "of 240 (page 2 of 12)")
		}, "uiarc pagination next")
		if err := tt.Click("Previous page"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return hasAnyTextContaining(tt, "of 240 (page 1 of 12)")
		}, "uiarc pagination previous")
		if err := tt.Click("Page 12"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return hasAnyTextContaining(tt, "of 240 (page 12 of 12)")
		}, "uiarc pagination jump last")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-steps", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:steps")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Setup progress") && tt.HasExactText("Workspace") &&
				tt.HasExactText("Access keys") && tt.HasExactText("Deploy")
		}, "uiarc steps mount")
		clickAccess(t, tt, ins, ui.RoleButton, "Back")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Workspace")
			return ok && info.Checked
		}, "uiarc steps back")
		clickAccess(t, tt, ins, ui.RoleButton, "Next step")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Access keys")
			return ok && info.Checked
		}, "uiarc steps next")
		clickAccess(t, tt, ins, ui.RoleButton, "Next step")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Deploy")
			return ok && info.Checked
		}, "uiarc steps last")
		clickAccess(t, tt, ins, ui.RoleButton, "Workspace")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Workspace")
			return ok && info.Checked
		}, "uiarc steps completed step click")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-document-tabs", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:document-tabs")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active document: actions.go") && tt.HasExactText("README.md")
		}, "uiarc document tabs mount")
		if err := tt.Click("tokens.go"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active document: tokens.go")
		}, "uiarc document tabs select")
		if err := tt.Click("Close tokens.go"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("tokens.go") && tt.HasExactText("Active document: gallery.go")
		}, "uiarc document tabs close")
		if err := tt.Click("New tab"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active document: untitled-4.go")
		}, "uiarc document tabs add")
		if err := tt.Click("New tab"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active document: untitled-5.go")
		}, "uiarc document tabs second add")
		if _, ok := tt.AccessByRole(ui.RoleButton, "More tabs (1)"); !ok {
			t.Fatalf("expected overflow button for fifth tab; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-title-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:title-bar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Workspace · Preview") &&
				tt.HasExactText("Share") &&
				tt.HasExactText("Look at the top of this very Gallery window—powered by TitleBar + WindowOptions!")
		}, "uiarc title bar mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-scaffold", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:scaffold")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active pane: Overview") && tt.HasExactText("Metrics")
		}, "uiarc scaffold mount")
		if err := tt.Click("Metrics"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active pane: Metrics")
		}, "uiarc scaffold select")
		if err := tt.Click("Toggle embedded sidebar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Active pane: Metrics") && !tt.HasExactText("Settings")
		}, "uiarc scaffold collapse sidebar")
		if err := tt.Click("Toggle embedded sidebar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Settings")
		}, "uiarc scaffold expand sidebar")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-sidebar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:sidebar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Selected folder: inbox") && tt.HasExactText("Inbox") && tt.HasExactText("Drafts")
		}, "uiarc sidebar mount")
		if err := tt.Click("Drafts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Selected folder: drafts")
		}, "uiarc sidebar select")
		if err := tt.Click("Inbox"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Selected folder: inbox")
		}, "uiarc sidebar reselect")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-split-pane", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:split-pane")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Leading pane: 220px") && tt.HasExactText("Drag the centered divider grip")
		}, "uiarc split mount")
		if _, ok := tt.AccessByRole(ui.RoleSplitter, "Split preview"); !ok {
			t.Fatalf("split splitter role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus("Split preview"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Leading pane: 230px")
		}, "uiarc split keyboard resize")
		// Native Split reference steps arrows by the fixed 10 DIPs and leaves
		// Home untouched while the focused splitter is the visual delta.
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Leading pane: 230px")
		}, "uiarc split keyboard home is native no-op")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-toolbar-and-status-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:toolbar-and-status-bar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toolbar: Ready / 0 saves") && tt.HasExactText("ZStack base layer") &&
				tt.HasExactText("main*") && tt.HasExactText("UTF-8") && tt.HasExactText("Ln 42, Col 8")
		}, "uiarc toolbar mount")
		if err := tt.Click("New file"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toolbar: Created / 1 saves")
		}, "uiarc toolbar new file")
		if err := tt.Click("Format"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toolbar: Formatted / 1 saves")
		}, "uiarc toolbar format")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-theme-and-utilities", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:theme-and-utilities")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Scoped dark ThemeScope") &&
				tt.HasExactText("Resolved: mygoui") &&
				tt.HasExactText("Neutral") && tt.HasExactText("Rose")
		}, "uiarc theme utilities mount")
		clickAccess(t, tt, ins, ui.RoleButton, "Accent Blue")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Accent Blue")
			return ok && info.Checked
		}, "uiarc theme utilities accent pick")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-blocks-and-chrome", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:blocks-and-chrome")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Weekly deploys") && tt.HasExactText("1,284") && tt.HasExactText("+8.4%") &&
				tt.HasExactText("P99 latency") && tt.HasExactText("18 ms") && tt.HasExactText("-3.1%") &&
				tt.HasExactText("Default accent") && tt.HasExactText("Neutral") &&
				tt.HasExactText("ConfirmFlow guard") && tt.HasExactText("Built-in AlertDialog")
		}, "uiarc blocks chrome mount")
		closeLabPage(t, ins, tt)
	})
}
