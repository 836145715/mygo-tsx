package main

import (
	"bytes"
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
			return tt.HasExactText("Folders") && tt.HasExactText("Studio") &&
				tt.HasExactText("Brief.txt") && tt.HasExactText("Route.txt") &&
				tt.HasExactText("Rename") && tt.HasExactText("Open")
		}, "virtual-grid mount")
		if _, ok := tt.AccessByRole(ui.RoleGrid, "Workspace files"); !ok {
			t.Fatalf("virtual grid role missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleButton, "List")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Brief.txt") && tt.HasExactText("Route.txt")
		}, "virtual-grid list density")
		clickAccess(t, tt, ins, ui.RoleButton, "Grid")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Brief.txt") && tt.HasExactText("Route.txt")
		}, "virtual-grid grid density")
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
		if err := tt.Focus("docs"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree: docs / expanded: src,docs")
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
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tree: app / expanded: src,docs")
		}, "tree-view keyboard down")
		if err := tt.Focus("src"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyLeft)
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("app.tsx") && tt.HasExactText("tree: src / expanded: docs")
		}, "tree-view collapse src")
		closeLabPage(t, ins, tt)
	})

	t.Run("box-select", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "box-select")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Page 01") && tt.HasExactText("Page 36") &&
				tt.HasExactText("0 pages selected")
		}, "box-select mount")
		area, ok := tt.Find("Pages")
		if !ok {
			t.Fatalf("box select area missing")
		}
		tt.Drag(
			ui.Point{X: area.X + 4, Y: area.Y + 4},
			ui.Point{X: area.X + 200, Y: area.Y + 75},
		)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 pages selected") }, "box-select marquee")
		if err := tt.Focus("Pages"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("0 pages selected") }, "box-select escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("reorderable-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "reorderable-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Book order") && tt.HasExactText("Cover") &&
				tt.HasExactText("Introduction") && tt.HasExactText("Field notes") &&
				tt.HasExactText("Credits")
		}, "reorderable mount")
		if _, ok := tt.AccessByRole(ui.RoleList, "Book order"); !ok {
			t.Fatalf("reorderable list role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.Find("Drag Cover"); ok {
			t.Fatalf("reorderable list still exposes an accessible drag handle")
		}
		coverBefore, _ := tt.Find("Cover")
		if err := tt.Focus("Book order"); err != nil {
			t.Fatal(err)
		}
		tt.Key(ui.Alt, ui.KeyUp)
		waitGallery(t, tt, ins, func() bool {
			intro, okIntro := tt.Find("Introduction")
			cover, okCover := tt.Find("Cover")
			return okIntro && okCover && intro.Y < cover.Y
		}, "reorderable keyboard reorder")
		waitGallery(t, tt, ins, func() bool {
			intro, okIntro := tt.Find("Introduction")
			cover, okCover := tt.Find("Cover")
			if !okIntro || !okCover {
				return false
			}
			dy := cover.Y - (intro.Y + 40)
			return dy > -0.5 && dy < 0.5
		}, "reorderable keyboard reorder settled")
		coverNow, _ := tt.Find("Cover")
		credits, _ := tt.Find("Credits")
		tt.Drag(
			ui.Point{X: coverNow.Center().X, Y: coverNow.Center().Y},
			ui.Point{X: credits.Center().X, Y: credits.Y + credits.H + 4},
		)
		waitGallery(t, tt, ins, func() bool {
			after, ok := tt.Find("Cover")
			return ok && after.Y > coverBefore.Y+40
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
			return tt.HasExactText("mygoui") && tt.HasExactText("chrome.go") && tt.HasExactText("titlebar.go")
		}, "uiarc tree mount")
		if _, ok := tt.AccessByRole(ui.RoleTree, "Repository tree"); !ok {
			t.Fatalf("uiarc tree role missing; access=%v", tt.AccessAll())
		}
		root, _ := tt.AccessByRole(ui.RoleTree, "Repository tree")
		if !root.Focusable {
			t.Fatalf("uiarc tree root should be focusable: %+v", root)
		}
		if err := tt.Click("chrome.go"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			row, ok := tt.AccessByRole(ui.RoleTreeItem, "chrome.go")
			return ok && row.Selected && row.Focusable
		}, "uiarc tree select")
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleButton && (a.Name == "Collapse internal" || a.Name == "Expand internal") {
				t.Fatalf("tree rows should expose no indicator button: %+v", a)
			}
		}
		// Keyboard collapse internal hides its nested gallery children.
		if err := tt.Focus("internal"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyLeft)
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("chrome.go") }, "uiarc tree keyboard collapse")
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("chrome.go") }, "uiarc tree keyboard expand")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-tree-table", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:tree-table")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Platform") && tt.HasExactText("API gateway") &&
				tt.HasExactText("api-prod") && tt.HasExactText("Select rows to total their spend")
		}, "uiarc tree table mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Service spend tree"); !ok {
			t.Fatalf("uiarc tree table group role missing; access=%v", tt.AccessAll())
		}
		if tt.HasExactText("warehouse-pg") {
			t.Fatalf("collapsed Data branch should hide warehouse-pg")
		}
		clickAccess(t, tt, ins, ui.RoleButton, "Select api-prod")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("1 service(s) selected · $1,840/mo")
		}, "uiarc tree table leaf selection summary")
		clickAccess(t, tt, ins, ui.RoleButton, "Select API gateway")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("2 service(s) selected · $2,150/mo")
		}, "uiarc tree table tri-state subtree selection")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "Select all rows")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("9 service(s) selected · $9,835/mo")
		}, "uiarc tree table select all")
		clickAccess(t, tt, ins, ui.RoleButton, "Clear")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Select rows to total their spend")
		}, "uiarc tree table clear selection")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "Monthly")
		waitGallery(t, tt, ins, func() bool {
			growth, okG := tt.Find("Growth")
			platform, okP := tt.Find("Platform")
			return okG && okP && growth.Y < platform.Y
		}, "uiarc tree table sort ascending by Monthly")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "Monthly")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "Monthly")
		clickAccess(t, tt, ins, ui.RoleButton, "Reset")
		waitGallery(t, tt, ins, func() bool {
			platform, okP := tt.Find("Platform")
			growth, okG := tt.Find("Growth")
			return okP && okG && platform.Y < growth.Y && !tt.HasExactText("warehouse-pg")
		}, "uiarc tree table reset restores expansion and sort")
		clickAccess(t, tt, ins, ui.RoleButton, "Expand or collapse all")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("warehouse-pg") }, "uiarc tree table expand all")
		clickAccess(t, tt, ins, ui.RoleButton, "Expand or collapse all")
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("warehouse-pg") }, "uiarc tree table collapse all")
		clickAccess(t, tt, ins, ui.RoleButton, "Reset")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("api-prod") }, "uiarc tree table reset")
		focusedTree := false
		for attempt := 0; attempt < 12 && !focusedTree; attempt++ {
			for _, info := range tt.AccessAll() {
				if info.Role == ui.RoleTreeGrid && info.Focused {
					focusedTree = true
					break
				}
			}
			if !focusedTree {
				tt.Key(0, ui.KeyTab)
				tt.Frame()
			}
		}
		if !focusedTree {
			t.Fatalf("tree table treegrid did not take focus; access=%v", tt.AccessAll())
		}
		tt.Key(0, ui.KeyHome)
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("5 service(s) selected · $4,450/mo")
		}, "uiarc tree table keyboard space selects focused subtree")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-virtual-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:virtual-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deployment #00001") && tt.HasExactText("Jump to #5000") &&
				tt.HasExactText("Ready")
		}, "uiarc virtual list mount")
		if root, ok := tt.AccessByRole(ui.RoleList, "Virtual rows"); !ok || !root.Focusable {
			t.Fatalf("uiarc virtual list role missing or unfocusable; root=%+v ok=%v access=%v", root, ok, tt.AccessAll())
		}
		if first, ok := tt.AccessByRole(ui.RoleListItem, "Deployment #00001"); !ok || !first.Focusable || !first.Selected {
			t.Fatalf("uiarc virtual list selected row ARIA = %+v ok=%v", first, ok)
		}
		if second, ok := tt.AccessByRole(ui.RoleListItem, "Deployment #00002"); !ok || !second.Focusable || second.Selected {
			t.Fatalf("uiarc virtual list second row ARIA = %+v ok=%v", second, ok)
		}
		clickAccess(t, tt, ins, ui.RoleButton, "Jump to #5000")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deployment #05000") && !tt.HasExactText("Deployment #00001")
		}, "uiarc virtual list jump to 5000")
		clickAccess(t, tt, ins, ui.RoleButton, "Jump to end")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deployment #10000")
		}, "uiarc virtual list jump to end")
		clickAccess(t, tt, ins, ui.RoleButton, "Jump to top")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deployment #00001")
		}, "uiarc virtual list jump to top")
		if err := tt.Focus("Virtual rows"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			row, ok := tt.AccessByRole(ui.RoleListItem, "Deployment #00002")
			return ok && row.Selected && row.Focused
		}, "uiarc virtual list keyboard selection")
		tt.Key(0, ui.KeyPageDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deployment #00007")
		}, "uiarc virtual list page down")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-reorderable-list", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:reorderable-list")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-reorder: audit,titlebar,stage,retina") &&
				tt.HasExactText("Audit tokens") && tt.HasExactText("01") && tt.HasExactText("04")
		}, "uiarc reorder mount")
		if _, ok := tt.AccessByRole(ui.RoleList, "Milestone checklist"); !ok {
			t.Fatalf("uiarc reorder list role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.Find("Drag Unify titlebar chrome"); ok {
			t.Fatalf("uiarc reorder exposes an accessible drag handle")
		}
		titlebar, _ := tt.Find("Unify titlebar chrome")
		tt.ClickAt(titlebar.Center())
		tt.Key(ui.Alt, ui.KeyDown)
		tt.Key(ui.Alt, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-reorder: audit,stage,retina,titlebar")
		}, "uiarc reorder keyboard move")
		waitGallery(t, tt, ins, func() bool {
			audit, okAudit := tt.Find("Audit tokens")
			stage, okStage := tt.Find("Build 3-column stage")
			if !okAudit || !okStage {
				return false
			}
			dy := stage.Y - (audit.Y + 56)
			return dy > -0.5 && dy < 0.5
		}, "uiarc reorder keyboard settled")
		audit, _ := tt.Find("Audit tokens")
		stage, _ := tt.Find("Build 3-column stage")
		tt.Drag(
			ui.Point{X: audit.Center().X, Y: audit.Center().Y},
			ui.Point{X: stage.Center().X, Y: stage.Y + stage.H + 4},
		)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("uiarc-reorder: stage,audit,retina,titlebar")
		}, "uiarc reorder pointer drag")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-data-table", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:data-table")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 00001") && tt.HasExactText("Record 00002")
		}, "uiarc data table mount")
		if _, ok := tt.AccessByRole(ui.RoleTable, "Records"); !ok {
			t.Fatalf("uiarc data table role missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "ID")
		waitGallery(t, tt, ins, func() bool {
			a, okA := tt.Find("Record 00001")
			b, okB := tt.Find("Record 00002")
			return okA && okB && a.Y < b.Y
		}, "uiarc data table sort ascending")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "ID")
		waitGallery(t, tt, ins, func() bool {
			a, okA := tt.Find("Record 10000")
			b, okB := tt.Find("Record 09999")
			return okA && okB && a.Y < b.Y
		}, "uiarc data table sort descending")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "ID")
		waitGallery(t, tt, ins, func() bool {
			a, okA := tt.Find("Record 00001")
			b, okB := tt.Find("Record 00002")
			return okA && okB && a.Y < b.Y
		}, "uiarc data table sort cleared")
		clickAccess(t, tt, ins, ui.RoleButton, "First row")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 00001") && !tt.HasExactText("Record 00002")
		}, "uiarc data table first row filter")
		clickAccess(t, tt, ins, ui.RoleButton, "Last row")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 10000") && !tt.HasExactText("Record 00001")
		}, "uiarc data table last row filter")
		clickAccess(t, tt, ins, ui.RoleButton, "Edit Record 10000")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTextField, "Edit record 10000")
			return ok
		}, "uiarc data table inline edit input")
		if err := tt.Focus("Edit record 10000"); err != nil {
			t.Fatal(err)
		}
		tt.Type("X")
		clickAccess(t, tt, ins, ui.RoleButton, "Save")
		waitGallery(t, tt, ins, func() bool {
			return hasAnyTextContaining(tt, "Record 10000X")
		}, "uiarc data table inline edit saved")
		closeLabPage(t, ins, tt)
	})

	t.Run("filter-toolbar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:filter-toolbar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=status") &&
				tt.HasExactText("Status") && tt.HasExactText("Active") &&
				tt.HasExactText("1 filter(s) active") && tt.HasExactText("Add filter")
		}, "filter toolbar mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Service filters"); !ok {
			t.Fatalf("filter toolbar group role missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleButton, "Remove Status")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=none") && tt.HasExactText("0 filter(s) active")
		}, "filter toolbar remove chip")
		if err := tt.Click("Add filter"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Region")
			return ok
		}, "filter toolbar add popover fields")
		clickAccess(t, tt, ins, ui.RoleButton, "Status")
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Archived")
			return ok
		}, "filter toolbar add popover options")
		clickAccess(t, tt, ins, ui.RoleButton, "Paused")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=status") &&
				tt.HasExactText("Paused") && tt.HasExactText("1 filter(s) active")
		}, "filter toolbar add option chip")
		focusRole(t, tt, ins, ui.RoleTextField, "Search")
		tt.Type("api")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=api filters=status")
		}, "filter toolbar search")
		clickAccess(t, tt, ins, ui.RoleButton, "Clear all")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filter-toolbar: q=- filters=none") && tt.HasExactText("0 filter(s) active")
		}, "filter toolbar clear all")
		closeLabPage(t, ins, tt)
	})

	t.Run("filterable-collection", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:filterable-collection")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filterable: q=- selected=TreeTable") &&
				tt.HasExactText("TreeTable") && tt.HasExactText("DataTable") && tt.HasExactText("TitleBar")
		}, "filterable collection mount")
		if _, ok := tt.AccessByRole(ui.RoleList, "Components"); !ok {
			t.Fatalf("filterable listbox role missing; access=%v", tt.AccessAll())
		}
		clickAccess(t, tt, ins, ui.RoleListItem, "DataTable")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filterable: q=- selected=DataTable")
		}, "filterable selection click")
		if err := tt.Focus("Components"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyDown)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filterable: q=- selected=FilterToolbar")
		}, "filterable keyboard navigation")
		if err := tt.Focus("Search components"); err != nil {
			t.Fatal(err)
		}
		tt.Type("zzz")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("No matching component") && !tt.HasExactText("TitleBar")
		}, "filterable empty state")
		for range 3 {
			tt.Key(0, ui.KeyBackspace)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("filterable: q=- selected=FilterToolbar") && tt.HasExactText("TitleBar")
		}, "filterable search cleared")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-scroll-area", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc:scroll-area")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Solid surface") && tt.HasExactText("Transparent") &&
				tt.HasExactText("Review requested") && tt.HasExactText("Branch archived") &&
				tt.HasExactText("09:12")
		}, "uiarc scroll area mount")
		before := tt.Image()
		bufBefore := append([]byte(nil), before.Pix...)
		if rect, ok := tt.Find("Solid surface activity"); ok {
			tt.Scroll(ui.Point{X: rect.Center().X, Y: rect.Center().Y}, 0, 120)
		}
		tt.Frame()
		after := tt.Image()
		if bytes.Equal(bufBefore, after.Pix) {
			t.Fatalf("scroll area wheel did not scroll its viewport")
		}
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
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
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
		return tt.HasExactText("A table with nested rows, tri-state selection, hierarchy-preserving sort, and lazy-loaded children.") &&
			tt.HasExactText("Service spend tree") &&
			tt.HasExactText("Select rows to total their spend")
	}, "UIArc Tree table page")
	clickAccess(t, tt, ins, ui.RoleButton, "Select api-prod")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 service(s) selected · $1,840/mo")
	}, "UIArc Tree table selection from gallery")

	// UIArc Scroll area now routes to its own page with the two faded frames.
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-line-chart")
		return ok
	}, "UIArc filter cleared after tree table")
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatal(err)
	}
	tt.Type("Scroll area")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-scroll-area")
		return item
	}, "filtered UIArc Scroll area")
	if err := tt.Click("nav-scroll-area"); err != nil {
		t.Fatal(err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Edges fade only where there’s more to scroll. Try the same list on two backgrounds.") &&
			tt.HasExactText("Solid surface") && tt.HasExactText("Transparent")
	}, "UIArc Scroll area page")
}
