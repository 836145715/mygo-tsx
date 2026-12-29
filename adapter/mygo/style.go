package mygo

import (
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

var colorTokens = map[string]s.Color{
	"background":        s.Palette.Background,
	"bg":                s.Palette.Background,
	"surface":           s.Palette.Surface,
	"surfaceHover":      s.Palette.SurfaceHover,
	"surfacePressed":    s.Palette.SurfacePressed,
	"border":            s.Palette.Border,
	"fg":                s.Palette.Text,
	"text":              s.Palette.Text,
	"muted":             s.Palette.TextMuted,
	"textMuted":         s.Palette.TextMuted,
	"accent":            s.Palette.Accent,
	"accentHover":       s.Palette.AccentHover,
	"accentPressed":     s.Palette.AccentPressed,
	"accentText":        s.Palette.AccentText,
	"danger":            s.Palette.Danger,
	"warning":           s.Palette.Warning,
	"success":           s.Palette.Success,
	"selection":         s.Palette.Selection,
	"focus":             s.Palette.Focus,
	"scrollbar":         s.Palette.Scrollbar,
	"borderStrong":      s.Palette.BorderStrong,
	"inverse":           s.Palette.Inverse,
	"inverseText":       s.Palette.InverseText,
	"menuHighlight":     s.Palette.MenuHighlight,
	"menuHighlightText": s.Palette.MenuHighlightText,
}

func resolveColor(v any) (s.Color, error) {
	str, ok := v.(string)
	if !ok {
		return s.Color{}, fmt.Errorf("expected color token or hex string, got %T", v)
	}
	// Light/dark pair written by the appearance layer for tokens that follow
	// the window's appearance without a JS style update (e.g. "ld:#f3f3f3:#222222").
	if strings.HasPrefix(str, "ld:") {
		pair := strings.SplitN(str[len("ld:"):], ":", 2)
		if len(pair) != 2 || pair[0] == "" || pair[1] == "" {
			return s.Color{}, fmt.Errorf("invalid light/dark color pair %q", str)
		}
		light, err := resolveBaseColor(pair[0])
		if err != nil {
			return s.Color{}, err
		}
		dark, err := resolveBaseColor(pair[1])
		if err != nil {
			return s.Color{}, err
		}
		return s.LightDark(light, dark), nil
	}
	return resolveBaseColor(str)
}

func resolveBaseColor(str string) (s.Color, error) {
	if c, ok := colorTokens[str]; ok {
		return c, nil
	}
	if strings.HasPrefix(str, "#") || isHexString(str) {
		c, err := s.ParseHex(str)
		if err != nil {
			return s.Color{}, err
		}
		return c, nil
	}
	return s.Color{}, fmt.Errorf("unknown color token %q", str)
}

func isHexString(s string) bool {
	if len(s) != 3 && len(s) != 4 && len(s) != 6 && len(s) != 8 {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
			return false
		}
	}
	return true
}

func asFloat(v any) (float32, error) {
	switch x := v.(type) {
	case float64:
		return float32(x), nil
	case float32:
		return x, nil
	case int:
		return float32(x), nil
	case int64:
		return float32(x), nil
	case uint32:
		return float32(x), nil
	default:
		return 0, fmt.Errorf("expected number, got %T", v)
	}
}

func asBool(v any) (bool, error) {
	b, ok := v.(bool)
	if !ok {
		return false, fmt.Errorf("expected boolean, got %T", v)
	}
	return b, nil
}

func asString(v any) (string, error) {
	str, ok := v.(string)
	if !ok {
		return "", fmt.Errorf("expected string, got %T", v)
	}
	return str, nil
}

func parseAlignment(str string) (s.Alignment, error) {
	var alignment s.Alignment
	switch str {
	case "start":
		alignment = s.Start
	case "center":
		alignment = s.Center
	case "end":
		alignment = s.End
	case "stretch":
		alignment = s.Stretch
	case "spaceBetween":
		alignment = s.SpaceBetween
	case "spaceAround":
		alignment = s.SpaceAround
	case "spaceEvenly":
		alignment = s.SpaceEvenly
	case "baseline":
		alignment = s.Baseline
	default:
		return 0, fmt.Errorf("unknown alignment %q", str)
	}
	return alignment, nil
}

