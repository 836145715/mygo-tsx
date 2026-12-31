package main

import (
	"math"
	"testing"

	"github.com/egoist/mygo/ui"
)

func approxBounds(t *testing.T, label string, got ui.Rect, x, y, w, h float32) {
	t.Helper()
	vals := []struct {
		name      string
		got, want float32
	}{
		{"x", got.X, x},
		{"y", got.Y, y},
		{"w", got.W, w},
		{"h", got.H, h},
	}
	for _, v := range vals {
		if math.Abs(float64(v.got-v.want)) > 0.1 {
			t.Fatalf("%s bounds %+v != want (%v,%v,%v,%v) (%s=%v)", label, got, x, y, w, h, v.name, v.got)
		}
	}
}

func TestNumberDecimalInputParity(t *testing.T) {
	h := newAcceptHarness(t)
	// NumberInput: unlabeled shell group, clickable mid group, non-focusable
	// stepper buttons, editor with range/step and attrs-only editor bounds.
	{
		ins, tt := h.mount(map[string]any{"component": "number-input", "dark": false, "value": 20})
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		all := tt.AccessAll()
		groups := 0
		for _, a := range all {
			if a.Role == ui.RoleGroup && a.Name == "" {
				groups++
				approxBounds(t, "number mid group", a.Bounds, 65, 29, 178, 34)
			}
			if a.Role == ui.RoleGroup && a.Name == "Accept number input" {
				t.Fatalf("number shell group must not be named: %+v", a)
			}
			if a.Role == ui.RoleButton && (a.Name == "Decrease" || a.Name == "Increase") {
				if a.Focusable {
					t.Fatalf("number stepper %q must not be focusable: %+v", a.Name, a)
				}
				approxBounds(t, "number stepper", a.Bounds, a.Bounds.X, 29, 34, 34)
			}
		}
		if groups != 1 {
			t.Fatalf("number input groups = %d, want 1; access=%+v", groups, all)
		}
		field := requireAccess(t, tt, ui.RoleTextField, "Accept number input")
		approxBounds(t, "number field", field.Bounds, 65, 36.689453, 178, 18.621094)
		if field.Min != 0 || field.Max != 100 || field.Now != 20 || field.Step != 5 {
			t.Fatalf("number field range = %+v", field)
		}
		// Plain Up steps by 5 from the focused editor.
		tt.ClickAt(field.Bounds.Center())
		tt.Frame()
		tt.Key(0, ui.KeyUp)
		tt.Frame()
		waitAcceptText(t, tt, ins, "number: 25")
		if f := requireAccess(t, tt, ui.RoleTextField, "Accept number input"); f.Value != "25" || f.Now != 25 {
			t.Fatalf("number field after Up = %+v", f)
		}
		h.close(ins, tt)
	}
	// NumberInput invalid prop marks the editor while keeping the reference
	// shell without a full danger border.
	{
		ins, tt := h.mount(map[string]any{"component": "number-input", "dark": false, "value": 20, "invalid": true})
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		if f := requireAccess(t, tt, ui.RoleTextField, "Accept number input"); !f.Invalid {
			t.Fatalf("number invalid field = %+v", f)
		}
		h.close(ins, tt)
	}
	// DecimalInput: measured affix editor bounds, range/step, and Up step using
	// the runtime key name "up".
	{
		ins, tt := h.mount(map[string]any{"component": "decimal-input", "dark": false, "text": "49.50"})
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		all := tt.AccessAll()
		groups := 0
		for _, a := range all {
			if a.Role == ui.RoleGroup && a.Name == "" {
				groups++
				approxBounds(t, "decimal mid group", a.Bounds, 65, 29, 178, 34)
			}
			if a.Role == ui.RoleGroup && a.Name == "Accept decimal input" {
				t.Fatalf("decimal shell group must not be named: %+v", a)
			}
			if a.Role == ui.RoleButton && (a.Name == "Decrease" || a.Name == "Increase") {
				if a.Focusable {
					t.Fatalf("decimal stepper %q must not be focusable: %+v", a.Name, a)
				}
			}
		}
		if groups != 1 {
			t.Fatalf("decimal input groups = %d, want 1; access=%+v", groups, all)
		}
		prefix := requireAccess(t, tt, ui.RoleText, "$")
		approxBounds(t, "decimal prefix", prefix.Bounds, 128.99316, 36.689453, 7.546875, 18.621094)
		field := requireAccess(t, tt, ui.RoleTextField, "Accept decimal input")
		approxBounds(t, "decimal field", field.Bounds, 138.54004, 29, 40.466797, 34)
		if field.Min != 0 || field.Max != 100 || field.Now != 49.5 || field.Step != 1 {
			t.Fatalf("decimal field range = %+v", field)
		}
		tt.ClickAt(field.Bounds.Center())
		tt.Frame()
		tt.Key(0, ui.KeyUp)
		tt.Frame()
		waitAcceptText(t, tt, ins, "amount: 50.50")
		if f := requireAccess(t, tt, ui.RoleTextField, "Accept decimal input"); f.Value != "50.50" || f.Now != 50.5 {
			t.Fatalf("decimal field after Up = %+v", f)
		}
		h.close(ins, tt)
	}
	// DecimalInput invalid prop marks the editor while keeping the shell.
	{
		ins, tt := h.mount(map[string]any{"component": "decimal-input", "dark": false, "text": "49.50", "invalid": true})
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		if f := requireAccess(t, tt, ui.RoleTextField, "Accept decimal input"); !f.Invalid {
			t.Fatalf("decimal invalid field = %+v", f)
		}
		h.close(ins, tt)
	}
}
