package mygo

import (
	"image"
	"strings"
	"testing"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func TestParseColorEffectSpecDefaultsAndValidation(t *testing.T) {
	def, err := parseColorEffectSpec(map[string]any{"kind": "shimmer"})
	if err != nil {
		t.Fatalf("parse defaults: %v", err)
	}
	if def.kind != "shimmer" || !def.active || def.duration != 1800*time.Millisecond ||
		def.repeat != ui.RepeatForever || def.phase != 0 {
		t.Fatalf("defaults = %+v, want shimmer active 1800ms forever phase 0", def)
	}
	if def.baseColor != s.Palette.TextMuted || def.highlightColor != s.Palette.Text ||
		def.inactiveColor != s.Palette.Text || def.reducedColor != s.Palette.TextMuted {
		t.Fatalf("default token colors = %+v, want theme palette tokens", def)
	}
	if def.fingerprint == "" {
		t.Fatal("fingerprint is empty")
	}

	custom, err := parseColorEffectSpec(map[string]any{
		"kind":          "shimmer",
		"base":          "#ff0000",
		"highlight":     "#00ff00",
		"inactiveColor": "#0000ff",
		"reducedColor":  "#112233",
		"duration":      float64(2200),
		"repeat":        float64(2),
		"phase":         float64(0.25),
		"active":        false,
	})
	if err != nil {
		t.Fatalf("parse custom: %v", err)
	}
	if custom.active || custom.duration != 2200*time.Millisecond || custom.repeat != 2 || custom.phase != 0.25 {
		t.Fatalf("custom timing = %+v", custom)
	}
	if custom.baseColor != s.RGB(255, 0, 0) || custom.highlightColor != s.RGB(0, 255, 0) ||
		custom.inactiveColor != s.RGB(0, 0, 255) || custom.reducedColor != s.RGB(0x11, 0x22, 0x33) {
		t.Fatalf("custom colors = %+v", custom)
	}

	_, info, err := compileStyleSpecInfo(map[string]any{"colorEffect": map[string]any{"kind": "shimmer"}})
	if err != nil {
		t.Fatalf("compile style colorEffect: %v", err)
	}
	if info.colorEffect == nil || info.flags.colorEffectKey != info.colorEffect.fingerprint {
		t.Fatalf("compiled colorEffect metadata missing: %+v", info)
	}
	_, infoAgain, err := compileStyleSpecInfo(map[string]any{"colorEffect": map[string]any{"kind": "shimmer"}})
	if err != nil {
		t.Fatalf("compile style colorEffect again: %v", err)
	}
	if info.flags.colorEffectKey != infoAgain.flags.colorEffectKey {
		t.Fatal("colorEffect fingerprint is not deterministic")
	}
	_, infoChanged, err := compileStyleSpecInfo(map[string]any{"colorEffect": map[string]any{
		"kind": "shimmer", "base": "#ff0000",
	}})
	if err != nil {
		t.Fatalf("compile changed colorEffect: %v", err)
	}
	if infoChanged.flags.colorEffectKey == info.flags.colorEffectKey {
		t.Fatal("colorEffect fingerprint did not change with base color")
	}
	if _, _, err := compileStyleSpecMeta(map[string]any{"hover": map[string]any{
		"colorEffect": map[string]any{"kind": "shimmer"},
	}}); err == nil || !strings.Contains(err.Error(), "cannot be nested") {
		t.Fatalf("nested colorEffect error = %v, want cannot be nested", err)
	}

	invalid := []struct {
		name string
		spec any
		want string
	}{
		{"not_object", "shimmer", "colorEffect expects an object"},
		{"missing_kind", map[string]any{}, "kind is required"},
		{"custom_kind", map[string]any{"kind": "kage"}, "unknown colorEffect kind"},
		{"custom_shader_field", map[string]any{"kind": "shimmer", "shader": "package main"}, "unknown colorEffect option"},
		{"bad_base", map[string]any{"kind": "shimmer", "base": "nope"}, "unknown color token"},
		{"bad_highlight", map[string]any{"kind": "shimmer", "highlight": 3}, "expected string"},
		{"bad_inactive", map[string]any{"kind": "shimmer", "inactiveColor": "nope"}, "unknown color token"},
		{"bad_reduced", map[string]any{"kind": "shimmer", "reducedColor": "nope"}, "unknown color token"},
		{"bad_duration_zero", map[string]any{"kind": "shimmer", "duration": float64(0)}, "duration must be a positive"},
		{"bad_duration_negative", map[string]any{"kind": "shimmer", "duration": float64(-5)}, "duration must be a positive"},
		{"bad_duration_large", map[string]any{"kind": "shimmer", "duration": float64(600001)}, "duration must be a positive"},
		{"bad_phase_low", map[string]any{"kind": "shimmer", "phase": float64(-0.1)}, "phase expects a number within 0 and 1"},
		{"bad_phase_high", map[string]any{"kind": "shimmer", "phase": float64(1.1)}, "phase expects a number within 0 and 1"},
		{"bad_repeat", map[string]any{"kind": "shimmer", "repeat": "always"}, "repeat expects"},
		{"bad_repeat_negative", map[string]any{"kind": "shimmer", "repeat": float64(-1)}, "repeat expects"},
		{"bad_repeat_fraction", map[string]any{"kind": "shimmer", "repeat": float64(1.5)}, "repeat expects"},
		{"bad_active", map[string]any{"kind": "shimmer", "active": "yes"}, "active: expected boolean"},
	}
	for _, tc := range invalid {
		t.Run(tc.name, func(t *testing.T) {
			_, err := parseColorEffectSpec(tc.spec)
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("parse error = %v, want substring %q", err, tc.want)
			}
		})
	}

	sh, err := textShimmerColorEffectShader()
	if err != nil || sh == nil {
		t.Fatalf("built-in shimmer shader compile = %v, kage trust must not be required", err)
	}
	if !strings.Contains(builtinTextShimmerSource, "func ColorEffect") {
		t.Fatal("built-in shimmer shader is not a ColorEffect shader")
	}
}

