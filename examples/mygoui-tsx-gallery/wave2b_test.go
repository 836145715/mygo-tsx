package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 2B component parity regressions: SearchInput and PasswordInput match
// mygoui v0.6.0 group/toggle accessibility, clear hit-slop/focus retention and
// reveal toggle semantics in a headless Tester (no visible window).
func TestComponentLabWave2BSearchPassword(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc/search-input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "search-input")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Filter items") && tt.HasExactText("Matches: TreeTable, TreeView")
		}, "search input mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Filter items"); ok {
			t.Fatalf("search shell must stay an unnamed group; access=%v", tt.AccessAll())
		}
		field := acceptAccess(t, tt, ui.RoleTextField, "Filter items")
		if field.Value != "tree" {
			t.Fatalf("search field value = %q", field.Value)
		}
		clear := acceptAccess(t, tt, ui.RoleButton, "Clear")
		// HitSlop(4) lets a click just above the 24px Clear button clear.
		tt.ClickAt(ui.Point{X: clear.Bounds.Center().X, Y: clear.Bounds.Y - 3})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Matches: TreeTable, TreeView, DataTable, Select, CodeBlock, ToastStack")
		}, "search hit-slop clear")
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleTextField, "Filter items")
			return ok && info.Value == "" && info.Focused
		}, "search clear keeps focus")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); ok {
			t.Fatalf("Clear button should hide when query is empty")
		}
		if err := tt.Focus("Filter items"); err != nil {
			t.Fatal(err)
		}
		tt.Type("Tree")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Matches: TreeTable, TreeView") }, "search retype")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleTextField, "Filter items")
			return ok && info.Value == "" && info.Focused
		}, "search Escape clears")
		closeLabPage(t, ins, tt)
	})

	t.Run("controls/password-field", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "password-field")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("password: hunter2 / hidden")
		}, "password mount")
		field := acceptAccess(t, tt, ui.RoleTextField, "Password")
		if !field.Password {
			t.Fatalf("masked field should report Password: %+v", field)
		}
		toggle := acceptAccess(t, tt, ui.RoleToggleButton, "Show password")
		if toggle.Checked || toggle.Expanded || toggle.Focused {
			t.Fatalf("reveal toggle default = %+v", toggle)
		}
		if err := tt.Click("Show password"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			at, ok := tt.AccessByRole(ui.RoleToggleButton, "Show password")
			if !ok || !at.Checked || at.Expanded || at.Focused {
				return false
			}
			f, fok := tt.AccessByRole(ui.RoleTextField, "Password")
			return fok && !f.Password && f.Value == "hunter2"
		}, "password revealed")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("password: hunter2 / shown") }, "password shown state")
		if err := tt.Click("Show password"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			at, ok := tt.AccessByRole(ui.RoleToggleButton, "Show password")
			if !ok || at.Checked {
				return false
			}
			f, fok := tt.AccessByRole(ui.RoleTextField, "Password")
			return fok && f.Password
		}, "password hidden again")
		if err := tt.Click("Clear password"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("password: (empty) / hidden")
		}, "password cleared")
		closeLabPage(t, ins, tt)
	})
}
