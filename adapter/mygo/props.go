package mygo

import (
	"fmt"
	"reflect"
	"strings"

	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

type propRule struct {
	keys map[string]bool
}

func keySet(keys ...string) map[string]bool {
	m := make(map[string]bool, len(keys))
	for _, k := range keys {
		m[k] = true
	}
	return m
}

var commonProps = []string{
	"style", "label", "disabled", "hidden",
	"role", "checked", "mixed", "orientation", "focusGroup", "focusable", "group",
	"accessSelected", "accessExpanded", "accessHidden",
	"labelledBy", "describedBy", "description", "error", "invalid",
	"range", "valueText", "step",
}

func appendKeys(base []string, extra ...string) map[string]bool {
	all := append(append([]string(nil), base...), extra...)
	return keySet(all...)
}

var allowedProps = map[string]map[string]bool{
	"Box":            appendKeys(commonProps),
	"Column":         appendKeys(commonProps),
	"Row":            appendKeys(commonProps),
	"TitleBar":       appendKeys(commonProps),
	"ScrollView":     appendKeys(commonProps, "keepScrollbars", "scrollbar", "fadeEdges", "followEnd"),
	"ButtonBase":     appendKeys(commonProps),
	"ThemeProvider":  appendKeys(commonProps, "theme", "accent", "spacing", "palette", "tokens", "extendPalette", "motion", "reduceMotion", "windowTheme"),
	"Text":           appendKeys(commonProps, "text"),
	"RichText":       appendKeys(commonProps, "runs"),
	"Button":         appendKeys(commonProps, "text"),
	"Badge":          appendKeys(commonProps, "text"),
	"Spinner":        appendKeys(commonProps),
	"Divider":        appendKeys(commonProps),
	"ErrorCard":      appendKeys(commonProps, "text"),
	"Grid":           appendKeys(commonProps, "columns", "rows"),
	"Split":          appendKeys(commonProps, "size", "orientation", "vertical", "percent"),
	"Tabs":           appendKeys(commonProps, "labels", "selected"),
	"TabsBase":       appendKeys(commonProps, "selected"),
	"Sidebar":        appendKeys(commonProps, "items", "sections", "selected"),
	"List":           appendKeys(commonProps, "items", "selected", "rowHeight"),
	"Table":          appendKeys(commonProps, "items", "columns", "selected"),
	"Tree":           appendKeys(commonProps, "items", "expanded", "selected"),
	"Select":         appendKeys(commonProps, "options", "value"),
	"ComboboxBase":   appendKeys(commonProps, "options", "value", "placeholder"),
	"Toggle":         appendKeys(commonProps, "checked", "value"),
	"Checkbox":       appendKeys(commonProps, "checked", "value"),
	"Switch":         appendKeys(commonProps, "checked", "value"),
	"CheckboxBase":   appendKeys(commonProps, "checked", "value"),
	"SwitchBase":     appendKeys(commonProps, "checked", "value"),
	"ToggleBase":     appendKeys(commonProps, "checked", "value"),
	"RadioGroup":     appendKeys(commonProps, "value"),
	"RadioBase":      appendKeys(commonProps, "value"),
	"Slider":         appendKeys(commonProps, "value", "min", "max", "step"),
	"Icon":           appendKeys(commonProps, "svg"),
	"Image":          appendKeys(commonProps, "src", "fit"),
	"Svg":            appendKeys(commonProps, "svg", "content", "src", "fit"),
	"Canvas":         appendKeys(commonProps, "commands", "width", "height"),
	"ShaderBox":      appendKeys(commonProps, "preset", "shader", "uniforms", "fps", "radius"),
	"Draw":           appendKeys(commonProps, "layers", "bounds", "inset", "clip", "motion", "over"),
	"Progress":       appendKeys(commonProps, "value"),
	"Popover":        appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle", "edgeMargin", "matchWidth", "swallowOutside", "arrow", "triggerMode", "hoverDelay", "leaveDelay", "safeHoverArea", "closeOnScroll", "closeOnResize", "modal", "focusTrap", "autoFocus", "backdrop", "backdropStyle", "motion"),
	"PopoverBase":    appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle", "edgeMargin", "matchWidth", "swallowOutside", "arrow", "triggerMode", "hoverDelay", "leaveDelay", "safeHoverArea", "closeOnScroll", "closeOnResize", "modal", "focusTrap", "autoFocus", "backdrop", "backdropStyle", "motion"),
	"Overlay":        appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle", "edgeMargin", "matchWidth", "swallowOutside", "arrow", "triggerMode", "hoverDelay", "leaveDelay", "safeHoverArea", "closeOnScroll", "closeOnResize", "modal", "focusTrap", "autoFocus", "backdrop", "backdropStyle", "motion"),
	"OverlayTrigger": appendKeys(commonProps),
	"Dialog":         appendKeys(commonProps, "open"),
	"DialogBase":     appendKeys(commonProps, "open", "backdropStyle", "motion", "backdrop", "autoFocus"),
	"Menu":           appendKeys(commonProps, "open", "items", "anchor"),
	"Toast":          appendKeys(commonProps, "message", "title", "description", "type", "timeout", "id"),
	"Shortcut":       appendKeys(commonProps, "key", "keyName", "hotkey", "mods"),
	"Input":          appendKeys(commonProps, "value", "placeholder", "password", "multiline", "search", "maxLength", "readOnly", "rows"),
}

func (a *Adapter) propAllowed(rec *NodeRecord, key string) bool {
	if a.opts.Widgets[rec.Type] != nil || rec.Type == "ErrorCard" {
		return true
	}
	allowed, ok := allowedProps[rec.Type]
	if !ok {
		return false
	}
	return allowed[key]
}

func (a *Adapter) nodePath(rec *NodeRecord) string {
	if rec == nil {
		return ""
	}
	parts := make([]string, 0, 4)
	seen := make(map[uint32]bool)
	cur := rec
	for cur != nil && !seen[cur.ID] {
		seen[cur.ID] = true
		t := cur.Type
		if t == "" {
			t = "?"
		}
		parts = append(parts, t)
		if cur.parent == 0 {
			break
		}
		cur = a.nodes[cur.parent]
	}
	for i, j := 0, len(parts)-1; i < j; i, j = i+1, j-1 {
		parts[i], parts[j] = parts[j], parts[i]
	}
	return strings.Join(parts, " > ")
}

func (a *Adapter) renderErr(rec *NodeRecord, prop, msg string) *protocol.RenderError {
	return &protocol.RenderError{
		NodeType: rec.Type,
		NodeID:   rec.ID,
		Prop:     prop,
		Path:     a.nodePath(rec),
		Message:  msg,
	}
}

func toHandle(v any) (uint32, error) {
	switch x := v.(type) {
	case float64:
		if x < 0 || x > 0xffffffff || x != float64(uint32(x)) {
			return 0, fmt.Errorf("invalid style ID %v", x)
		}
		return uint32(x), nil
	case float32:
		if x != float32(uint32(x)) {
			return 0, fmt.Errorf("invalid style ID %v", x)
		}
		return uint32(x), nil
	case int:
		if x < 0 {
			return 0, fmt.Errorf("invalid style ID %d", x)
		}
		return uint32(x), nil
	case int64:
		if x < 0 || x > 0xffffffff {
			return 0, fmt.Errorf("invalid style ID %d", x)
		}
		return uint32(x), nil
	case uint32:
		return x, nil
	default:
		return 0, fmt.Errorf("invalid style ID type %T", v)
	}
}

func (a *Adapter) propSignal(rec *NodeRecord, key string) *ui.Signal[any] {
	if sig, ok := rec.propSignals[key]; ok {
		return sig
	}
	if rec.propSignals == nil {
		rec.propSignals = make(map[string]*ui.Signal[any])
	}
	sig := ui.NewSignalFunc[any](rec.props[key], func(x, y any) bool { return reflect.DeepEqual(x, y) })
	rec.propSignals[key] = sig
	return sig
}

func (a *Adapter) setPropValue(rec *NodeRecord, key string, value any) {
	rec.props[key] = value
	sig := a.propSignal(rec, key)
	sig.Set(value)
	for _, fn := range rec.propWatchers[key] {
		func() {
			defer func() { _ = recover() }()
			fn(value)
		}()
	}
}

// controlledProps are the props whose native user edit can be answered by a
// controlled JS writeback carrying a native-seq revision.
var controlledProps = map[string]bool{
	"value": true, "checked": true, "selected": true, "index": true,
	"open": true, "size": true,
}

// applyProp writes one property into the node record's signals/maps. Unknown
// props and illegal values fail fast in DevMode and degrade in Release mode.
func (a *Adapter) applyProp(rec *NodeRecord, key string, value any) error {
	return a.applyPropRev(rec, key, value, 0)
}

// applyPropRev applies a property update with an optional native revision.
// A controlled writeback whose revision is older than the newest native edit
// on this node is dropped: inside/would otherwise roll the native control
// back to stale text. Revision 0 means an initial or external JS write.
func (a *Adapter) applyPropRev(rec *NodeRecord, key string, value any, rev uint64) error {
	if rev != 0 && controlledProps[key] && rev < rec.nativeSeq {
		return nil
	}
	if !a.propAllowed(rec, key) {
		if a.opts.DevMode {
			return a.renderErr(rec, key, "unknown prop")
		}
		return nil
	}
	if value == nil {
		// A dynamic getter that returns undefined restores the component
		// default; the core sends null as the reset marker.
		return a.resetProp(rec, key)
	}
	if a.opts.Widgets[rec.Type] != nil {
		a.setPropValue(rec, key, value)
		if key == "text" || key == "label" || key == "value" {
			if s, ok := value.(string); ok {
				switch key {
				case "text":
					rec.text().Set(s)
				case "label":
					rec.label().Set(s)
				case "value":
					rec.value().Set(s)
				}
			}
		}
		if key == "disabled" || key == "hidden" {
			if b, ok := value.(bool); ok {
				if key == "disabled" {
					rec.disabled().Set(b)
					a.maybeRebuildForBinding(rec, "disabled")
				} else {
					rec.hidden().Set(b)
					a.maybeRebuildForBinding(rec, "hidden")
				}
			}
		}
		return nil
	}
	// Store initial/static props for builders (Split orientation, Table
	// columns, etc.) as well; dynamic values are also written to signals.
	rec.props[key] = value

	fail := func(msg string) error {
		if a.opts.DevMode {
			return a.renderErr(rec, key, msg)
		}
		return nil
	}

	if handled, err := a.applyStyleProp(rec, key, value, fail); handled {
		return err
	}
	if handled, err := a.applyAriaProp(rec, key, value, fail); handled {
		return err
	}
	if handled, err := a.applyPrimitiveProp(rec, key, value, rev, fail); handled {
		return err
	}
	if handled, err := a.applyCollectionProp(rec, key, value, fail); handled {
		return err
	}
	if handled, err := a.applyRichTextProp(rec, key, value, fail); handled {
		return err
	}
	if handled, err := a.applyMediaProp(rec, key, value, fail); handled {
		return err
	}
	if handled, err := a.applyScrollProp(rec, key, value, fail); handled {
		return err
	}
	if handled, err := a.applyDrawProp(rec, key, value, fail); handled {
		return err
	}
	switch key {
	case "preset", "shader", "uniforms", "fps", "radius":
		if rec.Type != "ShaderBox" {
			return fail(key + " prop is only supported on ShaderBox")
		}
		return a.applyShaderProp(rec, key, value, fail)
	case "theme", "accent", "spacing", "palette", "tokens", "extendPalette":
		if rec.Type != "ThemeProvider" {
			return fail(key + " prop is only supported on ThemeProvider")
		}
		return a.recomputeTheme(rec, fail)
	case "windowTheme":
		if rec.Type != "ThemeProvider" {
			return fail(key + " prop is only supported on ThemeProvider")
		}
		if _, ok := value.(bool); !ok {
			return fail("windowTheme expects a boolean")
		}
		return nil
	case "motion", "reduceMotion":
		if rec.Type == "ThemeProvider" {
			return a.applyThemeMotion(rec, fail)
		}
		if key == "reduceMotion" {
			return fail(key + " prop is only supported on ThemeProvider")
		}
		// Overlay/Dialog motion is handled by applyOverlayProp below.
	}
	if handled, err := a.applyOverlayProp(rec, key, value, fail); handled {
		return err
	}
	if a.opts.DevMode {
		return a.renderErr(rec, key, "unknown prop")
	}
	return nil
}
