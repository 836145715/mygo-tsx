package mygo

import (
	"errors"
	"testing"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func TestCompileStyleExtendedProperties(t *testing.T) {
	spec := map[string]any{
		"w":                "fit",
		"h":                "fill",
		"alignSelf":        "start",
		"fontWeight":       "semibold",
		"overflow":         "clip",
		"noWrap":           true,
		"italic":           true,
		"lineHeight":       float64(1.45),
		"letterSpacing":    float64(-0.5),
		"fontFeatures":     "tnum",
		"fontFamily":       "monospace",
		"maxLines":         float64(2),
		"wrap":             true,
		"cursor":           "pointer",
		"placeholderColor": "#abcdef",
		"position":         "absolute",
		"top":              float64(10),
		"right":            "fill",
		"bottom":           "auto",
		"left":             float64(-4),
		"zIndex":           float64(20),
		"checked": map[string]any{
			"bg":          "#ff0000",
			"borderColor": "#00ff00",
		},
		"shadow": []any{
			map[string]any{"y": float64(6), "blur": float64(18), "color": "#00000010"},
			map[string]any{"y": float64(1), "blur": float64(3), "color": "#000000"},
		},
		"hover": map[string]any{"shadow": map[string]any{"y": float64(2), "blur": float64(4), "color": "#ff0000"}},
		"focusVisible": map[string]any{
			"borderColor": "#00ff00",
			"shadow":      map[string]any{"y": float64(1), "blur": float64(2), "color": "#00ff00"},
		},
		"animate": map[string]any{"duration": float64(200), "easing": "easeOut", "colors": true, "shadow": true},
	}
	if _, err := compileStyleSpec(spec); err != nil {
		t.Fatalf("compileStyleSpec extended properties: %v", err)
	}

	// A single shadow object is accepted too.
	if _, err := compileStyleSpec(map[string]any{"shadow": map[string]any{"y": float64(1), "color": "#000000"}}); err != nil {
		t.Fatalf("single shadow: %v", err)
	}
	// An empty layer list clears shadow without panicking.
	if _, err := compileStyleSpec(map[string]any{"shadow": []any{}}); err != nil {
		t.Fatalf("empty shadow list: %v", err)
	}

	bad := []map[string]any{
		{"w": "wat"},
		{"overflow": "nope"},
		{"fontWeight": "ultra"},
		{"fontWeight": float64(0)},
		{"lineHeight": float64(-1)},
		{"maxLines": float64(-1)},
		{"maxLines": float64(1.5)},
		{"fontFamily": ""},
		{"fontFeatures": float64(1)},
		{"wrap": "yes"},
		{"cursor": "spinning"},
		{"placeholderColor": "not-a-color"},
		{"position": "fixed"},
		{"top": "middle"},
		{"zIndex": float64(1.5)},
		{"zIndex": float64(40000)},
		{"shadow": map[string]any{"bogus": float64(1)}},
		{"shadow": []any{map[string]any{"blur": float64(-1)}}},
		{"hover": map[string]any{"focusVisible": map[string]any{"bg": "#ffffff"}}},
		{"focusVisible": map[string]any{"hover": map[string]any{"bg": "#ffffff"}}},
		{"checked": map[string]any{"checked": map[string]any{"bg": "#ffffff"}}},
	}
	for i, sp := range bad {
		if _, err := compileStyleSpec(sp); err == nil {
			t.Fatalf("bad extended style case %d accepted: %#v", i, sp)
		}
	}
}

func TestApplyPropRevisionDropsStaleControlledWrite(t *testing.T) {
	a := NewAdapter(Options{})
	rec := newRecord(1, "Input", 1)
	rec.nativeSeq = 5
	// A controlled writeback answering an older native edit must be dropped.
	if err := a.applyPropRev(rec, "value", "stale", 4); err != nil {
		t.Fatalf("stale applyPropRev: %v", err)
	}
	if got := rec.value().Peek(); got != "" {
		t.Fatalf("stale write applied: value=%q, want empty", got)
	}
	if _, exists := rec.props["value"]; exists {
		t.Fatal("stale write must not update props")
	}
	// The authoritative writeback for the latest revision applies.
	if err := a.applyPropRev(rec, "value", "fresh", 5); err != nil {
		t.Fatalf("fresh applyPropRev: %v", err)
	}
	if got := rec.value().Peek(); got != "fresh" {
		t.Fatalf("fresh write dropped: value=%q, want fresh", got)
	}
	// Revision 0 is an external/initial write and always applies.
	if err := a.applyProp(rec, "value", "external"); err != nil {
		t.Fatalf("external applyProp: %v", err)
	}
	if got := rec.value().Peek(); got != "external" {
		t.Fatalf("external write dropped: value=%q, want external", got)
	}
	// null resets the controlled prop to its default.
	if err := a.applyProp(rec, "value", nil); err != nil {
		t.Fatalf("reset value: %v", err)
	}
	if got := rec.value().Peek(); got != "" {
		t.Fatalf("reset value = %q, want empty", got)
	}
}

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
	if rec.theme().Peek() != nil {
		t.Fatalf("inherit theme = %v, want nil", rec.theme().Peek())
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
	th := rec2.theme().Peek()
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

	// Palette overrides apply semantic color and numeric theme fields.
	rec3 := newRecord(4, "ThemeProvider", 1)
	rec3.props["theme"] = "light"
	rec3.props["palette"] = map[string]any{
		"background":      "#123456",
		"text":            "#abcdef",
		"border":          "#010203",
		"focus":           "#ff00ff",
		"focusRingWidth":  float64(3),
		"focusRingOffset": float64(2),
		"radius":          float64(8),
		"fontSize":        float64(15),
	}
	if err := a.recomputeTheme(rec3, fail); err != nil {
		t.Fatal(err)
	}
	pth := rec3.theme().Peek()
	wantBg, _ := s.ParseHex("#123456")
	wantText, _ := s.ParseHex("#abcdef")
	wantBorder, _ := s.ParseHex("#010203")
	wantFocus, _ := s.ParseHex("#ff00ff")
	if pth == nil || pth.Background != wantBg || pth.Text != wantText || pth.Border != wantBorder || pth.Focus != wantFocus {
		t.Fatalf("palette colors not applied: %+v", pth)
	}
	if pth.FocusRingWidth != 3 || pth.FocusRingOffset != 2 || pth.Radius != 8 || pth.FontSize != 15 {
		t.Fatalf("palette numeric fields = %v/%v/%v/%v", pth.FocusRingWidth, pth.FocusRingOffset, pth.Radius, pth.FontSize)
	}

	for _, badPalette := range []any{
		"not-an-object",
		map[string]any{"unknownKey": "#ffffff"},
		map[string]any{"background": float64(1)},
		map[string]any{"focusRingWidth": "wide"},
		map[string]any{"background": "#zzzzzz"},
	} {
		r := newRecord(5, "ThemeProvider", 1)
		r.props["theme"] = "light"
		r.props["palette"] = badPalette
		if err := a.recomputeTheme(r, fail); err == nil {
			t.Fatalf("bad palette accepted: %#v", badPalette)
		}
	}
}

func TestRecomputeThemeCustomTokensAndMotion(t *testing.T) {
	a := NewAdapter(Options{})
	fail := func(msg string) error { return errors.New(msg) }
	rec := newRecord(1, "ThemeProvider", 1)
	rec.props["theme"] = "dark"
	rec.props["tokens"] = map[string]any{"brand": "#112233", "size": float64(4)}
	rec.props["extendPalette"] = map[string]any{"size": float64(8), "extra": "x"}
	if err := a.recomputeTheme(rec, fail); err != nil {
		t.Fatal(err)
	}
	th := rec.theme().Peek()
	if th == nil {
		t.Fatal("derived theme missing")
	}
	tokens, ok := LookupThemeTokens(th)
	if !ok || tokens["brand"] != "#112233" || tokens["size"] != float64(8) || tokens["extra"] != "x" {
		t.Fatalf("LookupThemeTokens = (%#v,%v)", tokens, ok)
	}
	if _, ok := LookupThemeTokens(ui.DarkTheme()); ok {
		t.Fatal("base theme unexpectedly carries custom tokens")
	}
	for _, bad := range []any{"nope", []any{1}} {
		r := newRecord(2, "ThemeProvider", 1)
		r.props["theme"] = "light"
		r.props["tokens"] = bad
		if err := a.recomputeTheme(r, fail); err == nil {
			t.Fatalf("bad tokens accepted: %#v", bad)
		}
	}
	cases := []struct {
		props map[string]any
		want  ui.MotionSetting
		bad   bool
	}{
		{map[string]any{}, ui.MotionSystem, false},
		{map[string]any{"motion": "system"}, ui.MotionSystem, false},
		{map[string]any{"motion": "reduced"}, ui.MotionReduced, false},
		{map[string]any{"motion": "full"}, ui.MotionFull, false},
		{map[string]any{"reduceMotion": true}, ui.MotionReduced, false},
		{map[string]any{"reduceMotion": false}, ui.MotionSystem, false},
		{map[string]any{"reduceMotion": true, "motion": "full"}, ui.MotionReduced, false},
		{map[string]any{"motion": "wobble"}, ui.MotionSystem, true},
		{map[string]any{"reduceMotion": "yes"}, ui.MotionSystem, true},
	}
	for i, tc := range cases {
		got, err := parseThemeMotion(tc.props)
		if tc.bad {
			if err == nil {
				t.Fatalf("case %d accepted bad motion: %#v", i, tc.props)
			}
			continue
		}
		if err != nil || got != tc.want {
			t.Fatalf("case %d parseThemeMotion = (%v,%v), want %v", i, got, err, tc.want)
		}
	}
	// applyProp stores valid motion/reduceMotion props on ThemeProvider and
	// rejects them on other node types.
	mrec := newRecord(3, "ThemeProvider", 1)
	if err := a.applyProp(mrec, "reduceMotion", true); err != nil {
		t.Fatalf("apply reduceMotion: %v", err)
	}
	if mrec.props["reduceMotion"] != true {
		t.Fatalf("reduceMotion prop not stored: %#v", mrec.props["reduceMotion"])
	}
	dev := NewAdapter(Options{DevMode: true})
	other := newRecord(4, "Box", 1)
	if err := dev.applyProp(other, "motion", "reduced"); err == nil {
		t.Fatal("motion accepted on non-ThemeProvider")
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

func TestParseScrollbarStyle(t *testing.T) {
	st, ok := parseScrollbarStyle(map[string]any{
		"thumbWidth": float64(6), "trackWidth": float64(10), "minLength": float64(28),
		"square": true, "flush": true,
		"thumb": "#ff0000", "hover": "#00ff00", "active": "#0000ff", "track": "#112233",
	})
	if !ok || st.ThumbWidth != 6 || st.TrackWidth != 10 || st.MinLength != 28 || !st.Square || !st.Flush {
		t.Fatalf("parseScrollbarStyle = %+v ok=%v", st, ok)
	}
	if st.Thumb.R != 0xff || st.Hover.G != 0xff || st.Active.B != 0xff || st.Track.R != 0x11 {
		t.Fatalf("scrollbar colors = %+v", st)
	}
	if _, ok := parseScrollbarStyle("nope"); ok {
		t.Fatalf("non-object scrollbar style accepted")
	}
	// Dynamic aux style props (anchorStyle/backdropStyle) accept raw specs.
	a := NewAdapter(Options{})
	rec := newRecord(1, "PopoverBase", 1)
	if err := a.applyProp(rec, "anchorStyle", map[string]any{"h": float64(36), "radius": float64(10)}); err != nil {
		t.Fatalf("anchorStyle: %v", err)
	}
	if id := rec.anchorStyleID().Peek(); id == 0 || func() bool { _, ok := a.styles[id]; return !ok }() {
		t.Fatalf("anchorStyle id=%d not compiled", id)
	}
	rec2 := newRecord(2, "DialogBase", 1)
	if err := a.applyProp(rec2, "backdropStyle", map[string]any{"align": "stretch", "justify": "end"}); err != nil {
		t.Fatalf("backdropStyle: %v", err)
	}
	if id := rec2.backdropStyleID().Peek(); id == 0 || func() bool { _, ok := a.styles[id]; return !ok }() {
		t.Fatalf("backdropStyle id=%d not compiled", id)
	}
}

func TestLightDarkPairStyleTokens(t *testing.T) {
	if _, err := compileStyleSpec(map[string]any{
		"bg":          "ld:#f3f3f3:#222222",
		"fg":          "text",
		"borderColor": "ld:#585858:#b4b4b4",
	}); err != nil {
		t.Fatalf("light/dark pair style rejected: %v", err)
	}
	for _, bad := range []string{"ld:", "ld:#fff", "ld:#zzzzzz:#222222", "ld:#fff:#222222:x"} {
		if _, err := compileStyleSpec(map[string]any{"bg": bad}); err == nil {
			t.Fatalf("invalid light/dark pair %q accepted", bad)
		}
	}
}

func TestLateStaticDisabledHiddenSchedulesRebuild(t *testing.T) {
	a := NewAdapter(Options{})
	rec := newRecord(1, "Box", 1)
	rec.built = true
	before := a.epoch.Peek()
	a.maybeRebuildForBinding(rec, "disabled")
	if !rec.hasDisabledBinding || a.epoch.Peek() <= before {
		t.Fatalf("late disabled did not schedule rebuild: binding=%v epoch=%d/%d", rec.hasDisabledBinding, before, a.epoch.Peek())
	}
	mid := a.epoch.Peek()
	a.maybeRebuildForBinding(rec, "disabled")
	if a.epoch.Peek() != mid {
		t.Fatalf("repeated late disabled bumped epoch twice")
	}
	a.maybeRebuildForBinding(rec, "hidden")
	if !rec.hasHiddenBinding || a.epoch.Peek() <= mid {
		t.Fatalf("late hidden did not schedule rebuild")
	}
	// Unbuilt records and unrelated keys do not rebuild.
	rec2 := newRecord(2, "Box", 1)
	epoch := a.epoch.Peek()
	a.maybeRebuildForBinding(rec2, "disabled")
	a.maybeRebuildForBinding(rec, "style")
	if a.epoch.Peek() != epoch {
		t.Fatalf("unexpected epoch bump")
	}
}