func alignmentAttr(key string, v any) (s.Attr, error) {
	str, err := asString(v)
	if err != nil {
		return s.Attr{}, err
	}
	alignment, err := parseAlignment(str)
	if err != nil {
		return s.Attr{}, err
	}
	if key == "align" {
		return s.Align(alignment), nil
	}
	return s.Justify(alignment), nil
}

func asLength(v any) (s.Length, error) {
	if str, ok := v.(string); ok {
		switch str {
		case "fill":
			return s.Fill, nil
		case "fit":
			return s.Fit, nil
		case "auto":
			return s.Auto, nil
		case "minContent":
			return s.MinContent, nil
		case "maxContent":
			return s.MaxContent, nil
		default:
			return 0, fmt.Errorf("unknown length %q (want a number or fill, fit, auto, minContent, maxContent)", str)
		}
	}
	f, err := asFloat(v)
	if err != nil {
		return 0, err
	}
	return s.Length(f), nil
}

func asFontWeight(v any) (s.Weight, error) {
	if str, ok := v.(string); ok {
		switch strings.ToLower(str) {
		case "thin":
			return s.Thin, nil
		case "light":
			return s.Light, nil
		case "regular", "normal":
			return s.Regular, nil
		case "medium":
			return s.Medium, nil
		case "semibold", "semi-bold":
			return s.Semibold, nil
		case "bold":
			return s.Bold, nil
		case "black":
			return s.Weight(900), nil
		default:
			return 0, fmt.Errorf("unknown fontWeight %q", str)
		}
	}
	f, err := asFloat(v)
	if err != nil {
		return 0, err
	}
	n := int(math.Round(float64(f)))
	if n < 1 || n > 1000 {
		return 0, fmt.Errorf("fontWeight must be within 1..1000")
	}
	return s.Weight(n), nil
}

func parseCursorShape(str string) (s.CursorShape, bool) {
	switch strings.ToLower(str) {
	case "default", "arrow":
		return s.CursorDefault, true
	case "pointer", "hand":
		return s.CursorPointer, true
	case "text", "ibeam":
		return s.CursorText, true
	case "move":
		return s.CursorMove, true
	case "ew-resize", "resizeew":
		return s.CursorResizeEW, true
	case "ns-resize", "resizens":
		return s.CursorResizeNS, true
	case "nwse-resize", "resizenwse":
		return s.CursorResizeNWSE, true
	case "nesw-resize", "resizenesw":
		return s.CursorResizeNESW, true
	case "not-allowed", "notallowed":
		return s.CursorNotAllowed, true
	case "crosshair":
		return s.CursorCrosshair, true
	case "grab":
		return s.CursorGrab, true
	case "grabbing":
		return s.CursorGrabbing, true
	case "copy":
		return s.CursorCopy, true
	case "alias":
		return s.CursorAlias, true
	default:
		return 0, false
	}
}

func asOverflow(v any) (s.OverflowMode, error) {
	str, err := asString(v)
	if err != nil {
		return 0, err
	}
	switch str {
	case "visible":
		return s.Visible, nil
	case "clip":
		return s.Clip, nil
	case "scroll":
		return s.Scroll, nil
	case "scrollX", "scroll-x":
		return s.ScrollX, nil
	case "scrollBoth", "scroll-both":
		return s.ScrollBoth, nil
	case "clipX", "clip-x":
		return s.ClipX, nil
	case "clipY", "clip-y":
		return s.ClipY, nil
	default:
		return 0, fmt.Errorf("unknown overflow %q", str)
	}
}

func parseShadow(v any) (s.BoxShadow, error) {
	spec, ok := v.(map[string]any)
	if !ok {
		return s.BoxShadow{}, fmt.Errorf("shadow expects an object or array of objects, got %T", v)
	}
	bs := s.BoxShadow{Color: s.RGB(0, 0, 0)}
	for key, raw := range spec {
		switch key {
		case "x":
			f, err := asFloat(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.x: %w", err)
			}
			bs.X = f
		case "y":
			f, err := asFloat(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.y: %w", err)
			}
			bs.Y = f
		case "blur":
			f, err := asFloat(raw)
			if err != nil || f < 0 {
				return s.BoxShadow{}, fmt.Errorf("shadow.blur expects a non-negative number")
			}
			bs.Blur = f
		case "spread":
			f, err := asFloat(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.spread: %w", err)
			}
			bs.Spread = f
		case "color":
			c, err := resolveColor(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.color: %w", err)
			}
			bs.Color = c
		case "inset":
			b, err := asBool(raw)
			if err != nil {
				return s.BoxShadow{}, fmt.Errorf("shadow.inset: %w", err)
			}
			bs.Inset = b
		default:
			return s.BoxShadow{}, fmt.Errorf("unknown shadow property %q", key)
		}
	}
	return bs, nil
}

