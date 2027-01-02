package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

// Wave 11C: focused interaction regressions for reference steps and
// document-tabs semantics (selection, disabled/current, keyboard, dirty close,
// history restore and accessible descriptions).

func TestWave11CStepsInteraction(t *testing.T) {
	h := newAcceptHarness(t)

	t.Run("current-focusable-and-text-selects", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("steps", false, ""))
		settleAccept(tt)
		current, ok := tt.AccessByRole(ui.RoleButton, "Access keys")
		if !ok {
			t.Fatalf("missing current step Access keys; all=%+v", tt.AccessAll())
		}
		if (!current.Selected && !current.Checked) || current.Disabled || !current.Focusable {
			t.Fatalf("current step should be selected, enabled and focusable: %+v", current)
		}
		upcoming, ok := tt.AccessByRole(ui.RoleButton, "Deploy")
		if !ok || !upcoming.Disabled {
			t.Fatalf("upcoming step should be disabled: %+v ok=%v", upcoming, ok)
		}
		// Reference assigns OnClick to the text column box, so clicking a
		// step's description selects that step.
		if err := tt.Click("Name and region"); err != nil {
			t.Fatalf("click Workspace description: %v", err)
		}
		deepWait(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Workspace")
			return ok && (info.Selected || info.Checked)
		}, "steps description selects Workspace")
		if back, ok := tt.AccessByRole(ui.RoleButton, "Back"); !ok || !back.Disabled {
			t.Fatalf("Back should be disabled at step0: %+v ok=%v", back, ok)
		}
		h.close(ins, tt)
	})

	t.Run("complete-out-of-range-current", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("steps", false, "complete"))
		settleAccept(tt)
		for _, name := range []string{"Workspace", "Access keys", "Deploy"} {
			info, ok := tt.AccessByRole(ui.RoleButton, name)
			if !ok {
				t.Fatalf("missing step %q; all=%+v", name, tt.AccessAll())
			}
			if info.Selected || info.Checked {
				t.Fatalf("complete current=3 should leave no current step: %s=%+v", name, info)
			}
		}
		if next, ok := tt.AccessByRole(ui.RoleButton, "Next step"); !ok || !next.Disabled {
			t.Fatalf("Next step should be disabled when complete: %+v ok=%v", next, ok)
		}
		h.close(ins, tt)
	})

	t.Run("vertical-non-clickable-has-no-listitems", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("steps", false, "vertical-error"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleList, "Build pipeline"); !ok {
			t.Fatalf("missing Build pipeline list; all=%+v", tt.AccessAll())
		}
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RoleListItem {
				t.Fatalf("reference vertical steps without OnSelect expose no list items: %+v", a)
			}
		}
		h.close(ins, tt)
	})
}

func TestWave11CDocumentTabsInteraction(t *testing.T) {
	h := newAcceptHarness(t)

	t.Run("keyboard-tab-delete-and-restore", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("document-tabs", false, ""))
		settleAccept(tt)
		for name, desc := range map[string]string{"README.md": "Pinned", "actions.go": "Unsaved changes"} {
			info, ok := tt.AccessByRole(ui.RoleTab, name)
			if !ok || info.Description != desc {
				t.Fatalf("tab %q description=%q want %q; all=%+v", name, info.Description, desc, tt.AccessAll())
			}
		}
		for _, a := range tt.AccessAll() {
			if a.Name == "Close tab tokens.go" && a.Role == ui.RoleButton {
				t.Fatalf("close controls should be hidden from accessibility: %+v", a)
			}
		}
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if active, ok := tt.AccessByRole(ui.RoleTab, "actions.go"); !ok || !active.Focused {
			t.Fatalf("Tab should focus active tab actions.go: %+v ok=%v", active, ok)
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		if active, ok := tt.AccessByRole(ui.RoleTab, "tokens.go"); !ok || !active.Selected || !active.Focused {
			t.Fatalf("Right should select and focus tokens.go: %+v ok=%v", active, ok)
		}
		tt.Key(0, ui.KeyDelete)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Active document: tokens.go") }, "document-tabs Delete closes tokens")
		if _, ok := tt.AccessByRole(ui.RoleTab, "tokens.go"); ok {
			t.Fatalf("tokens.go should be closed")
		}
		deepWait(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Reopen closed tab")
			return ok && info.Description == "Reopen closed tab"
		}, "document-tabs Reopen button")
		if err := tt.Click("Reopen closed tab"); err != nil {
			t.Fatalf("click Reopen closed tab: %v", err)
		}
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active document: tokens.go") }, "document-tabs reopen tokens")
		if info, ok := tt.AccessByRole(ui.RoleTab, "tokens.go"); !ok || !info.Selected {
			t.Fatalf("reopened tokens.go should be selected: %+v ok=%v", info, ok)
		}
		h.close(ins, tt)
	})

	t.Run("dirty-close-prompt-cancel-and-confirm", func(t *testing.T) {
		ins, tt := h.mount(deepPickProps("document-tabs", false, ""))
		settleAccept(tt)
		if err := tt.Click("Close tab actions.go"); err != nil {
			t.Fatalf("click dirty close: %v", err)
		}
		deepWait(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Close without saving?")
			return ok
		}, "document-tabs dirty prompt")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatalf("click Cancel: %v", err)
		}
		deepWait(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleTab, "actions.go")
			return ok
		}, "document-tabs cancel keeps tab")
		if err := tt.Click("Close tab actions.go"); err != nil {
			t.Fatalf("click dirty close again: %v", err)
		}
		deepWait(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Close without saving?")
			return ok
		}, "document-tabs dirty prompt again")
		if err := tt.Click("Close without saving"); err != nil {
			t.Fatalf("click Close without saving: %v", err)
		}
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Active document: actions.go") }, "document-tabs confirm close")
		if _, ok := tt.AccessByRole(ui.RoleTab, "actions.go"); ok {
			t.Fatalf("actions.go should close after confirmation")
		}
		deepWait(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Reopen closed tab")
			return ok
		}, "document-tabs Reopen after dirty close")
		h.close(ins, tt)
	})
}
