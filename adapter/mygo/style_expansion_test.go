package mygo

import (
	"math"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"
)

func TestCompileStyleGenericPropertyExpansion(t *testing.T) {
	accepted := []map[string]any{
		{"borderStyle": "solid"},
		{"borderStyle": "dashed"},
		{"textAlign": "start"},
		{"textAlign": "center"},
		{"textAlign": "end"},
		{"aspectRatio": float64(1.5)},
		{"columns": float64(3)},
		{"columns": "repeat(auto-fit, minmax(220px, 1fr))"},
		{"columns": []any{"220px", "1fr", map[string]any{"fr": float64(1), "min": float64(120)}}},
		{"basis": float64(0)},
		{"basis": "fill"},
		{"alignContent": "center"},
		{"alignContent": "spaceBetween"},
		{"underline": true},
		{"strikethrough": true},
		{"singleLine": true},
		{"ellipsis": "..."},
		{"tabSize": float64(4)},
		{"noShrink": true},
		{"breakAll": true},
		{"balance": true},
		{"pretty": true},
		{"m": float64(8)},
		{"mx": float64(-4)},
		{"my": float64(2)},
		{"mt": float64(1)},
		{"mr": float64(2)},
		{"mb": float64(3)},
		{"ml": float64(4)},
		{"borderWidth": float64(1)},
		{"borderTopWidth": float64(2)},
		{"borderRightWidth": float64(0)},
		{"borderBottomWidth": float64(1)},
		{"borderLeftWidth": float64(3)},
		{"borderWidth": float64(1), "borderTopWidth": float64(2), "borderLeftWidth": float64(0)},
		{"selectable": true},
		{"unselectable": true},
		{"singleLine": true, "maxLines": float64(2)},
	}
	for i, spec := range accepted {
		if _, err := compileStyleSpec(spec); err != nil {
			t.Fatalf("accepted style case %d failed: %v (spec=%#v)", i, err, spec)
		}
	}

	// All supported states compile with the expanded properties in their bundles.
	stateSpec := map[string]any{
		"borderWidth": float64(1),
		"borderStyle": "dashed",
		"bg":          "#ffffff",
		"hover":       map[string]any{"borderColor": "#000000", "underline": true},
		"pressed":     map[string]any{"m": float64(1), "opacity": float64(0.8)},
		"focused":     map[string]any{"borderStyle": "solid"},
		"focusVisible": map[string]any{
			"borderColor": "#ff0000",
			"shadow":      map[string]any{"y": float64(1), "blur": float64(2), "color": "#000000"},
		},
		"checked":          map[string]any{"bg": "#eeeeee"},
		"disabled":         map[string]any{"opacity": float64(0.5), "cursor": "default"},
		"groupHover":       map[string]any{"bg": "#f0f0f0"},
		"groupPressed":     map[string]any{"bg": "#e0e0e0"},
		"groupFocusWithin": map[string]any{"borderColor": "#00ff00"},
		"focusWithin":      map[string]any{"borderColor": "#0000ff"},
		"invalid":          map[string]any{"borderColor": "#ff0000"},
		"enter":            map[string]any{"opacity": 0, "y": float64(4)},
		"exit":             map[string]any{"opacity": 0, "y": float64(-4)},
	}
	if _, err := compileStyleSpec(stateSpec); err != nil {
		t.Fatalf("state style expansion: %v", err)
	}

	// Style metadata flags: selectable/unselectable become element flags.
	_, flags, err := compileStyleSpecMeta(map[string]any{"selectable": true})
	if err != nil || !flags.selectable || flags.unselectable {
		t.Fatalf("selectable flags = %+v, err=%v", flags, err)
	}
	_, flags, err = compileStyleSpecMeta(map[string]any{"unselectable": true})
	if err != nil || flags.selectable || !flags.unselectable {
		t.Fatalf("unselectable flags = %+v, err=%v", flags, err)
	}

	rejected := []struct {
		spec     map[string]any
		contains string
	}{
		{map[string]any{"borderStyle": "dotted"}, "solid or dashed"},
		{map[string]any{"borderStyle": "double"}, "solid or dashed"},
		{map[string]any{"borderStyle": float64(1)}, "expected string"},
		{map[string]any{"textAlign": "justify"}, "start, center or end"},
		{map[string]any{"textAlign": "left"}, "start, center or end"},
		{map[string]any{"aspectRatio": float64(0)}, "positive finite"},
		{map[string]any{"aspectRatio": float64(-1)}, "positive finite"},
		{map[string]any{"aspectRatio": math.NaN()}, "positive finite"},
		{map[string]any{"tabSize": float64(0)}, "positive finite"},
		{map[string]any{"tabSize": float64(-2)}, "positive finite"},
		{map[string]any{"tabSize": "4"}, "expected number"},
		{map[string]any{"columns": "bogus-track"}, "unknown grid track"},
		{map[string]any{"columns": float64(0)}, "positive"},
		{map[string]any{"basis": "wat"}, "unknown length"},
		{map[string]any{"alignContent": "sideways"}, "unknown alignment"},
		{map[string]any{"underline": "yes"}, "expected boolean"},
		{map[string]any{"singleLine": "yes"}, "expected boolean"},
		{map[string]any{"ellipsis": float64(1)}, "expected string"},
		{map[string]any{"noShrink": float64(1)}, "expected boolean"},
		{map[string]any{"m": "wide"}, "expected number"},
		{map[string]any{"borderTopWidth": float64(-1)}, "non-negative"},
		{map[string]any{"borderWidth": float64(-2)}, "non-negative"},
		{map[string]any{"borderTopWidth": "1px"}, "expected number"},
		{map[string]any{"borderTopColor": "#ff0000"}, "single borderColor"},
		{map[string]any{"selectable": "yes"}, "expected boolean"},
		{map[string]any{"selectable": true, "unselectable": true}, "cannot both be true"},
		// Element-level flags are top-level only and cannot hide in states.
		{map[string]any{"hover": map[string]any{"selectable": true}}, "cannot be used inside"},
		{map[string]any{"enter": map[string]any{"unselectable": true}}, "cannot be used inside"},
		// Existing nested state rules stay enforced for new and old states.
		{map[string]any{"focusWithin": map[string]any{"hover": map[string]any{"bg": "#fff"}}}, "cannot be nested"},
		{map[string]any{"groupHover": map[string]any{"groupPressed": map[string]any{"bg": "#fff"}}}, "cannot be nested"},
		{map[string]any{"invalid": map[string]any{"focusWithin": map[string]any{"bg": "#fff"}}}, "cannot be nested"},
	}
	for i, tc := range rejected {
		_, err := compileStyleSpec(tc.spec)
		if err == nil {
			t.Fatalf("rejected style case %d accepted: %#v", i, tc.spec)
		}
		if !strings.Contains(err.Error(), tc.contains) {
			t.Fatalf("rejected style case %d error = %v, want substring %q", i, err, tc.contains)
		}
	}
}