func asShadowAttr(v any) (s.Attr, error) {
	if arr, ok := v.([]any); ok {
		if len(arr) == 0 {
			return s.Shadow([]s.BoxShadow{}), nil
		}
		list := make([]s.BoxShadow, 0, len(arr))
		for i, item := range arr {
			bs, err := parseShadow(item)
			if err != nil {
				return s.Attr{}, fmt.Errorf("shadow[%d]: %w", i, err)
			}
			list = append(list, bs)
		}
		return s.Shadow(list), nil
	}
	bs, err := parseShadow(v)
	if err != nil {
		return s.Attr{}, err
	}
	return s.Shadow(bs), nil
}

type styleMode int

const (
	// styleModeFull compiles a base style: geometry/paint attributes, state
	// styles, Enter/Exit, Animate and Match.
	styleModeFull styleMode = iota
	// styleModeState compiles constant attributes used inside a state,
	// Enter or Exit (states and animation declarations cannot nest).
	styleModeState
)

func compileStyleAttrs(spec map[string]any, mode styleMode) ([]s.Attr, error) {
	keys := make([]string, 0, len(spec))
	for k := range spec {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	attrs := make([]s.Attr, 0, len(keys))
	// States are emitted last so they override base properties (MyGo later
	// attributes win).
	var states []s.Attr
	var animateSpec map[string]any
	var matchVal any
	hasMatch := false
	for _, key := range keys {
		v := spec[key]
		switch key {
		case "hover", "pressed", "focused", "focusVisible", "checked", "disabled":
			if mode == styleModeState {
				return nil, fmt.Errorf("state style %q cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, fmt.Errorf("state style %q expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, err
			}
			bundle := s.Of(inner...)
			switch key {
			case "hover":
				states = append(states, s.Hover(bundle))
			case "pressed":
				states = append(states, s.Pressed(bundle))
			case "focused":
				states = append(states, s.Focused(bundle))
			case "focusVisible":
				states = append(states, s.FocusVisible(bundle))
			case "checked":
				states = append(states, s.Checked(bundle))
			case "disabled":
				states = append(states, s.Disabled(bundle))
			}
			continue
		case "enter", "exit":
			if mode == styleModeState {
				return nil, fmt.Errorf("%s cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, fmt.Errorf("%s expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			if key == "enter" {
				attrs = append(attrs, s.Enter(inner...))
			} else {
				attrs = append(attrs, s.Exit(inner...))
			}
			continue
		case "animate":
			if mode == styleModeState {
				return nil, fmt.Errorf("animate cannot be nested")
			}
			m, ok := v.(map[string]any)
			if !ok {
				return nil, fmt.Errorf("animate expects an object")
			}
			animateSpec = m
			continue
		case "matchId":
			if mode == styleModeState {
				return nil, fmt.Errorf("matchId cannot be nested")
			}
			matchVal = v
			hasMatch = true
			continue
		case "align", "justify":
			a, err := alignmentAttr(key, v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, a)
			continue
		case "alignSelf":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("alignSelf: %w", err)
			}
			alignment, err := parseAlignment(str)
			if err != nil {
				return nil, fmt.Errorf("alignSelf: %w", err)
			}
			attrs = append(attrs, s.AlignSelf(alignment))
			continue
		case "overflow":
			mode, err := asOverflow(v)
			if err != nil {
				return nil, fmt.Errorf("overflow: %w", err)
			}
			attrs = append(attrs, s.Overflow(mode))
			continue
		case "noWrap":
			b, err := asBool(v)
			if err != nil {
				return nil, fmt.Errorf("noWrap: %w", err)
			}
			attrs = append(attrs, s.NoWrap(b))
			continue
		case "italic":
			b, err := asBool(v)
			if err != nil {
				return nil, fmt.Errorf("italic: %w", err)
			}
			attrs = append(attrs, s.Italic(b))
			continue
		case "wrap":
			b, err := asBool(v)
			if err != nil {
				return nil, fmt.Errorf("wrap: %w", err)
			}
			attrs = append(attrs, s.Wrap(b))
			continue
		case "fontFeatures":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("fontFeatures: %w", err)
			}
			attrs = append(attrs, s.FontFeatures(str))
			continue
		case "fontFamily":
			str, err := asString(v)
			if err != nil || strings.TrimSpace(str) == "" {
				if err == nil {
					err = fmt.Errorf("must not be empty")
				}
				return nil, fmt.Errorf("fontFamily: %w", err)
			}
			attrs = append(attrs, s.Font(str))
			continue
		case "cursor":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("cursor: %w", err)
			}
			shape, ok := parseCursorShape(str)
			if !ok {
				return nil, fmt.Errorf("cursor: unknown value %q", str)
			}
			attrs = append(attrs, s.Cursor(shape))
			continue
		case "fontWeight":
			w, err := asFontWeight(v)
			if err != nil {
				return nil, fmt.Errorf("fontWeight: %w", err)
			}
			attrs = append(attrs, s.FontWeight(w))
			continue
		case "shadow":
			a, err := asShadowAttr(v)
			if err != nil {
				return nil, fmt.Errorf("shadow: %w", err)
			}
			attrs = append(attrs, a)
			continue
		case "position":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("position: %w", err)
			}
			switch str {
			case "relative":
				attrs = append(attrs, s.Position(s.Relative))
			case "absolute":
				attrs = append(attrs, s.Position(s.Absolute))
			case "sticky":
				attrs = append(attrs, s.Position(s.Sticky))
			default:
				return nil, fmt.Errorf("position: unknown value %q", str)
			}
			continue
		case "direction":
			str, err := asString(v)
			if err != nil {
				return nil, fmt.Errorf("direction: %w", err)
			}
			switch str {
			case "horizontal", "row":
				attrs = append(attrs, s.Direction(s.Horizontal))
			case "vertical", "column":
				attrs = append(attrs, s.Direction(s.Vertical))
			default:
				return nil, fmt.Errorf("direction: unknown value %q", str)
			}
			continue
		case "bg":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("bg: %w", err)
			}
			attrs = append(attrs, s.Background(c))
			continue
		case "fg", "color", "textColor":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, s.TextColor(c))
			continue
		case "borderColor", "borderColorToken":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, s.BorderColor(c))
			continue
		case "placeholderColor":
			c, err := resolveColor(v)
			if err != nil {
				return nil, fmt.Errorf("placeholderColor: %w", err)
			}
			attrs = append(attrs, s.PlaceholderColor(c))
			continue
		case "collapse":
			b, err := asBool(v)
			if err != nil {
				return nil, fmt.Errorf("collapse: %w", err)
			}
			attrs = append(attrs, s.Collapse(b))
			continue
		}
		n, err := asFloat(v) // numeric properties below; length props also
		if key == "w" || key == "h" || key == "minW" || key == "minH" || key == "maxW" || key == "maxH" ||
			key == "top" || key == "right" || key == "bottom" || key == "left" {
			ln, lerr := asLength(v)
			if lerr != nil {
				return nil, fmt.Errorf("%s: %w", key, lerr)
			}
			switch key {
			case "w":
				attrs = append(attrs, s.Width(ln))
			case "h":
				attrs = append(attrs, s.Height(ln))
			case "minW":
				attrs = append(attrs, s.MinWidth(ln))
			case "minH":
				attrs = append(attrs, s.MinHeight(ln))
			case "maxW":
				attrs = append(attrs, s.MaxWidth(ln))
			case "maxH":
				attrs = append(attrs, s.MaxHeight(ln))
			case "top":
				attrs = append(attrs, s.Top(ln))
			case "right":
				attrs = append(attrs, s.Right(ln))
			case "bottom":
				attrs = append(attrs, s.Bottom(ln))
			case "left":
				attrs = append(attrs, s.Left(ln))
			}
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("%s: %w", key, err)
		}
		switch key {
		case "gap":
			attrs = append(attrs, s.Gap(n))
		case "gapX":
			attrs = append(attrs, s.GapX(n))
		case "gapY":
			attrs = append(attrs, s.GapY(n))
		case "grow":
			attrs = append(attrs, s.Grow(n))
		case "shrink":
			attrs = append(attrs, s.Shrink(n))
		case "p":
			attrs = append(attrs, s.Padding(n))
		case "px":
			attrs = append(attrs, s.PaddingX(n))
		case "py":
			attrs = append(attrs, s.PaddingY(n))
		case "pt":
			attrs = append(attrs, s.PaddingTop(n))
		case "pr":
			attrs = append(attrs, s.PaddingRight(n))
		case "pb":
			attrs = append(attrs, s.PaddingBottom(n))
		case "pl":
			attrs = append(attrs, s.PaddingLeft(n))
		case "radius":
			attrs = append(attrs, s.Radius(n))
		case "opacity":
			attrs = append(attrs, s.Opacity(n))
		case "fontSize":
			attrs = append(attrs, s.FontSize(n))
		case "lineHeight":
			if n < 0 {
				return nil, fmt.Errorf("lineHeight must not be negative")
			}
			attrs = append(attrs, s.LineHeight(n))
		case "letterSpacing":
			attrs = append(attrs, s.LetterSpacing(n))
		case "maxLines":
			if n < 0 || float64(n) != math.Trunc(float64(n)) {
				return nil, fmt.Errorf("maxLines expects a non-negative integer, got %v", n)
			}
			attrs = append(attrs, s.MaxLines(int(n)))
		case "borderWidth":
			attrs = append(attrs, s.BorderWidth(n))
		case "zIndex":
			if float64(n) != math.Trunc(float64(n)) || n < -32768 || n > 32767 {
				return nil, fmt.Errorf("zIndex expects an integer within -32768..32767, got %v", n)
			}
			attrs = append(attrs, s.ZIndex(int(n)))
		case "x":
			attrs = append(attrs, s.X(n))
		case "y":
			attrs = append(attrs, s.Y(n))
		case "scale":
			attrs = append(attrs, s.Scale(n))
		case "scaleX":
			attrs = append(attrs, s.ScaleX(n))
		case "scaleY":
			attrs = append(attrs, s.ScaleY(n))
		case "rotate":
			attrs = append(attrs, s.Rotate(n))
		case "rotateX":
			attrs = append(attrs, s.RotateX(n))
		case "rotateY":
			attrs = append(attrs, s.RotateY(n))
		case "blur":
			if n < 0 {
				return nil, fmt.Errorf("blur must not be negative")
			}
			attrs = append(attrs, s.Blur(n))
		default:
			return nil, fmt.Errorf("unknown style property %q", key)
		}
	}
	attrs = append(attrs, states...)
	if animateSpec != nil || hasMatch {
		tr, err := compileTransition(animateSpec, hasMatch, matchVal)
		if err != nil {
			return nil, fmt.Errorf("animate: %w", err)
		}
		attrs = append(attrs, ui.Animate(tr))
	}
	return attrs, nil
}

