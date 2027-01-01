package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestComponentLabWave1(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("input-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "input-group")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("repo: acme/widgets.git") }, "input-group mount")
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Repository"); !ok {
			t.Fatalf("repository textbox missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Clear repository"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("repo: .git") }, "input-group cleared")
		focusRole(t, tt, ins, ui.RoleTextField, "Repository")
		tt.Type("nova")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("repo: nova.git") }, "input-group typed")
		closeLabPage(t, ins, tt)
	})

	t.Run("scrub-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "scrub-input")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Corner radius") && tt.HasExactText("12") && tt.HasExactText("px")
		}, "scrub mount")
		if info, ok := tt.AccessByRole(ui.RoleGroup, "Adjust Corner radius"); !ok || info.Focusable {
			t.Fatalf("scrub grip group = %+v ok=%v; access=%v", info, ok, tt.AccessAll())
		}
		editor, ok := tt.AccessByRole(ui.RoleTextField, "Corner radius")
		if !ok || !editor.Focusable || editor.Max != 40 || editor.Now != 12 {
			t.Fatalf("scrub editor = %+v ok=%v; access=%v", editor, ok, tt.AccessAll())
		}
		if err := tt.Focus("Corner radius"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyUp)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("13") }, "scrub key step")
		closeLabPage(t, ins, tt)
	})

	t.Run("inline-edit", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "inline-edit")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("title: Draft title") }, "inline edit mount")
		if err := tt.Click("Edit title"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTextField, "Inline title")
			return ok
		}, "inline edit opened")
		if err := tt.Focus("Inline title"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnd)
		tt.Type(" v2")
		if err := tt.Click("Save"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("title: Draft title v2") }, "inline edit saved")
		if err := tt.Click("Edit title"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTextField, "Inline title")
			return ok
		}, "inline edit reopened")
		if err := tt.Focus("Inline title"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnd)
		tt.Type("!")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("title: Draft title v2") }, "inline edit cancelled")
		closeLabPage(t, ins, tt)
	})

	t.Run("shortcut-recorder", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "shortcut-recorder")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("shortcut: (none)") }, "shortcut mount")
		clickAccess(t, tt, ins, ui.RoleButton, "Shortcut")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Press keys") }, "shortcut armed")
		focusRole(t, tt, ins, ui.RoleButton, "Shortcut")
		tt.Key(ui.Ctrl|ui.Shift, ui.KeyP)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("shortcut: Ctrl+Shift+P") }, "shortcut captured")
		if err := tt.Click("Clear shortcut"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("shortcut: (none)") }, "shortcut cleared")
		closeLabPage(t, ins, tt)
	})

	t.Run("search-tokens", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "search-tokens")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tokens: docs,api / query: ")
		}, "search tokens mount")
		focusRole(t, tt, ins, ui.RoleTextField, "Search tokens")
		tt.Type("guides")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tokens: docs,api / query: guides")
		}, "search tokens typed")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tokens: docs,api,guides / query: ")
		}, "search tokens committed")
		if err := tt.Click("Remove api"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tokens: docs,guides / query: ")
		}, "search tokens removed")
		if err := tt.Click("Clear tokens"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tokens: (none) / query: ")
		}, "search tokens cleared")
		closeLabPage(t, ins, tt)
	})

	t.Run("copy-button", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "copy-button")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Copy install command") }, "copy mount")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Copy install command"); !ok {
			t.Fatalf("copy button missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("link", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "link")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Documentation") && tt.HasExactText("GitHub Repository") && tt.HasExactText("Accent link")
		}, "link mount")
		if _, ok := tt.AccessByRole(ui.RoleLink, "GitHub Repository"); !ok {
			t.Fatalf("external link role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("button-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "button-group")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Range selector") && tt.HasExactText("Deploy group") &&
				tt.HasExactText("Day") && tt.HasExactText("Deploy")
		}, "button group mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Range selector"); !ok {
			t.Fatalf("button group role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Deploy group"); !ok {
			t.Fatalf("solid button group role missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("action-button", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "action-button")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Publish release") && tt.HasExactText("Simulate error")
		}, "action button mount")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Publish release"); !ok {
			t.Fatalf("action button missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleCheckBox, "Simulate error"); !ok {
			t.Fatalf("action error toggle missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("confirm-morph", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "confirm-morph")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Delete workspace") && tt.HasExactText("Reset tokens")
		}, "confirm mount")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Delete workspace"); !ok {
			t.Fatalf("confirm trigger missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Delete workspace"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Delete?") }, "confirm armed")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Delete?") && tt.HasExactText("Delete workspace")
		}, "confirm cancelled")
		closeLabPage(t, ins, tt)
	})

	t.Run("radio-cards", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "radio-cards")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Compute tier") && tt.HasExactText("$64/mo") && tt.HasExactText("Cluster")
		}, "radio cards mount")
		if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "Compute tier"); !ok {
			t.Fatalf("radio cards group missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleRadio, "Cluster")
		clickAccess(t, tt, ins, ui.RoleRadio, "Standard")
		closeLabPage(t, ins, tt)
	})

	t.Run("segmented-control", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "segmented-control")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("View mode") && tt.HasExactText("Overview") &&
				tt.HasExactText("Metrics") && tt.HasExactText("Logs")
		}, "segmented mount")
		if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "View mode"); !ok {
			t.Fatalf("segmented group missing; access=%v", tt.AccessAll())
		}
		if info, ok := tt.AccessByRole(ui.RoleRadio, "Metrics"); !ok || !info.Checked {
			t.Fatalf("Metrics should be selected initially: %+v ok=%v", info, ok)
		}
		clickAccess(t, tt, ins, ui.RoleRadio, "Logs")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRadio, "Logs")
			return ok && info.Checked
		}, "segmented choose Logs")
		closeLabPage(t, ins, tt)
	})

	t.Run("chip-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "chip-group")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Capabilities") && tt.HasExactText("Virtual scroll") &&
				tt.HasExactText("Native flyout")
		}, "chips mount")
		if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Virtual scroll"); !ok || info.Checked {
			t.Fatalf("Virtual scroll should start unselected: %+v ok=%v", info, ok)
		}
		clickAccess(t, tt, ins, ui.RoleToggleButton, "Virtual scroll")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Virtual scroll")
			return ok && info.Checked
		}, "chips add Virtual scroll")
		clickAccess(t, tt, ins, ui.RoleToggleButton, "Keyboard nav")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleToggleButton, "Keyboard nav")
			return ok && !info.Checked
		}, "chips remove Keyboard nav")
		closeLabPage(t, ins, tt)
	})

	t.Run("search-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "search-input")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Filter items") && tt.HasExactText("Matches: TreeTable, TreeView")
		}, "search input mount")
		if err := tt.Click("Clear"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("DataTable") && tt.HasText("Select")
		}, "search input cleared")
		focusRole(t, tt, ins, ui.RoleTextField, "Filter items")
		tt.Type("Data")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Matches: DataTable")
		}, "search input typed")
		closeLabPage(t, ins, tt)
	})

	t.Run("text-area", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "text-area")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Description") &&
				tt.HasExactText("Native desktop & WebAssembly UI kit built on MyGo.")
		}, "text area mount")
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Description"); !ok {
			t.Fatalf("text area textbox missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("decimal-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "decimal-input")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Monthly budget") && tt.HasExactText("49.50") &&
				tt.HasExactText("Tax rate") && tt.HasExactText("8.25")
		}, "decimal mount")
		if err := tt.Click("Increase"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("50.50") }, "decimal increase")
		if err := tt.Click("Decrease"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("49.50") }, "decimal decrease")
		closeLabPage(t, ins, tt)
	})

	t.Run("rating", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "rating")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Product rating") && tt.HasExactText("4 / 5")
		}, "rating mount")
		root, ok := tt.AccessByRole(ui.RoleSlider, "Product rating")
		if !ok || !root.Focusable || root.Min != 0 || root.Max != 5 || root.Now != 4 {
			t.Fatalf("rating slider = %+v ok=%v; access=%v", root, ok, tt.AccessAll())
		}
		starPoint := func(index int) ui.Point {
			return ui.Point{X: root.Bounds.X + float32(index-1)*34 + 16, Y: root.Bounds.Y + root.Bounds.H/2}
		}
		tt.ClickAt(starPoint(5))
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("5 / 5") }, "rating select 5")
		tt.ClickAt(starPoint(2))
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("2 / 5") }, "rating select 2")
		if err := tt.Focus("Product rating"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("5 / 5") }, "rating key end")
		closeLabPage(t, ins, tt)
	})

	t.Run("file-dropzone", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "file-dropzone")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Drop files or click to browse") &&
				tt.HasExactText("Supports PNG, SVG, Go, and JSON files") &&
				tt.HasExactText("No files selected yet")
		}, "dropzone mount")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Drop files or click to browse"); !ok {
			t.Fatalf("dropzone browse action missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("file-upload", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "file-upload")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Release assets") &&
				tt.HasExactText("design-tokens.json") &&
				tt.HasExactText("bundle-darwin-arm64.tar.gz") &&
				tt.HasExactText("Exceeds 50 MB limit.")
		}, "upload mount")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Remove design-tokens.json"); !ok {
			t.Fatalf("upload remove action missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("multi-select", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "multi-select")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Photos") }, "multi-select mount")
		clickAccess(t, tt, ins, ui.RoleComboBox, "Media")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Media")
			return ok
		}, "multi-select opened")
		if err := tt.Click("Videos"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Photos,Videos") }, "multi-select add Videos")
		if err := tt.Click("Photos"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("selected: Videos") }, "multi-select remove Photos")
		closeLabPage(t, ins, tt)
	})

	t.Run("tag-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tag-input")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tags: Design,Platform") }, "tag mount")
		focusRole(t, tt, ins, ui.RoleTextField, "Labels")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Security") }, "tag suggestions open")
		tt.Type("sec")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Labels suggestions")
			return ok && tt.HasExactText("Security")
		}, "tag suggestions filtered")
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tags: Design,Platform,Security") }, "tag suggestion committed")
		if err := tt.Click("Remove Design"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tags: Platform,Security") }, "tag removed")
		closeLabPage(t, ins, tt)
	})
}

