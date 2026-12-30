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

// styleFlags are element-level style intents that MyGo exposes as Element
// methods (Selectable/Unselectable) rather than style.Attr attributes. They
// are collected from the top-level spec by compileStyleSpecMeta.
type styleFlags struct {
	selectable   bool
	unselectable bool
}

func compileStyleAttrs(spec map[string]any, mode styleMode) ([]s.Attr, error) {
	attrs, _, err := compileStyleAttrsWithFlags(spec, mode)
	return attrs, err
}

func compileStyleAttrsWithFlags(spec map[string]any, mode styleMode) ([]s.Attr, styleFlags, error) {
	var flags styleFlags
	keys := make([]string, 0, len(spec))
	for k := range spec {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	attrs := make([]s.Attr, 0, len(keys))
	// MyGo exposes border widths as one all-edges attribute, so borderWidth
	// and the per-side border*Width keys are merged into one attr before the
	// loop. Other properties keep their sorted-key emission order.
	borderAttr, err := compileBorderWidthAttr(spec)
	if err != nil {
		return nil, flags, err
	}
	if borderAttr != nil {
		attrs = append(attrs, *borderAttr)
	}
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
				return nil, flags, fmt.Errorf("state style %q cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, flags, fmt.Errorf("state style %q expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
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
				return nil, flags, fmt.Errorf("%s cannot be nested", key)
			}
			stateSpec, ok := v.(map[string]any)
			if !ok {
				return nil, flags, fmt.Errorf("%s expects an object", key)
			}
			inner, err := compileStyleAttrs(stateSpec, styleModeState)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			if key == "enter" {
				attrs = append(attrs, s.Enter(inner...))
			} else {
				attrs = append(attrs, s.Exit(inner...))
			}
			continue
		case "animate":
			if mode == styleModeState {
				return nil, flags, fmt.Errorf("animate cannot be nested")
			}
			m, ok := v.(map[string]any)
			if !ok {
				return nil, flags, fmt.Errorf("animate expects an object")
			}
			animateSpec = m
			continue
		case "matchId":
			if mode == styleModeState {
				return nil, flags, fmt.Errorf("matchId cannot be nested")
			}
			matchVal = v
			hasMatch = true
			continue
		case "selectable", "unselectable":
			if mode == styleModeState {
				return nil, flags, fmt.Errorf("%s cannot be used inside a state, enter, exit or animate style", key)
			}
			b, err := asBool(v)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			if key == "selectable" {
				flags.selectable = b
			} else {
				flags.unselectable = b
			}
			continue
		case "borderWidth", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth":
			// Emitted by compileBorderWidthAttr.
			continue
		case "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor":
			return nil, flags, fmt.Errorf("%s: MyGo style supports only a single borderColor (per-side border colors are not supported)", key)
		case "borderStyle":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("borderStyle: %w", err)
			}
			ls, err := parseLineStyle(str)
			if err != nil {
				return nil, flags, fmt.Errorf("borderStyle: %w", err)
			}
			attrs = append(attrs, s.BorderStyle(ls))
			continue
		case "textAlign":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("textAlign: %w", err)
			}
			a, err := parseTextAlign(str)
			if err != nil {
				return nil, flags, fmt.Errorf("textAlign: %w", err)
			}
			attrs = append(attrs, s.TextAlign(a))
			continue
		case "alignContent":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("alignContent: %w", err)
			}
			a, err := parseAlignment(str)
			if err != nil {
				return nil, flags, fmt.Errorf("alignContent: %w", err)
			}
			attrs = append(attrs, s.AlignContent(a))
			continue
		case "aspectRatio":
			n, err := asFloat(v)
			if err != nil {
				return nil, flags, fmt.Errorf("aspectRatio: %w", err)
			}
			if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n <= 0 {
				return nil, flags, fmt.Errorf("aspectRatio must be a positive finite number, got %v", v)
			}
			attrs = append(attrs, s.AspectRatio(n))
			continue
		case "tabSize":
			n, err := asFloat(v)
			if err != nil {
				return nil, flags, fmt.Errorf("tabSize: %w", err)
			}
			if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n <= 0 {
				return nil, flags, fmt.Errorf("tabSize must be a positive finite number, got %v", v)
			}
			attrs = append(attrs, s.TabSize(n))
			continue
		case "columns":
			tracks, err := parseTrackList(v)
			if err != nil {
				return nil, flags, fmt.Errorf("columns: %w", err)
			}
			attrs = append(attrs, s.Columns(tracks))
			continue
		case "basis":
			ln, err := asLength(v)
			if err != nil {
				return nil, flags, fmt.Errorf("basis: %w", err)
			}
			attrs = append(attrs, s.Basis(ln))
			continue
		case "underline", "strikethrough", "singleLine", "noShrink", "breakAll", "balance", "pretty":
			b, err := asBool(v)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			switch key {
			case "underline":
				attrs = append(attrs, s.Underline(b))
			case "strikethrough":
				attrs = append(attrs, s.Strikethrough(b))
			case "singleLine":
				attrs = append(attrs, s.SingleLine(b))
			case "noShrink":
				attrs = append(attrs, s.NoShrink(b))
			case "breakAll":
				attrs = append(attrs, s.BreakAll(b))
			case "balance":
				attrs = append(attrs, s.Balance(b))
			case "pretty":
				attrs = append(attrs, s.Pretty(b))
			}
			continue
		case "ellipsis":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("ellipsis: %w", err)
			}
			attrs = append(attrs, s.Ellipsis(str))
			continue
		case "align", "justify":
			a, err := alignmentAttr(key, v)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, a)
			continue
		case "alignSelf":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("alignSelf: %w", err)
			}
			alignment, err := parseAlignment(str)
			if err != nil {
				return nil, flags, fmt.Errorf("alignSelf: %w", err)
			}
			attrs = append(attrs, s.AlignSelf(alignment))
			continue
		case "overflow":
			mode, err := asOverflow(v)
			if err != nil {
				return nil, flags, fmt.Errorf("overflow: %w", err)
			}
			attrs = append(attrs, s.Overflow(mode))
			continue
		case "noWrap":
			b, err := asBool(v)
			if err != nil {
				return nil, flags, fmt.Errorf("noWrap: %w", err)
			}
			attrs = append(attrs, s.NoWrap(b))
			continue
		case "italic":
			b, err := asBool(v)
			if err != nil {
				return nil, flags, fmt.Errorf("italic: %w", err)
			}
			attrs = append(attrs, s.Italic(b))
			continue
		case "wrap":
			b, err := asBool(v)
			if err != nil {
				return nil, flags, fmt.Errorf("wrap: %w", err)
			}
			attrs = append(attrs, s.Wrap(b))
			continue
		case "fontFeatures":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("fontFeatures: %w", err)
			}
			attrs = append(attrs, s.FontFeatures(str))
			continue
		case "fontFamily":
			str, err := asString(v)
			if err != nil || strings.TrimSpace(str) == "" {
				if err == nil {
					err = fmt.Errorf("must not be empty")
				}
				return nil, flags, fmt.Errorf("fontFamily: %w", err)
			}
			attrs = append(attrs, s.Font(str))
			continue
		case "cursor":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("cursor: %w", err)
			}
			shape, ok := parseCursorShape(str)
			if !ok {
				return nil, flags, fmt.Errorf("cursor: unknown value %q", str)
			}
			attrs = append(attrs, s.Cursor(shape))
			continue
		case "fontWeight":
			w, err := asFontWeight(v)
			if err != nil {
				return nil, flags, fmt.Errorf("fontWeight: %w", err)
			}
			attrs = append(attrs, s.FontWeight(w))
			continue
		case "shadow":
			a, err := asShadowAttr(v)
			if err != nil {
				return nil, flags, fmt.Errorf("shadow: %w", err)
			}
			attrs = append(attrs, a)
			continue
		case "position":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("position: %w", err)
			}
			switch str {
			case "relative":
				attrs = append(attrs, s.Position(s.Relative))
			case "absolute":
				attrs = append(attrs, s.Position(s.Absolute))
			case "sticky":
				attrs = append(attrs, s.Position(s.Sticky))
			default:
				return nil, flags, fmt.Errorf("position: unknown value %q", str)
			}
			continue
		case "direction":
			str, err := asString(v)
			if err != nil {
				return nil, flags, fmt.Errorf("direction: %w", err)
			}
			switch str {
			case "horizontal", "row":
				attrs = append(attrs, s.Direction(s.Horizontal))
			case "vertical", "column":
				attrs = append(attrs, s.Direction(s.Vertical))
			default:
				return nil, flags, fmt.Errorf("direction: unknown value %q", str)
			}
			continue
		case "bg":
			c, err := resolveColor(v)
			if err != nil {
				return nil, flags, fmt.Errorf("bg: %w", err)
			}
			attrs = append(attrs, s.Background(c))
			continue
		case "fg", "color", "textColor":
			c, err := resolveColor(v)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, s.TextColor(c))
			continue
		case "borderColor", "borderColorToken":
			c, err := resolveColor(v)
			if err != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, err)
			}
			attrs = append(attrs, s.BorderColor(c))
			continue
		case "placeholderColor":
			c, err := resolveColor(v)
			if err != nil {
				return nil, flags, fmt.Errorf("placeholderColor: %w", err)
			}
			attrs = append(attrs, s.PlaceholderColor(c))
			continue
		case "collapse":
			b, err := asBool(v)
			if err != nil {
				return nil, flags, fmt.Errorf("collapse: %w", err)
			}
			attrs = append(attrs, s.Collapse(b))
			continue
		}
		n, err := asFloat(v) // numeric properties below; length props also
		if key == "w" || key == "h" || key == "minW" || key == "minH" || key == "maxW" || key == "maxH" ||
			key == "top" || key == "right" || key == "bottom" || key == "left" {
			ln, lerr := asLength(v)
			if lerr != nil {
				return nil, flags, fmt.Errorf("%s: %w", key, lerr)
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
			return nil, flags, fmt.Errorf("%s: %w", key, err)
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
		case "m":
			attrs = append(attrs, s.Margin(n))
		case "mx":
			attrs = append(attrs, s.MarginX(n))
		case "my":
			attrs = append(attrs, s.MarginY(n))
		case "mt":
			attrs = append(attrs, s.MarginTop(n))
		case "mr":
			attrs = append(attrs, s.MarginRight(n))
		case "mb":
			attrs = append(attrs, s.MarginBottom(n))
		case "ml":
			attrs = append(attrs, s.MarginLeft(n))
		case "radius":
			attrs = append(attrs, s.Radius(n))
		case "opacity":
			attrs = append(attrs, s.Opacity(n))
		case "fontSize":
			attrs = append(attrs, s.FontSize(n))
		case "lineHeight":
			if n < 0 {
				return nil, flags, fmt.Errorf("lineHeight must not be negative")
			}
			attrs = append(attrs, s.LineHeight(n))
		case "letterSpacing":
			attrs = append(attrs, s.LetterSpacing(n))
		case "maxLines":
			if n < 0 || float64(n) != math.Trunc(float64(n)) {
				return nil, flags, fmt.Errorf("maxLines expects a non-negative integer, got %v", n)
			}
			attrs = append(attrs, s.MaxLines(int(n)))
		case "zIndex":
			if float64(n) != math.Trunc(float64(n)) || n < -32768 || n > 32767 {
				return nil, flags, fmt.Errorf("zIndex expects an integer within -32768..32767, got %v", n)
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
				return nil, flags, fmt.Errorf("blur must not be negative")
			}
			attrs = append(attrs, s.Blur(n))
		default:
			return nil, flags, fmt.Errorf("unknown style property %q", key)
		}
	}
	if flags.selectable && flags.unselectable {
		return nil, flags, fmt.Errorf("selectable and unselectable cannot both be true")
	}
	attrs = append(attrs, states...)
	if animateSpec != nil || hasMatch {
		tr, err := compileTransition(animateSpec, hasMatch, matchVal)
		if err != nil {
			return nil, flags, fmt.Errorf("animate: %w", err)
		}
		attrs = append(attrs, ui.Animate(tr))
	}
	return attrs, flags, nil
}

