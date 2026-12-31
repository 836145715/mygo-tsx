package mygo

import "testing"

func TestParseTextAreaLines(t *testing.T) {
	cases := []struct {
		name             string
		props            map[string]any
		wantMin, wantMax int
		wantOK           bool
		wantErr          bool
	}{
		{name: "none", props: map[string]any{}, wantOK: false},
		{name: "fixed_rows", props: map[string]any{"rows": float64(2)}, wantMin: 2, wantMax: 2, wantOK: true},
		{name: "growth_object", props: map[string]any{"rows": float64(3), "maxRows": float64(8)}, wantMin: 3, wantMax: 8, wantOK: true},
		{name: "growth_default_min", props: map[string]any{"maxRows": float64(8)}, wantMin: 3, wantMax: 8, wantOK: true},
		{name: "rows_float", props: map[string]any{"rows": float64(2.5)}, wantErr: true},
		{name: "rows_zero", props: map[string]any{"rows": float64(0)}, wantErr: true},
		{name: "max_zero", props: map[string]any{"rows": float64(2), "maxRows": float64(0)}, wantErr: true},
		{name: "max_below_min", props: map[string]any{"rows": float64(8), "maxRows": float64(4)}, wantErr: true},
		{name: "max_below_default_min", props: map[string]any{"maxRows": float64(2)}, wantErr: true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			min, max, ok, err := parseTextAreaLines(tc.props)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("parseTextAreaLines(%v) accepted, want error", tc.props)
				}
				return
			}
			if err != nil {
				t.Fatalf("parseTextAreaLines(%v): %v", tc.props, err)
			}
			if ok != tc.wantOK || min != tc.wantMin || max != tc.wantMax {
				t.Fatalf("parseTextAreaLines(%v) = (%d,%d,%v), want (%d,%d,%v)", tc.props, min, max, ok, tc.wantMin, tc.wantMax, tc.wantOK)
			}
		})
	}
}

func TestInputMaxRowsPropValidation(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(1, "Input", 1)
	if err := a.applyProp(rec, "maxRows", float64(8)); err != nil {
		t.Fatalf("maxRows valid rejected: %v", err)
	}
	bad := newRecord(2, "Input", 1)
	if err := a.applyProp(bad, "maxRows", float64(0)); err == nil {
		t.Fatal("maxRows 0 accepted")
	}
	conflict := newRecord(3, "Input", 1)
	if err := a.applyProp(conflict, "rows", float64(8)); err != nil {
		t.Fatalf("rows 8: %v", err)
	}
	if err := a.applyProp(conflict, "maxRows", float64(4)); err == nil {
		t.Fatal("maxRows below rows accepted")
	}
	other := newRecord(4, "Box", 1)
	if err := a.applyProp(other, "maxRows", float64(8)); err == nil {
		t.Fatal("maxRows on Box accepted")
	}
}
