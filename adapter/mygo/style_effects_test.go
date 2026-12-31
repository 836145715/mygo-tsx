package mygo

import "testing"

func TestCompileStyleFocusRingAndKeyframesMeta(t *testing.T) {
	_, info, err := compileStyleSpecInfo(map[string]any{"focusRing": false})
	if err != nil {
		t.Fatalf("focusRing false: %v", err)
	}
	if !info.flags.focusRingSet || info.flags.focusRingShow {
		t.Fatalf("focusRing false flags = %+v", info.flags)
	}
	_, info, err = compileStyleSpecInfo(map[string]any{"focusRing": map[string]any{
		"color": "#ff00ff", "offset": float64(4),
	}})
	if err != nil {
		t.Fatalf("focusRing object: %v", err)
	}
	if !info.flags.focusRingSet || !info.flags.focusRingShow || !info.flags.focusRingOffsetSet ||
		info.flags.focusRingOffset != 4 || info.flags.focusRingColor != "#ff00ff" {
		t.Fatalf("focusRing object flags = %+v", info.flags)
	}
	// Nested meta keys stay rejected (element-level only).
	if _, _, err := compileStyleSpecMeta(map[string]any{"hover": map[string]any{"focusRing": false}}); err == nil {
		t.Fatal("nested focusRing accepted")
	}

	spec := map[string]any{
		"keyframes": map[string]any{
			"duration": float64(800),
			"repeat":   "forever",
			"rotate":   []any{float64(0), float64(360)},
		},
	}
	_, info1, err := compileStyleSpecInfo(spec)
	if err != nil {
		t.Fatalf("keyframes compile: %v", err)
	}
	if info1.keyframes == nil || info1.flags.keyframesKey == "" {
		t.Fatalf("keyframes metadata missing: %+v", info1)
	}
	if len(info1.keyframes.tracks["rotate"]) != 2 {
		t.Fatalf("rotate track = %+v", info1.keyframes.tracks["rotate"])
	}
	_, info2, err := compileStyleSpecInfo(spec)
	if err != nil {
		t.Fatalf("keyframes compile again: %v", err)
	}
	if info1.flags.keyframesKey != info2.flags.keyframesKey {
		t.Fatal("keyframes fingerprint must be deterministic across compiles")
	}
	changed := map[string]any{
		"keyframes": map[string]any{
			"duration": float64(900),
			"repeat":   "forever",
			"rotate":   []any{float64(0), float64(360)},
		},
	}
	_, info3, err := compileStyleSpecInfo(changed)
	if err != nil {
		t.Fatalf("changed keyframes compile: %v", err)
	}
	if info1.flags.keyframesKey == info3.flags.keyframesKey {
		t.Fatal("keyframes fingerprint must change when the loop spec changes")
	}
	// Nested motion keys stay rejected.
	if _, _, err := compileStyleSpecMeta(map[string]any{"hover": map[string]any{
		"keyframes": map[string]any{"duration": float64(100), "rotate": []any{float64(0), float64(10)}},
	}}); err == nil {
		t.Fatal("nested keyframes accepted")
	}
}