// matchID is the adapter's own private type for Transition.Match identities,
// so a matchId can never accidentally equal another app's Match identity.
type matchID string

// compileTransition maps the declarative animate/matchId spec onto MyGo's
// ui.Transition / ui.Animation. Aliasing the supported fields keeps this
// mapping honest: no frame-by-frame interpolation is exposed to JS.
func compileTransition(spec map[string]any, hasMatch bool, matchVal any) (*ui.Transition, error) {
	tr := &ui.Transition{}
	if hasMatch {
		switch x := matchVal.(type) {
		case string:
			if x == "" {
				return nil, fmt.Errorf("matchId must not be empty")
			}
			tr.Match = matchID(x)
		case float64:
			tr.Match = matchID(strconv.FormatFloat(x, 'f', -1, 64))
		case int:
			tr.Match = matchID(strconv.Itoa(x))
		default:
			return nil, fmt.Errorf("matchId expects a string or number, got %T", matchVal)
		}
	}
	if spec == nil {
		return tr, nil
	}
	// Animation configuration: either a curve (duration/easing) or a spring.
	var anim ui.Animation
	hasCurve := false
	hasSpring := false
	if raw, ok := spec["duration"]; ok {
		ms, err := transitionDuration(raw, "duration")
		if err != nil {
			return nil, err
		}
		anim.Duration = ms
		hasCurve = true
	}
	if raw, ok := spec["easing"]; ok {
		ease, err := compileEasing(raw)
		if err != nil {
			return nil, err
		}
		anim.Ease = ease
	}
	if raw, ok := spec["spring"]; ok {
		so, err := compileSpring(raw)
		if err != nil {
			return nil, err
		}
		anim.Spring = so
		hasSpring = true
	}
	if hasCurve && hasSpring {
		return nil, fmt.Errorf("use either duration or spring, not both")
	}
	if raw, ok := spec["delay"]; ok {
		ms, err := transitionDuration(raw, "delay")
		if err != nil {
			return nil, err
		}
		if ms < 0 {
			return nil, fmt.Errorf("delay must not be negative")
		}
		anim.Delay = ms
	}
	if raw, ok := spec["nonMotion"]; ok {
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("nonMotion expects a boolean")
		}
		anim.NonMotion = b
	}
	if raw, ok := spec["oklab"]; ok {
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("oklab expects a boolean")
		}
		anim.Oklab = b
	}
	tr.Animation = anim

	boolKeys := map[string]*bool{
		"colors":       &tr.Colors,
		"opacity":      &tr.Opacity,
		"radius":       &tr.Radius,
		"shadow":       &tr.Shadow,
		"pose":         &tr.Pose,
		"position":     &tr.Position,
		"size":         &tr.Size,
		"width":        &tr.Width,
		"height":       &tr.Height,
		"clipInset":    &tr.ClipInset,
		"afterExits":   &tr.AfterExits,
		"flip":         &tr.Flip,
		"fly":          &tr.Fly,
		"scaleContent": &tr.ScaleContent,
	}
	for key, target := range boolKeys {
		raw, ok := spec[key]
		if !ok {
			continue
		}
		b, ok := raw.(bool)
		if !ok {
			return nil, fmt.Errorf("%s expects a boolean", key)
		}
		*target = b
	}
	if raw, ok := spec["exitDuration"]; ok {
		ms, err := transitionDuration(raw, "exitDuration")
		if err != nil {
			return nil, err
		}
		tr.ExitDuration = ms
	}
	if raw, ok := spec["exitEasing"]; ok {
		ease, err := compileEasing(raw)
		if err != nil {
			return nil, fmt.Errorf("exitEasing: %w", err)
		}
		tr.ExitEase = ease
	}
	if raw, ok := spec["exitDelay"]; ok {
		ms, err := transitionDuration(raw, "exitDelay")
		if err != nil {
			return nil, err
		}
		tr.ExitDelay = ms
	}
	for key := range spec {
		switch key {
		case "duration", "easing", "spring", "delay", "nonMotion", "oklab",
			"exitDuration", "exitEasing", "exitDelay":
			continue
		}
		if _, ok := boolKeys[key]; !ok {
			return nil, fmt.Errorf("unknown animation option %q", key)
		}
	}
	return tr, nil
}

