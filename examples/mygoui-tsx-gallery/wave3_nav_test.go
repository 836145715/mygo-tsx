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
		{"inspector", "Inspector", "Inspect selected properties in collapsible sections with inline row actions."},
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
		return tt.HasExactText("Mail") && tt.HasExactText("Folders") &&
			tt.HasExactText("Review the release notes")
	}, "gallery Workspace page")
	if err := tt.Click("Folders"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasExactText("Mailboxes")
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
		{"breadcrumb", "Breadcrumb", "Navigate a token-styled breadcrumb trail with hover states and a current page."},
		{"pagination", "Pagination", "Page through numbered results with ellipsis gaps and accessible current-page state."},
		{"steps", "Steps", "Track multi-step progress with numbered markers, completion states and clickable steps."},
		{"document-tabs", "Document tabs", "Manage open documents with a styled tab strip, dirty markers, close/add controls and overflow."},
		{"title-bar", "Title bar & Window", "Frame a workspace with window-like title bar chrome and intent controls."},
		{"scaffold", "Scaffold", "Compose title bar, toolbar, sidebar, main canvas, inspector and status bar into an application frame."},
		{"sidebar", "Sidebar", "Navigate grouped sidebar sections with selection, badges and a collapsible rail."},
		{"split-pane", "Split pane", "Resize two styled panes with a draggable divider or keyboard steps."},
		{"toolbar-and-status-bar", "Toolbar & Status bar", "Keyboard FocusGroup Toolbar that preserves button borders, paired with bottom StatusBar, Separator, and ZStack."},
		{"theme-and-utilities", "Theme & Utilities", "Switch light/dark appearance, cycle accent palettes and toggle reduced motion with token-driven utilities."},
		{"blocks-and-chrome", "Blocks & Chrome", "Compose desktop blocks and chrome into a working editor shell with tabs, inspector and status feedback."},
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
				tt.HasExactText("Review the release notes") && tt.HasExactText("Maya Chen")
		}, "workspace mount")
		if err := tt.Click("Folders"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Mailboxes")
		}, "workspace sidebar off")
		if err := tt.Click("Details"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Could you check the migration steps before we publish on Friday?")
		}, "workspace inspector off")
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
		if _, ok := tt.AccessByRole(ui.RoleSeparator, "Resize panes"); !ok {
			t.Fatalf("split separator role missing; access=%v", tt.AccessAll())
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
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("inspector: last none") }, "inspector mount")
		if err := tt.Click("Reset width"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("inspector: last reset-width") }, "inspector action")
		closeLabPage(t, ins, tt)
	})

	t.Run("navigation-split-view", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "navigation-split-view")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Settings sections") && tt.HasExactText("General") &&
				tt.HasExactText("Workspace name") && tt.HasExactText("Studio") &&
				tt.HasExactText("Apply")
		}, "navigation split mount")
		if err := tt.Click("Keyboard"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Toggle appearance") && tt.HasExactText("Reset shortcut")
		}, "navigation split Keyboard section")
		if err := tt.Click("General"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Workspace settings") && tt.HasExactText("Dark appearance")
		}, "navigation split General section")
		closeLabPage(t, ins, tt)
	})
	t.Run("title-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "title-bar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Document tools") && tt.HasExactText("Draft") &&
				tt.HasExactText("Pinned")
		}, "title bar mount")
		if info, ok := tt.AccessByRole(ui.RoleCheckBox, "Pinned"); !ok || info.Checked {
			t.Fatalf("Pinned should start unchecked: %+v ok=%v", info, ok)
		}
		clickAccess(t, tt, ins, ui.RoleCheckBox, "Pinned")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleCheckBox, "Pinned")
			return ok && info.Checked
		}, "title bar pin toggle")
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
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("breadcrumb: last none") }, "uiarc breadcrumb mount")
		if err := tt.Click("Docs"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("breadcrumb: last Docs") }, "uiarc breadcrumb click")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-pagination", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:pagination")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("page: 3 / 8") }, "uiarc pagination mount")
		if err := tt.Click("Next page"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("page: 4 / 8") }, "uiarc pagination next")
		if err := tt.Click("Previous page"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("page: 3 / 8") }, "uiarc pagination previous")
		if err := tt.Click("Page 8"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("page: 8 / 8") }, "uiarc pagination jump")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-steps", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:steps")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("step: 0 / Details") }, "uiarc steps mount")
		if err := tt.Click("Payment"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("step: 1 / Payment") }, "uiarc steps click")
		if err := tt.Click("Review"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("step: 2 / Review") }, "uiarc steps last")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-document-tabs", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:document-tabs")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("doc-tabs: app / 4 open")
		}, "uiarc document tabs mount")
		if err := tt.Click("Theme.ts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("doc-tabs: theme / 4 open")
		}, "uiarc document tabs select")
		if err := tt.Click("Close Theme.ts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("doc-tabs: notes / 3 open")
		}, "uiarc document tabs close")
		if err := tt.Click("New tab"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("doc-tabs: untitled-5 / 4 open")
		}, "uiarc document tabs add")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-title-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:title-bar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("titlebar: ready") }, "uiarc title bar mount")
		if err := tt.Click("Close window"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("titlebar: close") }, "uiarc title bar close")
		if err := tt.Click("Minimize window"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("titlebar: minimize") }, "uiarc title bar minimize")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-scaffold", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:scaffold")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("scaffold: canvas / sidebar open / inspector open")
		}, "uiarc scaffold mount")
		if err := tt.Click("Layers"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("scaffold: layers / sidebar open / inspector open")
		}, "uiarc scaffold select")
		if err := tt.Click("Toggle scaffold sidebar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("scaffold: layers / sidebar closed / inspector open")
		}, "uiarc scaffold sidebar")
		if err := tt.Click("Toggle scaffold inspector"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("scaffold: layers / sidebar closed / inspector closed")
		}, "uiarc scaffold inspector")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-sidebar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:sidebar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-sidebar: inbox / collapsed no")
		}, "uiarc sidebar mount")
		if err := tt.Click("Drafts"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-sidebar: drafts / collapsed no")
		}, "uiarc sidebar select")
		if err := tt.Click("Collapse sidebar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-sidebar: drafts / collapsed yes")
		}, "uiarc sidebar collapse")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-split-pane", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:split-pane")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("uiarc-split: 190px") }, "uiarc split mount")
		if err := tt.Click("Grow styled pane"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("uiarc-split: 210px") }, "uiarc split grow")
		if err := tt.Click("Shrink styled pane"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("uiarc-split: 190px") }, "uiarc split shrink")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-toolbar-and-status-bar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:toolbar-and-status-bar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Demo toolbar") && tt.HasExactText("New file") &&
				tt.HasExactText("Format") && tt.HasExactText("Ready") &&
				tt.HasExactText("ZStack base layer") && tt.HasExactText("Demo status") &&
				tt.HasExactText("main*") && tt.HasExactText("UTF-8") &&
				tt.HasExactText("Ln 42, Col 8")
		}, "uiarc toolbar mount")
		closeLabPage(t, ins, tt)
	})
	t.Run("uiarc-theme-and-utilities", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:theme-and-utilities")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("theme-and-utilities: token-driven appearance controls") &&
				tt.HasExactText("light / Violet / motion on")
		}, "uiarc theme utilities mount")
		if err := tt.Click("Toggle theme"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("dark / Violet / motion on")
		}, "uiarc theme utilities dark")
		if err := tt.Click("Next accent"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("dark / Blue / motion on")
		}, "uiarc theme utilities accent")
		if err := tt.Click("Toggle motion"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("dark / Blue / motion off")
		}, "uiarc theme utilities motion")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-blocks-and-chrome", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:blocks-and-chrome")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("chrome: ready") && tt.HasExactText("Acme Studio")
		}, "uiarc blocks chrome mount")
		if err := tt.Click("Save file"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Saved app")
		}, "uiarc blocks chrome save")
		if err := tt.Click("New file"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Created new file")
		}, "uiarc blocks chrome new file")
		if err := tt.Click("Close window"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("chrome: close")
		}, "uiarc blocks chrome close")
		closeLabPage(t, ins, tt)
	})
}
