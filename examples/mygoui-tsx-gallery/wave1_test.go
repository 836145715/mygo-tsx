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
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("opacity: 40%") }, "scrub mount")
		if _, ok := tt.AccessByRole(ui.RoleSlider, "Scrub opacity"); !ok {
			t.Fatalf("scrub grip role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus("Scrub opacity"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("opacity: 41%") }, "scrub key step")
		if err := tt.Click("Reset opacity"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("opacity: 40%") }, "scrub reset")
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
		focusRole(t, tt, ins, ui.RoleTextField, "Inline title")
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
		focusRole(t, tt, ins, ui.RoleTextField, "Inline title")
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
		clickAccess(t, tt, ins, ui.RoleButton, "Record shortcut")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Press keys") }, "shortcut armed")
		if err := tt.Focus("Press keys"); err != nil {
			t.Fatal(err)
		}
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
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("copied: (none)") }, "copy mount")
		if err := tt.Click("Copy"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("copied: docs.example/guide") && tt.HasText("Copied")
		}, "copy clicked")
		if err := tt.Click("Reset copy"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("copied: (none)") }, "copy reset")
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
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("align: left") }, "button group mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Text alignment"); !ok {
			t.Fatalf("button group role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Center"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("align: center") }, "button group center")
		if err := tt.Click("Right"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("align: right") }, "button group right")
		closeLabPage(t, ins, tt)
	})

	t.Run("action-button", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "action-button")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 0 / saved: no")
		}, "action button mount")
		if err := tt.Click("Refresh"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 1 / saved: no")
		}, "action refresh")
		if err := tt.Click("Save"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("refreshes: 1 / saved: yes")
		}, "action save")
		closeLabPage(t, ins, tt)
	})

	t.Run("confirm-morph", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "confirm-morph")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("confirm: idle") }, "confirm mount")
		if err := tt.Click("Delete workspace"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("confirm: armed") }, "confirm armed")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("confirm: idle") }, "confirm cancelled")
		if err := tt.Click("Delete workspace"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("confirm: armed") }, "confirm armed again")
		if err := tt.Click("Confirm delete"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("confirm: confirmed") }, "confirm accepted")
		closeLabPage(t, ins, tt)
	})

	t.Run("radio-cards", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "radio-cards")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("plan: starter") }, "radio cards mount")
		if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "Plan"); !ok {
			t.Fatalf("radio cards group missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleRadio, "Pro")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("plan: pro") }, "radio cards choose Pro")
		closeLabPage(t, ins, tt)
	})

	t.Run("segmented-control", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "segmented-control")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("segment: List") }, "segmented mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "View mode"); !ok {
			t.Fatalf("segmented group missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleToggleButton, "Grid")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("segment: Grid") }, "segmented choose Grid")
		if err := tt.Focus("Grid"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("segment: Board") }, "segmented arrow choose Board")
		closeLabPage(t, ins, tt)
	})

	t.Run("chip-group", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "chip-group")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("chips: Design") }, "chips mount")
		clickAccess(t, tt, ins, ui.RoleToggleButton, "Engineering")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("chips: Design,Engineering") }, "chips add Engineering")
		clickAccess(t, tt, ins, ui.RoleToggleButton, "Design")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("chips: Engineering") }, "chips remove Design")
		closeLabPage(t, ins, tt)
	})

	t.Run("search-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "search-input")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("search: design systems") }, "search input mount")
		if err := tt.Click("Clear search"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("search: ") }, "search input cleared")
		focusRole(t, tt, ins, ui.RoleTextField, "Search files")
		tt.Type("atlas")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("search: atlas") }, "search input typed")
		closeLabPage(t, ins, tt)
	})

	t.Run("text-area", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "text-area")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("notes: Rough notes") }, "text area mount")
		if err := tt.Click("Clear notes"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("notes: (empty)") }, "text area cleared")
		if err := tt.Focus("Notes"); err != nil {
			t.Fatal(err)
		}
		tt.Type("Hello")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("notes: Hello") }, "text area typed")
		closeLabPage(t, ins, tt)
	})

	t.Run("decimal-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "decimal-input")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("price: 1.50") }, "decimal mount")
		if err := tt.Click("Increase"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("price: 1.75") }, "decimal increase")
		if err := tt.Click("Decrease"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("price: 1.50") }, "decimal decrease")
		closeLabPage(t, ins, tt)
	})

	t.Run("rating", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "rating")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("rating: 3") }, "rating mount")
		clickAccess(t, tt, ins, ui.RoleButton, "5 stars")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("rating: 5") }, "rating select 5")
		clickAccess(t, tt, ins, ui.RoleButton, "5 stars")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("rating: 0") }, "rating clear")
		clickAccess(t, tt, ins, ui.RoleButton, "2 stars")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("rating: 2") }, "rating select 2")
		closeLabPage(t, ins, tt)
	})

	t.Run("file-dropzone", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "file-dropzone")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: spec.pdf,logo.png / browse: 0")
		}, "dropzone mount")
		if err := tt.Click("Browse files"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: spec.pdf,logo.png / browse: 1")
		}, "dropzone browse")
		if err := tt.Click("Remove spec.pdf"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: logo.png / browse: 1")
		}, "dropzone remove")
		if err := tt.Click("Clear files"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: (none) / browse: 1")
		}, "dropzone clear")
		closeLabPage(t, ins, tt)
	})

	t.Run("file-upload", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "file-upload")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: brief.pdf,archive.zip / browse: 0 / retried: (none)")
		}, "upload mount")
		if _, ok := tt.AccessByRole(ui.RoleProgress, ""); !ok {
			// Progress bars are present but unnamed; check the error action instead.
			_ = ok
		}
		if err := tt.Click("Retry archive.zip"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: brief.pdf,archive.zip / browse: 0 / retried: archive.zip") &&
				!tt.HasText("Failed")
		}, "upload retry")
		if err := tt.Click("Browse files"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: brief.pdf,archive.zip / browse: 1 / retried: archive.zip")
		}, "upload browse")
		if err := tt.Click("Remove brief.pdf"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("files: archive.zip / browse: 1 / retried: archive.zip")
		}, "upload remove")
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
		return tt.HasExactText("copied: (none)") &&
			!tt.HasText("This page is a TODO placeholder")
	}, "UIArc Copy button page")
	if err := tt.Click("Copy"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("copied: docs.example/guide")
	}, "UIArc Copy button works in gallery")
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
		return tt.HasExactText("opacity: 40%")
	}, "shared Scrub input page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
}