func colorEffectOps(styleSpec map[string]any, extraStyles map[uint32]map[string]any, textID uint32) []protocol.Op {
	styles := map[uint32]map[string]any{
		1: {"w": "fill", "h": "fill", "p": float64(4), "bg": "#333333"},
		2: styleSpec,
	}
	for id, spec := range extraStyles {
		styles[id] = spec
	}
	ops := []protocol.Op{
		{Op: protocol.OpRegisterStyles, Styles: styles},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(textID, "Text", map[string]any{"text": "HHHH", "style": float64(2)}),
		insertChildOp(1, textID),
	}
	return ops
}

func colorEffectShimmerStyle(extra map[string]any) map[string]any {
	spec := map[string]any{
		"fontSize":   float64(30),
		"fontWeight": "bold",
		"fg":         "#ffffff",
		"colorEffect": map[string]any{
			"kind":          "shimmer",
			"base":          "#ff0000",
			"highlight":     "#00ff00",
			"reducedColor":  "#00ffff",
			"inactiveColor": "#ffffff",
		},
	}
	for k, v := range extra {
		spec[k] = v
	}
	return spec
}

func colorEffectImageHas(img *image.RGBA, pred func(r, g, b uint8) bool) bool {
	for y := img.Rect.Min.Y; y < img.Rect.Max.Y; y++ {
		for x := img.Rect.Min.X; x < img.Rect.Max.X; x++ {
			c := img.RGBAAt(x, y)
			if pred(c.R, c.G, c.B) {
				return true
			}
		}
	}
	return false
}

func colorEffectImageDiff(a, b *image.RGBA) int {
	changed := 0
	for y := a.Rect.Min.Y; y < a.Rect.Max.Y; y++ {
		for x := a.Rect.Min.X; x < a.Rect.Max.X; x++ {
			if a.RGBAAt(x, y) != b.RGBAAt(x, y) {
				changed++
			}
		}
	}
	return changed
}

func cloneImage(img *image.RGBA) *image.RGBA {
	cp := image.NewRGBA(img.Rect)
	copy(cp.Pix, img.Pix)
	return cp
}