// compileBorderWidthAttr merges borderWidth and per-side border*Width values
// into one MyGo BorderWidth attribute. Returns nil when none are present.
func compileBorderWidthAttr(spec map[string]any) (*s.Attr, error) {
	keys := []string{"borderWidth", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"}
	hasAny := false
	hasSide := false
	for _, k := range keys {
		if _, ok := spec[k]; ok {
			hasAny = true
			if k != "borderWidth" {
				hasSide = true
			}
		}
	}
	if !hasAny {
		return nil, nil
	}
	if !hasSide {
		n, err := asFloat(spec["borderWidth"])
		if err != nil {
			return nil, fmt.Errorf("borderWidth: %w", err)
		}
		if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n < 0 {
			return nil, fmt.Errorf("borderWidth must be a non-negative finite number, got %v", spec["borderWidth"])
		}
		attr := s.BorderWidth(n)
		return &attr, nil
	}
	base := float32(0)
	if raw, ok := spec["borderWidth"]; ok {
		n, err := asFloat(raw)
		if err != nil {
			return nil, fmt.Errorf("borderWidth: %w", err)
		}
		if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n < 0 {
			return nil, fmt.Errorf("borderWidth must be a non-negative finite number, got %v", raw)
		}
		base = n
	}
	sides := [4]float32{base, base, base, base}
	sideKeys := [4]string{"borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"}
	for i, k := range sideKeys {
		raw, ok := spec[k]
		if !ok {
			continue
		}
		n, err := asFloat(raw)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", k, err)
		}
		if math.IsNaN(float64(n)) || math.IsInf(float64(n), 0) || n < 0 {
			return nil, fmt.Errorf("%s must be a non-negative finite number, got %v", k, raw)
		}
		sides[i] = n
	}
	attr := s.BorderWidth(sides[0], sides[1], sides[2], sides[3])
	return &attr, nil
}

func compileStyleSpec(spec map[string]any) (s.Attr, error) {
	attr, _, err := compileStyleSpecMeta(spec)
	return attr, err
}

func compileStyleSpecMeta(spec map[string]any) (s.Attr, styleFlags, error) {
	attrs, flags, err := compileStyleAttrsWithFlags(spec, styleModeFull)
	if err != nil {
		return s.Attr{}, styleFlags{}, &protocol.RenderError{Prop: "style", Message: err.Error()}
	}
	return s.Of(attrs...), flags, nil
}

func styleCacheKey(spec map[string]any) string {
	b, err := json.Marshal(spec)
	if err != nil {
		return fmt.Sprint(spec)
	}
	return string(b)
}
