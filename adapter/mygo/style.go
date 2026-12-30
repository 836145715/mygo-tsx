package mygo

import (
	"encoding/json"
	"fmt"
	"math"
	"sort"
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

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
		case "hover", "pressed", "focused", "focusVisible", "checked", "disabled",
			"groupHover", "groupPressed", "groupFocusWithin", "focusWithin", "invalid":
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
			case "groupHover":
				states = append(states, s.GroupHover(bundle))
			case "groupPressed":
				states = append(states, s.GroupPressed(bundle))
			case "groupFocusWithin":
				states = append(states, s.GroupFocusWithin(bundle))
			case "focusWithin":
				states = append(states, s.FocusWithin(bundle))
			case "invalid":
				states = append(states, s.Invalid(bundle))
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