func TestCompileSpringPresetsAndExplicitOptions(t *testing.T) {
	cases := []struct {
		name string
		in   any
		want ui.SpringOptions
	}{
		{"smooth preset", "smooth", ui.SpringOptions{Duration: 400 * time.Millisecond}},
		{"snappy preset", "snappy", ui.SpringOptions{Duration: 260 * time.Millisecond}},
		{"morph preset", "morph", ui.SpringOptions{Duration: 420 * time.Millisecond}},
		{"object preset", map[string]any{"preset": "snappy"}, ui.SpringOptions{Duration: 260 * time.Millisecond}},
		{"duration bounce", map[string]any{"duration": float64(300), "bounce": float64(0.2)}, ui.SpringOptions{Duration: 300 * time.Millisecond, Bounce: 0.2}},
		{"physical", map[string]any{"stiffness": float64(520), "damping": float64(44), "mass": float64(2)}, ui.SpringOptions{Mass: 2, Stiffness: 520, Damping: 44}},
		{"physical defaults", map[string]any{"stiffness": float64(340), "damping": float64(34)}, ui.SpringOptions{Stiffness: 340, Damping: 34}},
	}
	for _, tc := range cases {
		got, err := compileSpring(tc.in)
		if err != nil {
			t.Fatalf("%s: %v", tc.name, err)
		}
		if got != tc.want {
			t.Fatalf("%s = %+v, want %+v", tc.name, got, tc.want)
		}
	}
	bad := []any{
		"wobbly",
		map[string]any{"preset": "wobbly"},
		map[string]any{"stiffness": float64(520), "damping": float64(44), "duration": float64(200)},
		map[string]any{"stiffness": float64(520), "damping": float64(44), "bounce": float64(0.1)},
		map[string]any{"stiffness": float64(520), "preset": "snappy"},
		map[string]any{"duration": float64(-1)},
		map[string]any{"bounce": float64(1)},
		map[string]any{"bounce": float64(-1)},
		map[string]any{"stiffness": float64(-1)},
		map[string]any{"damping": "hard"},
		map[string]any{"mass": float64(-2)},
		map[string]any{"delay": float64(10)},
		map[string]any{"bogus": true},
	}
	for i, in := range bad {
		if got, err := compileSpring(in); err == nil {
			t.Fatalf("bad spring case %d accepted: %#v -> %+v", i, in, got)
		}
	}
	// bouncy remains a valid preset for backward compatibility.
	if got, err := compileSpring("bouncy"); err != nil || got != ui.Bouncy.Spring {
		t.Fatalf("bouncy preset = %+v, %v", got, err)
	}
}

