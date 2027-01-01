package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 6B regression: listbox focus/typeahead model and combobox focus-open /
// Toggle filtering semantics match the mygoui v0.6.0 reference behavior.
func TestWave6BPickersFeedbackParity(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("listbox-focus-and-typeahead", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "listbox")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Medium") }, "listbox mount")
		list, ok := tt.AccessByRole(ui.RoleList, "Size")
		if !ok || !list.Focusable {
			t.Fatalf("listbox container should be the focusable listbox: %+v ok=%v all=%v", list, ok, tt.AccessAll())
		}
		opt, ok := tt.AccessByRole(ui.RoleListItem, "Medium")
		if !ok || !opt.Selected || opt.Focusable {
			t.Fatalf("listbox options must be non-focusable rows: %+v ok=%v", opt, ok)
		}
		if err := tt.Click("Large"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Large") }, "listbox click")
		if err := tt.Focus("Size"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyHome)
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Small") }, "listbox Home Space")
		tt.Key(0, ui.KeyEnd)
		tt.Key(0, ui.KeyUp)
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Medium") }, "listbox End Up Enter")
		tt.Key(0, ui.KeyS)
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Small") }, "listbox typeahead S Enter")
		closeLabPage(t, ins, tt)
	})

	t.Run("combobox-focus-toggle-filter", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "combobox")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: (empty)")
		}, "combobox mount")
		edit, ok := tt.AccessByRole(ui.RoleComboBox, "Framework")
		if !ok || !edit.Focusable || edit.Expanded {
			t.Fatalf("combobox editor default ARIA = %+v ok=%v", edit, ok)
		}
		if err := tt.Focus("Framework"); err != nil {
			t.Fatal(err)
		}
		tt.Frame()
		if _, opened := tt.AccessByRole(ui.RoleList, ""); opened {
			t.Fatalf("focus alone must not open the combobox panel: %q", tt.Texts())
		}
		tt.Type("sv")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: sv") && tt.HasExactText("Svelte")
		}, "combobox filtered")
		panel, ok := tt.AccessByRole(ui.RoleList, "")
		if !ok || panel.Focusable {
			t.Fatalf("combobox panel should be an unnamed non-focusable listbox: %+v ok=%v", panel, ok)
		}
		if _, named := tt.AccessByRole(ui.RoleList, "Framework"); named {
			t.Fatalf("combobox panel must not be named by the editor label")
		}
		if opt, ok := tt.AccessByRole(ui.RoleListItem, "Svelte"); !ok || opt.Focusable {
			t.Fatalf("combobox option should be a non-focusable row: %+v ok=%v", opt, ok)
		}
		if err := tt.Click("Svelte"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: Svelte / query: Svelte")
		}, "combobox chosen")
		if _, opened := tt.AccessByRole(ui.RoleList, ""); opened {
			t.Fatalf("combobox panel should close after choice")
		}
		if err := tt.Click("Toggle options"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "")
			return ok
		}, "combobox toggle open")
		for _, name := range []string{"React", "Vue", "Svelte", "Solid"} {
			if _, ok := tt.AccessByRole(ui.RoleListItem, name); !ok {
				t.Fatalf("toggle open should show full option list, missing %q; texts=%q", name, tt.Texts())
			}
		}
		if opt, ok := tt.AccessByRole(ui.RoleListItem, "Svelte"); !ok || !opt.Selected {
			t.Fatalf("committed option should stay selected on toggle open: %+v ok=%v", opt, ok)
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "")
			return !ok
		}, "combobox Escape close")
		if !tt.HasExactText("combobox: Svelte / query: Svelte") {
			t.Fatalf("Escape should restore committed value in draft: %q", tt.Texts())
		}
		closeLabPage(t, ins, tt)
	})
}
