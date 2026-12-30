package mygo

import (
	"encoding/base64"
	"fmt"
	"net/url"
	"strings"

	mygoapi "github.com/egoist/mygo"
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// syncWindowChrome keeps the OS app appearance, window control glyphs and
// backing color in step with a window-level ThemeProvider theme.
func (a *Adapter) syncWindowChrome(t *ui.Theme) {
	if t == nil || !mygoapi.App.IsReady() {
		return
	}
	source := mygoapi.ThemeLight
	if t.Dark {
		source = mygoapi.ThemeDark
	}
	mygoapi.Theme.SetSource(source)
	w := mygoapi.CurrentWindow()
	if w == nil || w.IsDestroyed() {
		return
	}
	w.SetWindowButtonsTheme(source)
	bg := t.Resolve(t.Background)
	_ = w.SetBackgroundColor(fmt.Sprintf("#%02x%02x%02x", bg.R, bg.G, bg.B))
}

func (a *Adapter) applyAuxStyle(value any, sig *ui.Signal[uint32]) error {
	if m, ok := value.(map[string]any); ok {
		attr, flags, err := compileStyleSpecMeta(m)
		if err != nil {
			return err
		}
		a.auxStyleSeq++
		id := a.auxStyleSeq
		a.styles[id] = attr
		a.styleFlags[id] = flags
		sig.Set(id)
		return nil
	}
	if value == nil {
		sig.Set(0)
		return nil
	}
	id, err := toHandle(value)
	if err != nil {
		return err
	}
	if id != 0 {
		if _, err := a.compileStyleID(id); err != nil {
			return err
		}
	}
	sig.Set(id)
	return nil
}

func (a *Adapter) recomputeTheme(rec *NodeRecord, fail func(string) error) error {
	mode := propStringAny(rec.props["theme"])
	var base *ui.Theme
	switch mode {
	case "", "inherit":
		base = nil
	case "light":
		base = ui.LightTheme()
	case "dark":
		base = ui.DarkTheme()
	default:
		return fail(fmt.Sprintf("unknown theme %q (want light, dark or inherit)", mode))
	}
	var accent s.Color
	hasAccent := false
	if raw, ok := rec.props["accent"]; ok {
		if str := propStringAny(raw); str != "" {
			c, err := resolveThemeColor(str, base)
			if err != nil {
				return fail("accent: " + err.Error())
			}
			accent = c
			hasAccent = true
		}
	}
	var spacing float64
	hasSpacing := false
	if raw, ok := rec.props["spacing"]; ok {
		if f, ok := propFloatAny(raw); ok {
			spacing = f
			hasSpacing = true
		} else {
			return fail("spacing expects a number")
		}
	}
	rawPalette, hasPalette := rec.props["palette"]
	if hasPalette && rawPalette == nil {
		hasPalette = false
	}
	customTokens, hasTokens, err := mergeThemeTokens(rec.props)
	if err != nil {
		return fail(err.Error())
	}
	if base == nil && (hasAccent || hasSpacing || hasPalette || hasTokens) {
		// Inheriting theme cannot be derived without a UI context in the
		// adapter batch; use the light base for explicit overrides.
		base = ui.LightTheme()
	}
	var result *ui.Theme
	if base != nil {
		t := base
		if hasAccent {
			t = t.WithAccent(accent)
		}
		if hasSpacing {
			t = spacingThemeKey.With(t, float32(spacing))
			cp := *t
			cp.Spacing = float32(spacing)
			t = &cp
		}
		if hasPalette {
			cp := *t
			if err := applyThemePalette(&cp, rawPalette, t); err != nil {
				return fail("palette: " + err.Error())
			}
			t = &cp
		}
		if hasTokens {
			t = tokensThemeKey.With(t, customTokens)
		}
		result = t
	}
	rec.theme().Set(result)
	return nil
}

// mergeThemeTokens parses the ThemeProvider tokens/extendPalette props into
// one custom token map (extendPalette wins on duplicate keys).
func mergeThemeTokens(props map[string]any) (map[string]any, bool, error) {
	var merged map[string]any
	add := func(key string) error {
		raw, ok := props[key]
		if !ok || raw == nil {
			return nil
		}
		m, ok := raw.(map[string]any)
		if !ok {
			return fmt.Errorf("%s expects an object, got %T", key, raw)
		}
		if merged == nil {
			merged = make(map[string]any, len(m))
		}
		for k, v := range m {
			merged[k] = v
		}
		return nil
	}
	if err := add("tokens"); err != nil {
		return nil, false, err
	}
	if err := add("extendPalette"); err != nil {
		return nil, false, err
	}
	return merged, merged != nil, nil
}

// parseThemeMotion resolves motion/reduceMotion props to a MyGo MotionSetting.
// A boolean reduceMotion true maps to reduced motion; false follows the
// desktop (System), while explicit motion="full" forces full motion.
func parseThemeMotion(props map[string]any) (ui.MotionSetting, error) {
	if raw, ok := props["reduceMotion"]; ok && raw != nil {
		b, ok := raw.(bool)
		if !ok {
			return ui.MotionSystem, fmt.Errorf("reduceMotion expects a boolean, got %T", raw)
		}
		if b {
			return ui.MotionReduced, nil
		}
		return ui.MotionSystem, nil
	}
	if raw, ok := props["motion"]; ok && raw != nil {
		mode := strings.ToLower(strings.TrimSpace(propStringAny(raw)))
		switch mode {
		case "", "system":
			return ui.MotionSystem, nil
		case "reduced", "reduce":
			return ui.MotionReduced, nil
		case "full":
			return ui.MotionFull, nil
		default:
			return ui.MotionSystem, fmt.Errorf("unknown motion %q (want system, reduced or full)", mode)
		}
	}
	return ui.MotionSystem, nil
}

func (a *Adapter) applyThemeMotion(rec *NodeRecord, fail func(string) error) error {
	setting, err := parseThemeMotion(rec.props)
	if err != nil {
		return fail("motion: " + err.Error())
	}
	a.Post(func() {
		a.dispMu.Lock()
		ctx := a.ctx
		a.dispMu.Unlock()
		if ctx != nil {
			ctx.SetMotion(setting)
		}
	})
	return nil
}

// ControlThemeTokens carries UIArc selection-control tokens (Control.*) onto a
// derived ui.Theme so native-painted controls (for example the adapter slider
// track/thumb) can use the exact palette values.
type ControlThemeTokens struct {
	On, Glyph, Track, TrackHover, Thumb, ThumbOn, Fill s.Color
}

var controlThemeKey = ui.NewThemeKey[ControlThemeTokens]()

// LookupThemeControl reads the optional Control.* token extension on a theme.
func LookupThemeControl(t *ui.Theme) (ControlThemeTokens, bool) {
	if t == nil {
		return ControlThemeTokens{}, false
	}
	v, ok := controlThemeKey.Lookup(t)
	return v, ok
}

// applyThemePalette overrides semantic ui.Theme fields from the ThemeProvider
// palette prop. Color values accept hex or token names; focusRingWidth,
// focusRingOffset, radius and fontSize accept numbers.
func applyThemePalette(t *ui.Theme, raw any, base *ui.Theme) error {
	m, ok := raw.(map[string]any)
	if !ok {
		return fmt.Errorf("expected an object, got %T", raw)
	}
	ctrlColorFields := map[string]*s.Color{}
	var ctrl ControlThemeTokens
	hasCtrl := false
	ctrlTargets := map[string]*s.Color{
		"controlOn":         &ctrl.On,
		"controlGlyph":      &ctrl.Glyph,
		"controlTrack":      &ctrl.Track,
		"controlTrackHover": &ctrl.TrackHover,
		"controlThumb":      &ctrl.Thumb,
		"controlThumbOn":    &ctrl.ThumbOn,
		"controlFill":       &ctrl.Fill,
	}
	for k, target := range ctrlTargets {
		ctrlColorFields[k] = target
	}
	colorFields := map[string]*s.Color{
		"background":        &t.Background,
		"surface":           &t.Surface,
		"surfaceHover":      &t.SurfaceHover,
		"surfacePressed":    &t.SurfacePressed,
		"border":            &t.Border,
		"borderStrong":      &t.BorderStrong,
		"text":              &t.Text,
		"textMuted":         &t.TextMuted,
		"accent":            &t.Accent,
		"accentHover":       &t.AccentHover,
		"accentPressed":     &t.AccentPressed,
		"accentText":        &t.AccentText,
		"inactiveAccent":    &t.InactiveAccent,
		"focus":             &t.Focus,
		"selection":         &t.Selection,
		"danger":            &t.Danger,
		"warning":           &t.Warning,
		"success":           &t.Success,
		"scrollbar":         &t.Scrollbar,
		"inverse":           &t.Inverse,
		"inverseText":       &t.InverseText,
		"menuHighlight":     &t.MenuHighlight,
		"menuHighlightText": &t.MenuHighlightText,
	}
	numberFields := map[string]*float32{
		"focusRingWidth":  &t.FocusRingWidth,
		"focusRingOffset": &t.FocusRingOffset,
		"radius":          &t.Radius,
		"fontSize":        &t.FontSize,
	}
	for key, value := range m {
		if target, ok := colorFields[key]; ok {
			str, ok := value.(string)
			if !ok {
				return fmt.Errorf("%s expects a color string, got %T", key, value)
			}
			c, err := resolveThemeColor(str, base)
			if err != nil {
				return fmt.Errorf("%s: %w", key, err)
			}
			*target = c
			continue
		}
		if target, ok := ctrlColorFields[key]; ok {
			str, ok := value.(string)
			if !ok {
				return fmt.Errorf("%s expects a color string, got %T", key, value)
			}
			c, err := resolveThemeColor(str, base)
			if err != nil {
				return fmt.Errorf("%s: %w", key, err)
			}
			*target = c
			hasCtrl = true
			continue
		}
		if target, ok := numberFields[key]; ok {
			f, ok := propFloatAny(value)
			if !ok {
				return fmt.Errorf("%s expects a number, got %T", key, value)
			}
			*target = float32(f)
			continue
		}
		return fmt.Errorf("unknown palette key %q", key)
	}
	if hasCtrl {
		*t = *controlThemeKey.With(t, ctrl)
	}
	return nil
}

// spacingThemeKey attaches a ThemeProvider spacing override as an extension
// token via ui.NewThemeKey / ThemeKey.With, in addition to updating Theme.Spacing.
var spacingThemeKey = ui.NewThemeKey[float32]()

// tokensThemeKey attaches ThemeProvider custom tokens to the derived theme.
var tokensThemeKey = ui.NewThemeKey[map[string]any]()

// LookupThemeSpacing reads the ThemeProvider spacing extension token from a
// derived theme (useful to components/tests that consume ui.ThemeKey values).
func LookupThemeSpacing(t *ui.Theme) (float32, bool) {
	return spacingThemeKey.Lookup(t)
}

// LookupThemeTokens reads the ThemeProvider custom token extension map from a
// derived theme.
func LookupThemeTokens(t *ui.Theme) (map[string]any, bool) {
	return tokensThemeKey.Lookup(t)
}

func resolveThemeColor(str string, base *ui.Theme) (s.Color, error) {
	if strings.HasPrefix(str, "#") || isHexString(str) {
		return s.ParseHex(str)
	}
	if base != nil {
		switch str {
		case "background", "bg":
			return base.Background, nil
		case "surface":
			return base.Surface, nil
		case "surfaceHover":
			return base.SurfaceHover, nil
		case "surfacePressed":
			return base.SurfacePressed, nil
		case "border":
			return base.Border, nil
		case "fg", "text":
			return base.Text, nil
		case "muted", "textMuted":
			return base.TextMuted, nil
		case "accent":
			return base.Accent, nil
		case "accentHover":
			return base.AccentHover, nil
		case "accentPressed":
			return base.AccentPressed, nil
		case "accentText":
			return base.AccentText, nil
		case "danger":
			return base.Danger, nil
		case "warning":
			return base.Warning, nil
		case "success":
			return base.Success, nil
		}
	}
	return s.Color{}, fmt.Errorf("unknown color token %q", str)
}

func decodeImageProp(value any) (ui.ImageSource, error) {
	str, ok := value.(string)
	if !ok {
		return nil, fmt.Errorf("src expects a string (data URL or SVG markup), got %T", value)
	}
	str = strings.TrimSpace(str)
	if str == "" {
		return nil, nil
	}
	if strings.HasPrefix(str, "<svg") || strings.HasPrefix(str, "<?xml") {
		return ui.ParseSVG([]byte(str))
	}
	if strings.HasPrefix(str, "data:") {
		comma := strings.IndexByte(str, ',')
		if comma < 0 {
			return nil, fmt.Errorf("invalid data URL")
		}
		meta := str[len("data:"):comma]
		payload := str[comma+1:]
		isBase64 := strings.Contains(meta, ";base64")
		media := strings.SplitN(meta, ";", 2)[0]
		var data []byte
		var err error
		if isBase64 {
			data, err = base64.StdEncoding.DecodeString(payload)
		} else {
			var unescaped string
			unescaped, err = url.PathUnescape(payload)
			data = []byte(unescaped)
		}
		if err != nil {
			return nil, fmt.Errorf("invalid data URL payload: %w", err)
		}
		if strings.Contains(media, "svg") {
			return ui.ParseSVG(data)
		}
		if media == "" || strings.HasPrefix(media, "image/") {
			src, derr := ui.DecodeImage(data)
			if derr != nil {
				return nil, fmt.Errorf("decode image: %w", derr)
			}
			return src, nil
		}
		return nil, fmt.Errorf("unsupported data URL media type %q", media)
	}
	return nil, fmt.Errorf("unsupported image src (use a data: URL or SVG markup; file paths are not read by the adapter)")
}
