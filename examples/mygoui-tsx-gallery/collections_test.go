package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestGalleryCollectionLabPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("virtual-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "virtual-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("virtual-list offset: 0") && tt.HasExactText("Row 1 · virtual item")
		}, "virtual-list mount")
		if _, ok := tt.AccessByRole(ui.RoleList, "Virtual list"); !ok {
			t.Fatalf("virtual list role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus("Virtual list"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyPageDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("virtual-list offset: 160") &&
				tt.HasExactText("Row 6 · virtual item") &&
				!tt.HasExactText("Row 1 · virtual item")
		}, "virtual-list page down")
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("virtual-list offset: 0") && tt.HasExactText("Row 1 · virtual item")
		}, "virtual-list home")
		closeLabPage(t, ins, tt)
	})

	t.Run("virtual-grid", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "virtual-grid")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("virtual-grid offset: 0") && tt.HasExactText("Tile 1")
		}, "virtual-grid mount")
		if _, ok := tt.AccessByRole(ui.RoleGrid, "Virtual grid"); !ok {
			t.Fatalf("virtual grid role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus("Virtual grid"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyPageDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("virtual-grid offset: 168") &&
				tt.HasExactText("Tile 10") &&
				!tt.HasExactText("Tile 1")
		}, "virtual-grid page down")
		closeLabPage(t, ins, tt)
	})

	t.Run("tree-view", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tree-view")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree: src / expanded: src")
		}, "tree-view mount")
		if _, ok := tt.AccessByRole(ui.RoleTree, "File tree"); !ok {
			t.Fatalf("tree role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Expand docs"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree: src / expanded: src,docs")
		}, "tree-view expand docs")
		if err := tt.Click("README.md"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree: readme / expanded: src,docs")
		}, "tree-view select readme")
		if err := tt.Focus("src"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyDown)
		if err := tt.Click("Collapse src"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("app.tsx") && tt.HasExactText("tree: readme / expanded: docs")
		}, "tree-view collapse src")
		closeLabPage(t, ins, tt)
	})

	t.Run("box-select", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "box-select")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("box-select: none") }, "box-select mount")
		area, ok := tt.Find("Box selection")
		if !ok {
			t.Fatalf("box select area missing")
		}
		tt.Drag(
			ui.Point{X: area.X + 4, Y: area.Y + 4},
			ui.Point{X: area.X + 200, Y: area.Y + 75},
		)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("box-select: one,two") }, "box-select marquee")
		if err := tt.Focus("Box selection"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("box-select: none") }, "box-select escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("reorderable-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "reorderable-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("reorder: design,build,ship")
		}, "reorderable mount")
		if err := tt.Click("Move Build pipeline up"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("reorder: build,design,ship")
		}, "reorderable move up")
		if err := tt.Focus("Drag Build pipeline"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("reorder: design,ship,build")
		}, "reorderable keyboard end")
		handle, ok := tt.Find("Drag Design review")
		if !ok {
			t.Fatalf("drag handle missing")
		}
		tt.Drag(
			ui.Point{X: handle.Center().X, Y: handle.Center().Y},
			ui.Point{X: handle.Center().X, Y: handle.Center().Y + 104},
		)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("reorder: ship,build,design")
		}, "reorderable pointer drag")
		closeLabPage(t, ins, tt)
	})

	t.Run("data-grid", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "data-grid")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=none") && tt.HasExactText("Ada")
		}, "data-grid mount")
		if _, ok := tt.AccessByRole(ui.RoleGrid, "Team grid"); !ok {
			t.Fatalf("data grid role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleColumnHeader, "Name"); !ok {
			t.Fatalf("column header role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Name"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=name:asc selected=none")
		}, "data-grid sort asc")
		if err := tt.Click("Name"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=name:desc selected=none")
		}, "data-grid sort desc")
		if err := tt.Click("Name"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=none")
		}, "data-grid sort none")
		if err := tt.Click("Select ada"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=ada")
		}, "data-grid checkbox select")
		if err := tt.Click("Select all rows"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=ada,ben,cy")
		}, "data-grid select all")
		if err := tt.Click("Select ada"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=ben,cy")
		}, "data-grid deselect")
		if err := tt.Focus("Role: Engineer"); err != nil {
			t.Fatalf("focus cell: %v", err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool { return tt.Focused("Score: 92") }, "data-grid cell right")
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=ben,cy,ada")
		}, "data-grid space select")
		if err := tt.Click("Grid loading"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Loading...") && !tt.HasExactText("Ada")
		}, "data-grid loading")
		if err := tt.Click("Grid loading"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Ada") }, "data-grid loading off")
		if err := tt.Click("Grid empty"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("No rows") && !tt.HasExactText("Ada")
		}, "data-grid empty")
		if err := tt.Click("Grid empty"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Ada") }, "data-grid restored")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-tree-view", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:tree-view")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-tree: src / expanded: src")
		}, "uiarc tree mount")
		if err := tt.Click("Expand docs"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-tree: src / expanded: src,docs")
		}, "uiarc tree expand")
		if err := tt.Click("README.md"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-tree: readme / expanded: src,docs")
		}, "uiarc tree selection")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-tree-table", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:tree-table")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree-table: src / expanded: src") &&
				tt.HasExactText("Name") && tt.HasExactText("4 KB")
		}, "uiarc tree table mount")
		if err := tt.Click("Expand docs"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree-table: src / expanded: src,docs")
		}, "uiarc tree table expand")
		if err := tt.Click("README.md"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree-table: readme / expanded: src,docs")
		}, "uiarc tree table select")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-virtual-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:virtual-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-virtual-list offset: 0") && tt.HasExactText("Entry 1 · styled virtual row")
		}, "uiarc virtual list mount")
		if err := tt.Focus("UIArc virtual list"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyPageDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-virtual-list offset: 160") &&
				tt.HasExactText("Entry 6 · styled virtual row")
		}, "uiarc virtual list page down")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-reorderable-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:reorderable-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-reorder: design,build,ship")
		}, "uiarc reorder mount")
		if err := tt.Click("Move Build pipeline up"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-reorder: build,design,ship")
		}, "uiarc reorder move up")
		if err := tt.Focus("Drag Design review"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-reorder: build,ship,design")
		}, "uiarc reorder keyboard end")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-data-table", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:data-table")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-table: sort=none selected=none") && tt.HasExactText("Ada")
		}, "uiarc data table mount")
		if err := tt.Click("Score"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-table: sort=score:asc selected=none")
		}, "uiarc data table sort")
		if err := tt.Click("Select ben"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-table: sort=score:asc selected=ben")
		}, "uiarc data table select")
		if err := tt.Click("Table loading"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Loading...")
		}, "uiarc data table loading")
		if err := tt.Click("Table loading"); err != nil {
			t.Fatal(err)
		}
		if err := tt.Click("Table empty"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("No rows")
		}, "uiarc data table empty")
		closeLabPage(t, ins, tt)
	})

	t.Run("filter-toolbar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:filter-toolbar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=none sort=recent")
		}, "filter toolbar mount")
		if err := tt.Focus("Filter toolbar search"); err != nil {
			t.Fatal(err)
		}
		tt.Type("grid")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=grid filters=none sort=recent")
		}, "filter toolbar query")
		if err := tt.Click("Engineering"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=grid filters=Engineering sort=recent")
		}, "filter toolbar chip")
		if err := tt.Click("Sort"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=grid filters=Engineering sort=title") &&
				tt.HasExactText("Sort: A-Z")
		}, "filter toolbar sort")
		if err := tt.Click("Clear filters"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=none sort=title")
		}, "filter toolbar clear")
		closeLabPage(t, ins, tt)
	})

	t.Run("filterable-collection", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:filterable-collection")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filterable: q=- filters=none sort=name") &&
				tt.HasExactText("Alpha Grid") && tt.HasExactText("Beta Chart") && tt.HasExactText("Gamma Docs")
		}, "filterable collection mount")
		if err := tt.Focus("Search collection"); err != nil {
			t.Fatal(err)
		}
		tt.Type("Gamma")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Gamma Docs") && !tt.HasExactText("Alpha Grid") && !tt.HasExactText("Beta Chart")
		}, "filterable search")
		if err := tt.Click("Clear filters"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Alpha Grid") && tt.HasExactText("Gamma Docs")
		}, "filterable clear search")
		if err := tt.Click("Design"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Alpha Grid") && tt.HasExactText("Beta Chart") && !tt.HasExactText("Gamma Docs")
		}, "filterable chip")
		if err := tt.Click("Sort"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filterable: q=- filters=Design sort=name-desc")
		}, "filterable sort")
		a, okA := tt.Find("Alpha Grid")
		b, okB := tt.Find("Beta Chart")
		if !okA || !okB || b.Y >= a.Y {
			t.Fatalf("filterable sort order wrong: alpha=%v(%v) beta=%v(%v)", a, okA, b, okB)
		}
		if err := tt.Click("Clear filters"); err != nil {
			t.Fatal(err)
		}
		if err := tt.Focus("Search collection"); err != nil {
			t.Fatal(err)
		}
		tt.Type("zzz")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("No matching items")
		}, "filterable empty")
		closeLabPage(t, ins, tt)
	})
}

func TestGalleryCollectionPagesRoute(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("mygoui-tsx Gallery") && tt.HasExactText("saved: no")
	}, "gallery mount")

	// Headless Collections group now renders real pages instead of placeholders.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Data Grid")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-data-grid")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered Headless Data Grid")
	if err := tt.Click("nav-data-grid"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Configure columns, sort rows, select with checkboxes and navigate cells with keys.")
	}, "Headless Data Grid page")
	if tt.HasText("TODO placeholder") {
		t.Fatalf("Data Grid page should not be a placeholder")
	}
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}

	// UIArc Tables & Lists pages live in pages/uiarc and resolve via ControlsPage.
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
	tt.Type("Tree table")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-tree-table")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered UIArc Tree table")
	if err := tt.Click("nav-tree-table"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Combine nested tree rows with aligned column headers and cells.") &&
			tt.HasExactText("tree-table: src / expanded: src")
	}, "UIArc Tree table page")
	if err := tt.Click("Expand docs"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("tree-table: src / expanded: src,docs")
	}, "UIArc Tree table expand from gallery")
}
