package mygo

import (
	"testing"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

// TestAdapterActiveDescendantLifecycle covers the generic aria-activedescendant
// binding: container real focus, non-focusable options, pending target mount
// flush, reactive highlight updates, reset clearing, imperative node action
// and target unmount cleanup.
func TestAdapterActiveDescendantLifecycle(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(300), "h": float64(240)},
			2: {"w": float64(220), "h": float64(120), "bg": "#ffffff"},
			3: {"w": float64(220), "h": float64(32), "bg": "#eeeeee"},
		}},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Box", map[string]any{
			"role":             "listbox",
			"label":            "Options",
			"focusable":        true,
			"style":            float64(2),
			"activeDescendant": map[string]any{"id": float64(4)},
		}),
		createNodeOp(3, "Box", map[string]any{
			"role": "option", "label": "Alpha", "style": float64(3),
		}),
		createNodeOp(4, "Box", map[string]any{
			"role": "option", "label": "Beta", "style": float64(3),
		}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(2, 4),
	)
	tt := ui.NewTester(func() { a.Render() }, 320, 260)
	tt.Frame()

	// Before the container has real keyboard focus, no active descendant holds
	// assistive-technology focus.
	beta, ok := tt.AccessByRole(ui.RoleListItem, "Beta")
	if !ok {
		t.Fatalf("Beta option missing; access=%v", tt.AccessAll())
	}
	if beta.Focusable || beta.Focused {
		t.Fatalf("unfocused container option state = %+v", beta)
	}

	if err := tt.Focus("Options"); err != nil {
		t.Fatalf("focus listbox: %v", err)
	}
	tt.Frame()
	if !tt.Focused("Options") {
		t.Fatal("listbox lost real keyboard focus")
	}

	// The pending activeDescendant target was applied when option 4 built.
	beta, ok = tt.AccessByRole(ui.RoleListItem, "Beta")
	if !ok {
		t.Fatalf("Beta option missing after focus; access=%v", tt.AccessAll())
	}
	if !beta.Focused || beta.Focusable {
		t.Fatalf("Beta after focus = %+v (want Focused=true Focusable=false)", beta)
	}
	alpha, ok := tt.AccessByRole(ui.RoleListItem, "Alpha")
	if !ok {
		t.Fatalf("Alpha option missing; access=%v", tt.AccessAll())
	}
	if alpha.Focused || alpha.Focusable {
		t.Fatalf("Alpha while Beta highlighted = %+v", alpha)
	}
	list, ok := tt.AccessByRole(ui.RoleList, "Options")
	if !ok {
		t.Fatalf("Options list missing; access=%v", tt.AccessAll())
	}
	if list.Focused {
		t.Fatalf("list should hand AT focus to active descendant: %+v", list)
	}
	if !list.Focusable {
		t.Fatalf("list is not focusable: %+v", list)
	}

	// Reactive highlight update flows to the native active descendant without
	// stealing real focus from the container.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "activeDescendant", Value: map[string]any{"id": float64(3)}})
	tt.Frame()
	if !tt.Focused("Options") {
		t.Fatal("highlight update stole real focus from listbox")
	}
	alpha, _ = tt.AccessByRole(ui.RoleListItem, "Alpha")
	beta, _ = tt.AccessByRole(ui.RoleListItem, "Beta")
	if !alpha.Focused || beta.Focused {
		t.Fatalf("after reactive update: alpha=%+v beta=%+v", alpha, beta)
	}

	// Resetting the prop clears the active descendant; AT focus returns to the
	// focused container.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "activeDescendant", Value: nil})
	tt.Frame()
	if !tt.Focused("Options") {
		t.Fatal("reset stole real focus from listbox")
	}
	list, _ = tt.AccessByRole(ui.RoleList, "Options")
	if !list.Focused {
		t.Fatalf("list after reset did not regain AT focus: %+v", list)
	}
	alpha, _ = tt.AccessByRole(ui.RoleListItem, "Alpha")
	if alpha.Focused {
		t.Fatalf("alpha still focused after reset: %+v", alpha)
	}

	// Imperative NodeActionHost path sets and clears the active descendant.
	a.SetActiveDescendantNode(2, 4)
	tt.Frame()
	if !tt.Focused("Options") {
		t.Fatal("imperative action stole real focus from listbox")
	}
	beta, _ = tt.AccessByRole(ui.RoleListItem, "Beta")
	if !beta.Focused {
		t.Fatalf("imperative setActiveDescendant not applied: %+v", beta)
	}
	a.SetActiveDescendantNode(2, 0)
	tt.Frame()
	list, _ = tt.AccessByRole(ui.RoleList, "Options")
	if !list.Focused {
		t.Fatalf("imperative clear did not restore list AT focus: %+v", list)
	}

	// Targeting a queued option that unmounts before building drops the pending
	// relation; unmounting an active target clears the container relation.
	a.SetActiveDescendantNode(2, 4)
	tt.Frame()
	beta, _ = tt.AccessByRole(ui.RoleListItem, "Beta")
	if !beta.Focused {
		t.Fatalf("setup for unmount failed: %+v", beta)
	}
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveChild, Parent: 2, Child: 4})
	tt.Frame()
	if !tt.Focused("Options") {
		t.Fatal("target unmount moved real focus off listbox")
	}
	if _, ok := tt.AccessByRole(ui.RoleListItem, "Beta"); ok {
		t.Fatal("Beta still present after unmount")
	}
	list, _ = tt.AccessByRole(ui.RoleList, "Options")
	if !list.Focused {
		t.Fatalf("list after active target unmount = %+v, want AT focus returned", list)
	}
	if len(a.pendingRelations) != 0 {
		t.Fatalf("pending relations not cleaned after unmount: %#v", a.pendingRelations)
	}
}

