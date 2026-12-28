package mygo

import (
	"errors"
	"testing"

	s "github.com/egoist/mygo/style"
)

func TestRecomputeThemeAccentSpacingKeyAndInherit(t *testing.T) {
	a := NewAdapter(Options{})
	fail := func(msg string) error { return errors.New(msg) }

	// Inherit with no overrides maps to a nil *ui.Theme (local fallback to the
	// surrounding theme via ui.Themed(nil)).
	rec := newRecord(1, "ThemeProvider", 1)
	rec.props["theme"] = "inherit"
	if err := a.recomputeTheme(rec, fail); err != nil {
		t.Fatal(err)
	}
	if rec.theme.Peek() != nil {
		t.Fatalf("inherit theme = %v, want nil", rec.theme.Peek())
	}

	// Dark theme with accent + spacing override: accent via Theme.WithAccent,
	// spacing attached with ui.NewThemeKey / ThemeKey.With.
	rec2 := newRecord(2, "ThemeProvider", 1)
	rec2.props["theme"] = "dark"
	rec2.props["accent"] = "#ff0000"
	rec2.props["spacing"] = float64(3)
	if err := a.recomputeTheme(rec2, fail); err != nil {
		t.Fatal(err)
	}
	th := rec2.theme.Peek()
	if th == nil || !th.Dark {
		t.Fatalf("dark derived theme missing: %+v", th)
	}
	if th.Spacing != 3 {
		t.Fatalf("Spacing = %v, want 3", th.Spacing)
	}
	red, err := s.ParseHex("#ff0000")
	if err != nil {
		t.Fatal(err)
	}
	if th.Accent != red {
		t.Fatalf("Accent = %+v, want %+v", th.Accent, red)
	}
	sp, ok := LookupThemeSpacing(th)
	if !ok || sp != 3 {
		t.Fatalf("LookupThemeSpacing = (%v,%v), want (3,true)", sp, ok)
	}
	if _, ok := LookupThemeSpacing(nil); ok {
		t.Fatal("nil theme reported spacing token")
	}
	if err := a.recomputeTheme(func() *NodeRecord {
		r := newRecord(3, "ThemeProvider", 1)
		r.props["theme"] = "neon"
		return r
	}(), fail); err == nil {
		t.Fatal("unknown theme did not fail")
	}
}

func TestParseTrackListSupportsStringsNumbersArraysAndObjects(t *testing.T) {
	cases := []struct {
		in   any
		want int
	}{
		{3, 3},
		{"1fr 2fr", 2},
		{"repeat(3, 1fr)", 3},
		{"repeat(auto-fill, minmax(240px, 1fr))", 1},
		{"220px fit-content minmax(120,1fr)", 3},
		{[]any{"220", "1fr", map[string]any{"fixed": 100}}, 3},
		{map[string]any{"fr": 1, "min": 200}, 1},
	}
	for _, tc := range cases {
		tl, err := parseTrackList(tc.in)
		if err != nil {
			t.Fatalf("parseTrackList(%#v): %v", tc.in, err)
		}
		if tl.Len() != tc.want {
			t.Fatalf("parseTrackList(%#v).Len = %d, want %d", tc.in, tl.Len(), tc.want)
		}
	}
	if _, err := parseTrackList("bogus-track"); err == nil {
		t.Fatal("bogus track accepted")
	}
}