func advanceColorEffectTo(t *testing.T, tt *ui.Tester, start time.Time, elapsed time.Duration) {
	t.Helper()
	if elapsed <= 0 {
		return
	}
	delta := elapsed - tt.Now().Sub(start) - 16*time.Millisecond
	if delta < 0 {
		delta = 0
	}
	tt.Advance(delta)
	if got := tt.Now().Sub(start); got != elapsed {
		t.Fatalf("tester clock = %v since start, want %v", got, elapsed)
	}
}

func TestColorEffectShimmerLoopDeterministicAndReduceMotion(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a, colorEffectOps(colorEffectShimmerStyle(nil), nil, 2)...)
	tt := ui.NewTester(func() { a.Render() }, 180, 64)
	defer tt.Close()
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("active colorEffect shimmer did not start the native loop")
	}
	// With base red and highlight green the shader's blue channel is 0, so
	// over the #333333 background effect pixels drop below the background's
	// blue floor (51); static white/cyan glyphs never do.
	shimmer := func(r, g, b uint8) bool { return b < 45 && (r > 70 || g > 70) }
	if !colorEffectImageHas(tt.Image(), shimmer) {
		t.Fatal("shimmer glyph sweep did not paint base/highlight colors")
	}
	start := tt.Now()
	initial := cloneImage(tt.Image())

	advanceColorEffectTo(t, tt, start, 450*time.Millisecond)
	if colorEffectImageDiff(initial, tt.Image()) == 0 {
		t.Fatal("shimmer phase did not advance over 450ms")
	}
	advanceColorEffectTo(t, tt, start, 1800*time.Millisecond)
	if diff := colorEffectImageDiff(initial, tt.Image()); diff != 0 {
		t.Fatalf("shimmer did not wrap after 1800ms period (%d pixels differ)", diff)
	}
	if !tt.Animating() {
		t.Fatal("shimmer loop stopped after one period with repeat forever")
	}

	// Reduced motion removes the effect and paints static reducedColor (cyan)
	// without keeping the native frame loop running.
	tt.SetReduceMotion(true)
	tt.Frame()
	if tt.Animating() {
		t.Fatal("shimmer loop kept animating under reduced motion")
	}
	img := tt.Image()
	if colorEffectImageHas(img, shimmer) {
		t.Fatal("shimmer effect remained painted under reduced motion")
	}
	cyan := func(r, g, b uint8) bool { return r < 80 && g > 160 && b > 160 }
	if !colorEffectImageHas(img, cyan) {
		t.Fatal("reduced motion static fallback color was not painted")
	}
	reduced := cloneImage(img)
	tt.Advance(250 * time.Millisecond)
	if colorEffectImageDiff(reduced, tt.Image()) != 0 {
		t.Fatal("static reduced motion text changed across frames")
	}

	// Turning motion back on resumes the loop from phase 0.
	tt.SetReduceMotion(false)
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("shimmer loop did not resume after reduced motion cleared")
	}
	resumed := cloneImage(tt.Image())
	tt.Advance(225 * time.Millisecond)
	if colorEffectImageDiff(resumed, tt.Image()) == 0 {
		t.Fatal("shimmer did not animate after reduced motion cleared")
	}

	// Unmount cleanup stops the frame loop.
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveChild, Parent: 1, Child: 2})
	tt.Frame()
	if tt.Animating() {
		t.Fatal("colorEffect loop kept the frame clock running after unmount")
	}
}

