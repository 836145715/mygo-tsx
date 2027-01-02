package mygo

import "testing"

func TestStylePresetCompilesSeparateLayer(t *testing.T) {
	_, info, err := compileStyleSpecInfo(map[string]any{
		"h": float64(50),
		"animate": map[string]any{
			"spring": "smooth",
		},
		"enter": map[string]any{"collapse": true},
		"exit":  map[string]any{"collapse": true},
		"preset": map[string]any{
			"animate": map[string]any{
				"duration": float64(200),
				"easing":   "easeOut",
				"opacity":  true,
			},
			"enter": map[string]any{"collapse": true, "opacity": float64(0)},
			"exit":  map[string]any{"collapse": true},
		},
	})
	if err != nil {
		t.Fatalf("compileStyleSpecInfo preset: %v", err)
	}
	if !info.hasPreset {
		t.Fatal("preset layer was not recorded")
	}
}

func TestStylePresetNestingRejected(t *testing.T) {
	if _, err := compileStyleSpec(map[string]any{
		"preset": map[string]any{"preset": map[string]any{"h": float64(10)}},
	}); err == nil {
		t.Fatal("nested preset accepted")
	}
	if _, err := compileStyleSpec(map[string]any{
		"enter": map[string]any{"preset": map[string]any{"h": float64(10)}},
	}); err == nil {
		t.Fatal("preset inside enter accepted")
	}
	if _, err := compileStyleSpec(map[string]any{"preset": "nope"}); err == nil {
		t.Fatal("non-object preset accepted")
	}
}