func transitionDuration(v any, key string) (time.Duration, error) {
	f, ok := propFloatAny(v)
	if !ok {
		return 0, fmt.Errorf("%s expects a number of milliseconds, got %T", key, v)
	}
	if math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s must be finite", key)
	}
	ms := math.Round(f)
	if math.Abs(ms) > float64(10*time.Minute/time.Millisecond) {
		return 0, fmt.Errorf("%s is too large", key)
	}
	return time.Duration(ms) * time.Millisecond, nil
}

func compileSpring(v any) (ui.SpringOptions, error) {
	switch x := v.(type) {
	case string:
		switch x {
		case "smooth":
			return ui.Smooth.Spring, nil
		case "snappy":
			return ui.Snappy.Spring, nil
		case "bouncy":
			return ui.Bouncy.Spring, nil
		default:
			return ui.SpringOptions{}, fmt.Errorf("unknown spring preset %q (want smooth, snappy or bouncy)", x)
		}
	case map[string]any:
		so := ui.Smooth.Spring
		preset := ""
		if raw, ok := x["preset"]; ok {
			s, ok := raw.(string)
			if !ok {
				return ui.SpringOptions{}, fmt.Errorf("spring.preset expects a string")
			}
			preset = s
			switch s {
			case "smooth":
				so = ui.Smooth.Spring
			case "snappy":
				so = ui.Snappy.Spring
			case "bouncy":
				so = ui.Bouncy.Spring
			default:
				return ui.SpringOptions{}, fmt.Errorf("unknown spring preset %q", s)
			}
		}
		physical := false
		if raw, ok := x["stiffness"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.stiffness expects a non-negative number")
			}
			so.Stiffness = f
			physical = true
		}
		if raw, ok := x["damping"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.damping expects a non-negative number")
			}
			so.Damping = f
			physical = true
		}
		if raw, ok := x["mass"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.mass expects a non-negative number")
			}
			so.Mass = f
		}
		if raw, ok := x["duration"]; ok {
			ms, err := transitionDuration(raw, "spring.duration")
			if err != nil {
				return ui.SpringOptions{}, err
			}
			if ms < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.duration must not be negative")
			}
			so.Duration = ms
		}
		if raw, ok := x["bounce"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f <= -1 || f >= 1 {
				return ui.SpringOptions{}, fmt.Errorf("spring.bounce must be between -1 and 1")
			}
			so.Bounce = f
		}
		if raw, ok := x["precision"]; ok {
			f, ok := propFloatAny(raw)
			if !ok || f < 0 {
				return ui.SpringOptions{}, fmt.Errorf("spring.precision expects a non-negative number")
			}
			so.Precision = f
		}
		if _, ok := x["delay"]; ok {
			return ui.SpringOptions{}, fmt.Errorf("spring.delay is not supported; use animate.delay")
		}
		// MyGo panics when Duration/Bounce are combined with physical
		// stiffness/damping. Reject the invalid combination here as a
		// structured RenderError instead of panicking on the UI thread.
		if physical {
			if preset != "" {
				return ui.SpringOptions{}, fmt.Errorf("spring.preset cannot be combined with stiffness/damping")
			}
			if _, hasDur := x["duration"]; hasDur {
				return ui.SpringOptions{}, fmt.Errorf("spring.duration cannot be combined with stiffness/damping")
			}
			if _, hasBounce := x["bounce"]; hasBounce {
				return ui.SpringOptions{}, fmt.Errorf("spring.bounce cannot be combined with stiffness/damping")
			}
			so.Duration = 0
			so.Bounce = 0
		}
		for key := range x {
			switch key {
			case "preset", "duration", "bounce", "mass", "stiffness", "damping", "precision":
			default:
				return ui.SpringOptions{}, fmt.Errorf("unknown spring option %q", key)
			}
		}
		return so, nil
	default:
		return ui.SpringOptions{}, fmt.Errorf("spring expects a preset string or an object, got %T", v)
	}
}