func TestGalleryWave1Pages(t *testing.T) {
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
	}, "wave1 gallery mount")

	// Headless Input group page uses the real Headless preview.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatal(err)
	}
	tt.Type("input group")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-input-group")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered input group")
	if err := tt.Click("nav-input-group"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Compose an input with leading addons and a clear action.") &&
			tt.HasExactText("repo: acme/widgets.git")
	}, "Headless Input group page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-input")
		_, clear := tt.Find("Clear filter")
		return item && !clear
	}, "Headless filter cleared after input group")

	// UIArc-only pages live in the new pages/uiarc directory and are wired.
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
	tt.Type("copy button")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-copy-button")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered copy button")
	if err := tt.Click("nav-copy-button"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Copy install command") &&
			!tt.HasText("This page is a TODO placeholder")
	}, "UIArc Copy button page")
	if _, ok := tt.AccessByRole(ui.RoleButton, "Copy install command"); !ok {
		t.Fatalf("UIArc Copy button missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-button")
		_, clear := tt.Find("Clear filter")
		return item && !clear
	}, "UIArc filter cleared after copy button")

	if err := tt.Focus("Filter components"); err != nil {
		t.Fatal(err)
	}
	tt.Type("multi-select")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-multi-select")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered multi-select")
	if err := tt.Click("nav-multi-select"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("selected: Photos")
	}, "UIArc Multi-select page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-button")
		_, clear := tt.Find("Clear filter")
		return item && !clear
	}, "UIArc filter cleared after multi-select")

	// Shared scrub-input page is reachable from both Headless and UIArc.
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatal(err)
	}
	tt.Type("scrub")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-scrub-input")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered scrub-input")
	if err := tt.Click("nav-scrub-input"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Opacity") && tt.HasExactText("Blur radius")
	}, "shared Scrub input page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
}