func TestColorEffectFiniteRepeatSettlesAndInactiveToggles(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	shimmer := map[string]any{
		"kind":          "shimmer",
		"base":          "#ff0000",
		"highlight":     "#00ff00",
		"reducedColor":  "#00ffff",
		"inactiveColor": "#ffffff",
		"duration":      float64(200),
		"repeat":        float64(0),
	}
	styleActive := colorEffectShimmerStyle(nil)
	styleActive["colorEffect"] = shimmer
	styleInactive := colorEffectShimmerStyle(nil)
	styleInactive["colorEffect"] = map[string]any{
		"kind":          "shimmer",
		"base":          "#ff0000",
		"highlight":     "#00ff00",
		"inactiveColor": "#ffffff",
		"active":        false,
	}
	applyOps(t, a, colorEffectOps(styleActive, map[uint32]map[string]any{3: styleInactive}, 2)...)
	tt := ui.NewTester(func() { a.Render() }, 180, 64)
	defer tt.Close()
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("finite colorEffect loop did not start")
	}
	phase0 := cloneImage(tt.Image())
	tt.Advance(60 * time.Millisecond)
	if colorEffectImageDiff(phase0, tt.Image()) == 0 {
		t.Fatal("finite colorEffect loop did not advance")
	}
	tt.Advance(300 * time.Millisecond)
	if tt.Animating() {
		t.Fatal("finite colorEffect loop did not settle")
	}
	settled := cloneImage(tt.Image())
	tt.Advance(200 * time.Millisecond)
	if colorEffectImageDiff(settled, tt.Image()) != 0 {
		t.Fatal("settled colorEffect loop kept changing pixels")
	}
	if !colorEffectImageHas(tt.Image(), func(r, g, b uint8) bool { return b < 45 && (r > 70 || g > 70) }) {
		t.Fatal("settled effect did not keep its final shimmer colors")
	}

	// Switching to the inactive style removes the effect and loops, leaving
	// static foreground glyphs.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "style", Value: float64(3)})
	tt.Frame()
	if tt.Animating() {
		t.Fatal("inactive colorEffect kept a frame loop running")
	}
	img := tt.Image()
	if colorEffectImageHas(img, func(r, g, b uint8) bool { return b < 45 && (r > 70 || g > 70) }) {
		t.Fatal("inactive colorEffect still painted shimmer colors")
	}
	if !colorEffectImageHas(img, func(r, g, b uint8) bool { return r > 200 && g > 200 && b > 200 }) {
		t.Fatal("inactive colorEffect did not show static foreground glyphs")
	}

	// Switching active again restarts the effect.
	applyOps(t, a, protocol.Op{Op: protocol.OpSetProp, ID: 2, Key: "style", Value: float64(2)})
	tt.Frame()
	if !tt.Animating() {
		t.Fatal("re-activating colorEffect did not restart the loop")
	}
}

func TestColorEffectTokenColorsFollowTheme(t *testing.T) {
	spec := map[string]any{
		"fontSize":   float64(30),
		"fontWeight": "bold",
		"fg":         "#ffffff",
		"colorEffect": map[string]any{
			"kind":      "shimmer",
			"base":      "textMuted",
			"highlight": "accent",
		},
	}
	render := func(dark bool) *image.RGBA {
		a := NewAdapter(Options{DevMode: true})
		a.SetRoot(1)
		applyOps(t, a, colorEffectOps(spec, nil, 2)...)
		tt := ui.NewTesterWith(func() { a.Render() }, 180, 64, ui.TesterOptions{Dark: dark})
		defer tt.Close()
		tt.Frame()
		if !tt.Animating() {
			t.Fatalf("dark=%v shimmer loop not animating", dark)
		}
		return cloneImage(tt.Image())
	}
	light := render(false)
	dark := render(true)
	if colorEffectImageDiff(light, dark) == 0 {
		t.Fatal("colorEffect token colors did not follow light/dark theme")
	}
	colored := func(r, g, b uint8) bool { return b < 110 && (r > 60 || g > 60) }
	if !colorEffectImageHas(light, colored) || !colorEffectImageHas(dark, colored) {
		t.Fatal("token color shimmer did not paint theme-derived colors")
	}
}

func TestColorEffectInactiveCleanupOnClose(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	a.SetRoot(1)
	applyOps(t, a, colorEffectOps(colorEffectShimmerStyle(nil), nil, 2)...)
	tt := ui.NewTester(func() { a.Render() }, 180, 64)
	tt.Frame()
	if !tt.Animating() {
		tt.Close()
		t.Fatal("colorEffect loop did not animate before close")
	}
	a.Cleanup()
	tt.Close()
	if tt.Animating() {
		t.Fatal("colorEffect loop remained animated after adapter close")
	}
}