func compileEasing(v any) (ui.Easing, error) {
	switch x := v.(type) {
	case string:
		switch x {
		case "linear":
			return ui.Linear, nil
		case "easeIn", "ease-in":
			return ui.EaseIn, nil
		case "easeOut", "ease-out":
			return ui.EaseOut, nil
		case "easeInOut", "ease-in-out", "ease":
			return ui.EaseInOut, nil
		case "bounce":
			return ui.Bounce(ui.EaseOut), nil
		default:
			return nil, fmt.Errorf("unknown easing %q (want linear, easeIn, easeOut, easeInOut, bounce or [x1,y1,x2,y2])", x)
		}
	case []any:
		if len(x) != 4 {
			return nil, fmt.Errorf("cubic bezier easing expects [x1, y1, x2, y2]")
		}
		vals := make([]float64, 4)
		for i, raw := range x {
			f, ok := propFloatAny(raw)
			if !ok {
				return nil, fmt.Errorf("cubic bezier easing expects numbers")
			}
			vals[i] = f
		}
		if vals[0] < 0 || vals[0] > 1 || vals[2] < 0 || vals[2] > 1 {
			return nil, fmt.Errorf("cubic bezier x1 and x2 must be within 0 and 1")
		}
		return ui.CubicBezier(float32(vals[0]), float32(vals[1]), float32(vals[2]), float32(vals[3])), nil
	default:
		return nil, fmt.Errorf("easing expects a name or [x1,y1,x2,y2], got %T", v)
	}
}

func compileStyleSpec(spec map[string]any) (s.Attr, error) {
	attrs, err := compileStyleAttrs(spec, styleModeFull)
	if err != nil {
		return s.Attr{}, &protocol.RenderError{Prop: "style", Message: err.Error()}
	}
	return s.Of(attrs...), nil
}

func styleCacheKey(spec map[string]any) string {
	b, err := json.Marshal(spec)
	if err != nil {
		return fmt.Sprint(spec)
	}
	return string(b)
}