// TestAdapterActiveDescendantImperativeBeforePanelBuild covers setting the
// active descendant while an overlay's panel children are still unbuilt (the
// container and target elements are created on the first open frame, as a
// command palette over an initially closed Overlay).
func TestAdapterActiveDescendantImperativeBeforePanelBuild(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a,
		createNodeOp(1, "Column", map[string]any{}),
		createNodeOp(2, "Overlay", map[string]any{
			"open": false, "triggerMode": "manual", "role": "menu", "label": "Palette",
		}),
		createNodeOp(3, "Input", map[string]any{
			"role": "combobox", "label": "Search", "focusable": true, "value": "",
		}),
		createNodeOp(4, "Row", map[string]any{"role": "option", "label": "Alpha"}),
		createNodeOp(5, "Row", map[string]any{"role": "option", "label": "Beta"}),
		insertChildOp(1, 2),
		insertChildOp(2, 3),
		insertChildOp(2, 4),
		insertChildOp(2, 5),
	)
	tt := ui.NewTester(func() { a.Render() }, 320, 240)
	tt.Frame()
	// Panel children are deferred while the overlay is closed.
	a.SetActiveDescendantNode(3, 5)
	tt.Frame()
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "open", Value: true})
	tt.Frame()
	tt.Frame()
	if err := tt.Focus("Search"); err != nil {
		t.Fatalf("focus combobox: %v", err)
	}
	tt.Frame()
	beta, ok := tt.AccessByRole(ui.RoleListItem, "Beta")
	if !ok {
		t.Fatalf("Beta option missing; access=%v", tt.AccessAll())
	}
	if !beta.Focused || beta.Focusable {
		t.Fatalf("Beta active descendant = %+v (want Focused=true Focusable=false)", beta)
	}
	search, ok := tt.AccessByRole(ui.RoleComboBox, "Search")
	if !ok {
		t.Fatalf("Search combobox missing; access=%v", tt.AccessAll())
	}
	if search.Focused {
		t.Fatalf("combobox should hand AT focus to active descendant: %+v", search)
	}
}