func TestCompileAnimateTransitionCoversGenericTargets(t *testing.T) {
	tr, err := compileTransition(map[string]any{
		"spring":    map[string]any{"duration": float64(260), "bounce": float64(0)},
		"delay":     float64(10),
		"colors":    true,
		"opacity":   true,
		"shadow":    true,
		"pose":      true,
		"position":  true,
		"size":      true,
		"width":     true,
		"height":    true,
		"clipInset": true,
		"nonMotion": true,
		"oklab":     true,
	}, false, nil)
	if err != nil {
		t.Fatalf("compileTransition: %v", err)
	}
	if tr.Animation.Spring.Duration != 260*time.Millisecond || tr.Animation.Spring.Bounce != 0 {
		t.Fatalf("spring = %+v", tr.Animation.Spring)
	}
	if tr.Animation.Delay != 10*time.Millisecond || !tr.Animation.NonMotion || !tr.Animation.Oklab {
		t.Fatalf("animation options = %+v", tr.Animation)
	}
	if !tr.Colors || !tr.Opacity || !tr.Shadow || !tr.Pose || !tr.Position || !tr.Size || !tr.Width || !tr.Height || !tr.ClipInset {
		t.Fatalf("transition flags = %+v", tr)
	}

	// Physical spring and curve easing are both accepted; combining curve and
	// spring, or unknown options, are rejected.
	if _, err := compileTransition(map[string]any{
		"spring": map[string]any{"stiffness": float64(520), "damping": float64(44), "mass": float64(1)},
		"pose":   true,
	}, false, nil); err != nil {
		t.Fatalf("physical spring transition: %v", err)
	}
	if _, err := compileTransition(map[string]any{"duration": float64(160), "easing": "easeOut", "opacity": true}, false, nil); err != nil {
		t.Fatalf("curve transition: %v", err)
	}
	if _, err := compileTransition(map[string]any{"duration": float64(160), "spring": "snappy"}, false, nil); err == nil {
		t.Fatal("curve+spring accepted")
	}
	if _, err := compileTransition(map[string]any{"spring": "snappy", "width": true, "height": true, "colors": true}, false, nil); err != nil {
		t.Fatalf("snappy preset transition: %v", err)
	}
	// enter/exit/animate compile through the style compiler as well.
	if _, err := compileStyleSpec(map[string]any{
		"w":       float64(10),
		"enter":   map[string]any{"opacity": 0, "y": float64(6), "scale": float64(0.96)},
		"exit":    map[string]any{"opacity": 0, "y": float64(-4)},
		"animate": map[string]any{"spring": "morph", "pose": true, "colors": true, "opacity": true, "shadow": true, "width": true, "height": true},
	}); err != nil {
		t.Fatalf("style enter/exit/animate: %v", err)
	}
}
