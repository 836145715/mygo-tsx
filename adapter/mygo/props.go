package mygo

import (
	"fmt"
	"reflect"
	"strings"

	s "github.com/egoist/mygo/style"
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
}

func appendKeys(base []string, extra ...string) map[string]bool {
	all := append(append([]string(nil), base...), extra...)
	return keySet(all...)
}

var allowedProps = map[string]map[string]bool{
	"Box":           appendKeys(commonProps),
	"Column":        appendKeys(commonProps),
	"Row":           appendKeys(commonProps),
	"ScrollView":    appendKeys(commonProps, "keepScrollbars", "scrollbar"),
	"ButtonBase":    appendKeys(commonProps),
	"ThemeProvider": appendKeys(commonProps, "theme", "accent", "spacing", "palette"),
	"Text":          appendKeys(commonProps, "text"),
	"Button":        appendKeys(commonProps, "text"),
	"Badge":         appendKeys(commonProps, "text"),
	"Spinner":       appendKeys(commonProps),
	"Divider":       appendKeys(commonProps),
	"ErrorCard":     appendKeys(commonProps, "text"),
	"Grid":          appendKeys(commonProps, "columns", "rows"),
	"Split":         appendKeys(commonProps, "size", "orientation", "vertical", "percent"),
	"Tabs":          appendKeys(commonProps, "labels", "selected"),
	"TabsBase":      appendKeys(commonProps, "selected"),
	"Sidebar":       appendKeys(commonProps, "items", "sections", "selected"),
	"List":          appendKeys(commonProps, "items", "selected", "rowHeight"),
	"Table":         appendKeys(commonProps, "items", "columns", "selected"),
	"Tree":          appendKeys(commonProps, "items", "expanded", "selected"),
	"Select":        appendKeys(commonProps, "options", "value"),
	"ComboboxBase":  appendKeys(commonProps, "options", "value", "placeholder"),
	"Toggle":        appendKeys(commonProps, "checked", "value"),
	"Checkbox":      appendKeys(commonProps, "checked", "value"),
	"Switch":        appendKeys(commonProps, "checked", "value"),
	"CheckboxBase":  appendKeys(commonProps, "checked", "value"),
	"SwitchBase":    appendKeys(commonProps, "checked", "value"),
	"ToggleBase":    appendKeys(commonProps, "checked", "value"),
	"RadioGroup":    appendKeys(commonProps, "value"),
	"RadioBase":     appendKeys(commonProps, "value"),
	"Slider":        appendKeys(commonProps, "value", "min", "max", "step"),
	"Icon":          appendKeys(commonProps, "svg"),
	"Image":         appendKeys(commonProps, "src", "fit"),
	"Svg":           appendKeys(commonProps, "svg", "content", "src", "fit"),
	"Canvas":        appendKeys(commonProps, "commands", "width", "height"),
	"ShaderBox":     appendKeys(commonProps, "preset", "shader", "uniforms", "fps", "radius"),
	"Progress":      appendKeys(commonProps, "value"),
	"Popover":       appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle"),
	"PopoverBase":   appendKeys(commonProps, "open", "anchor", "placement", "align", "offset", "anchorStyle"),
	"Dialog":        appendKeys(commonProps, "open"),
	"DialogBase":    appendKeys(commonProps, "open", "backdropStyle"),
	"Menu":          appendKeys(commonProps, "open", "items", "anchor"),
	"Toast":         appendKeys(commonProps, "message", "title", "description", "type", "timeout", "id"),
	"Shortcut":      appendKeys(commonProps, "key", "keyName", "hotkey", "mods"),
	"Input":         appendKeys(commonProps, "value", "placeholder", "password", "multiline", "search", "maxLength", "readOnly", "rows"),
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

// resetProp restores one prop to its component default (dynamic getter
// returned undefined). Signals are updated so already-built controls follow;
// rec.props drops the entry so builders that read it see the missing prop.
func (a *Adapter) resetProp(rec *NodeRecord, key string) error {
	delete(rec.props, key)
	switch key {
	case "style":
		rec.styleID().Set(0)
	case "anchorStyle":
		rec.anchorStyleID().Set(0)
	case "backdropStyle":
		rec.backdropStyleID().Set(0)
	case "text":
		rec.text().Set("")
	case "label":
		rec.label().Set("")
	case "placeholder":
		rec.placeholder().Set("")
	case "anchor":
		rec.anchor().Set("")
	case "disabled":
		rec.disabled().Set(false)
	case "hidden":
		rec.hidden().Set(false)
	case "checked":
		rec.checked().Set(false)
	case "open":
		rec.open().Set(false)
	case "mixed":
		rec.mixed().Set(false)
	case "accessSelected":
		rec.accessSel().Set(false)
	case "accessExpanded":
		rec.accessExp().Set(false)
	case "accessHidden":
		rec.accessHide().Set(false)
	case "password", "multiline", "search", "readOnly", "keepScrollbars":
		a.propSignal(rec, key).Set(nil)
	case "maxLength", "min", "max", "step":
		a.propSignal(rec, key).Set(nil)
	case "value":
		switch rec.Type {
		case "Input", "ComboboxBase":
			rec.lastSelected = ""
			rec.value().Set("")
		case "Select":
			rec.lastSelected = ""
			rec.selected().Set("")
		case "RadioGroup":
			rec.lastSelected = ""
			rec.value().Set("")
		case "Toggle", "Checkbox", "Switch", "CheckboxBase", "SwitchBase", "ToggleBase":
			rec.lastChecked = false
			rec.checked().Set(false)
		case "Slider", "Progress":
			rec.lastNum = 0
			rec.num().Set(0)
		}
	case "selected":
		if rec.Type == "Tabs" || rec.Type == "TabsBase" {
			rec.lastIndex = 0
			rec.index().Set(0)
		} else {
			rec.lastSelected = ""
			rec.selected().Set("")
		}
	case "size":
		rec.lastSize = 240
		rec.size().Set(240)
	case "options":
		rec.options().Set(nil)
	case "labels":
		rec.labels().Set(nil)
	case "items":
		switch rec.Type {
		case "List":
			rec.listItems().Set(nil)
		case "Table":
			rec.tableItems().Set(nil)
		case "Tree":
			rec.treeItems().Set(nil)
		case "Sidebar":
			rec.sidebarItems().Set(nil)
		case "Menu":
			rec.menuItems().Set(nil)
		}
	case "sections":
		rec.sidebarItems().Set(nil)
	case "expanded":
		rec.expandedSet().Replace()
	case "columns":
		if rec.Type == "Grid" {
			rec.gridCols().Set(s.TrackList{})
		} else if rec.Type == "Table" {
			rec.tableCols().Set(nil)
		}
	case "rows":
		if rec.Type == "Input" {
			a.propSignal(rec, key).Set(nil)
		} else if rec.Type == "Grid" {
			rec.gridRows().Set(s.TrackList{})
		}
	case "svg", "content":
		rec.svg().Set(nil)
	case "src":
		if rec.Type == "Svg" {
			rec.svg().Set(nil)
		} else {
			rec.img().Set(nil)
		}
	}
	return nil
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

	switch key {
	case "style":
		id, err := toHandle(value)
		if err != nil {
			if e := fail(err.Error()); e != nil {
				return e
			}
			return nil
		}
		if id != 0 {
			if _, err := a.compileStyleID(id); err != nil {
				if e := fail(err.Error()); e != nil {
					return e
				}
				id = 0
			}
		}
		rec.styleID().Set(id)
		return nil
	case "anchorStyle":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" {
			return fail("anchorStyle is only supported on Popover/PopoverBase")
		}
		if err := a.applyAuxStyle(value, rec.anchorStyleID()); err != nil {
			return fail(err.Error())
		}
		return nil
	case "backdropStyle":
		if rec.Type != "DialogBase" {
			return fail("backdropStyle is only supported on DialogBase")
		}
		if err := a.applyAuxStyle(value, rec.backdropStyleID()); err != nil {
			return fail(err.Error())
		}
		return nil
	case "text":
		if rec.Type == "Input" {
			return a.applyPropRev(rec, "value", value, rev)
		}
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.text().Set(str)
		return nil
	case "label":
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.label().Set(str)
		return nil
	case "placeholder":
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.placeholder().Set(str)
		return nil
	case "disabled":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.disabled().Set(b)
		a.maybeRebuildForBinding(rec, "disabled")
		return nil
	case "hidden":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.hidden().Set(b)
		a.maybeRebuildForBinding(rec, "hidden")
		return nil
	case "role":
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected role string, got %T", value))
		}
		if _, ok := parseAccessRole(str); !ok {
			return fail(fmt.Sprintf("unknown role %q", str))
		}
		return nil
	case "mixed":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.mixed().Set(b)
		return nil
	case "accessSelected":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessSel().Set(b)
		return nil
	case "accessExpanded":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessExp().Set(b)
		return nil
	case "accessHidden":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.accessHide().Set(b)
		return nil
	case "focusable", "group":
		if _, ok := value.(bool); !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		return nil
	case "focusGroup":
		str, ok := value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			return fail("focusGroup expects horizontal or vertical")
		}
		return nil
	case "value":
		switch rec.Type {
		case "Input", "ComboboxBase":
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.value().Set(str)
			return nil
		case "Progress":
			f, ok := propFloatAny(value)
			if !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
			rec.lastNum = f
			rec.num().Set(f)
			return nil
		case "Select":
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.selected().Set(str)
			return nil
		case "Toggle", "Checkbox", "Switch":
			b, ok := value.(bool)
			if !ok {
				return fail(fmt.Sprintf("expected boolean, got %T", value))
			}
			rec.lastChecked = b
			rec.checked().Set(b)
			return nil
		case "RadioGroup":
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.value().Set(str)
			return nil
		case "RadioBase":
			if _, ok := value.(string); !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			return nil
		case "Slider":
			f, ok := propFloatAny(value)
			if !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
			rec.lastNum = f
			rec.num().Set(f)
			return nil
		default:
			return fail("value prop is not supported on this component")
		}
	case "min", "max", "step":
		if rec.Type != "Slider" {
			return fail(key + " prop is only supported on Slider")
		}
		f, ok := propFloatAny(value)
		if !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		sig := a.propSignal(rec, key)
		sig.Set(f)
		return nil
	case "password", "multiline", "search", "readOnly":
		if rec.Type != "Input" {
			return fail(key + " prop is only supported on Input")
		}
		if _, ok := value.(bool); !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		a.propSignal(rec, key).Set(value)
		return nil
	case "maxLength":
		if rec.Type != "Input" {
			return fail(key + " prop is only supported on Input")
		}
		f, ok := propFloatAny(value)
		if !ok || f < 0 || f != float64(int(f)) {
			return fail(fmt.Sprintf("expected non-negative integer, got %v", value))
		}
		a.propSignal(rec, key).Set(value)
		return nil
	case "checked":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.lastChecked = b
		rec.checked().Set(b)
		return nil
	case "open":
		b, ok := value.(bool)
		if !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		rec.lastOpen = b
		rec.open().Set(b)
		return nil
	case "selected":
		switch rec.Type {
		case "Tabs", "TabsBase":
			f, ok := propFloatAny(value)
			if !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
			i := int(f)
			rec.lastIndex = i
			rec.index().Set(i)
			return nil
		default:
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
			rec.lastSelected = str
			rec.selected().Set(str)
			return nil
		}
	case "size":
		f, ok := propFloatAny(value)
		if !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		rec.lastSize = float32(f)
		rec.size().Set(float32(f))
		return nil
	case "options":
		if err := parseStringSlice(value); err != nil {
			return fail(err.Error())
		}
		rec.options().Set(toStringSlice(value))
		return nil
	case "labels":
		if err := parseStringSlice(value); err != nil {
			return fail(err.Error())
		}
		rec.labels().Set(toStringSlice(value))
		return nil
	case "items":
		switch rec.Type {
		case "List":
			items, err := parseListItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.listItems().Set(items)
			return nil
		case "Table":
			items, err := parseTableItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.tableItems().Set(items)
			return nil
		case "Tree":
			items, err := parseTreeItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.treeItems().Set(items)
			return nil
		case "Sidebar":
			secs, err := parseSidebar(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.sidebarItems().Set(secs)
			return nil
		case "Menu":
			items, err := parseMenuItems(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.menuItems().Set(items)
			return nil
		default:
			return fail("items prop is not supported on this component")
		}
	case "sections":
		if rec.Type != "Sidebar" {
			return fail("sections prop is only supported on Sidebar")
		}
		secs, err := parseSidebar(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.sidebarItems().Set(secs)
		return nil
	case "expanded":
		if rec.Type != "Tree" {
			return fail("expanded prop is only supported on Tree")
		}
		arr := toStringSlice(value)
		rec.expandedSet().Replace(arr...)
		return nil
	case "columns":
		if rec.Type == "Grid" {
			tracks, err := parseTrackList(value)
			if err != nil {
				return fail(err.Error())
			}
			rec.gridCols().Set(tracks)
			return nil
		}
		if rec.Type == "Table" {
			cols, err := parseTableColumns(value)
			if err != nil {
				return fail(err.Error())
			}
			uiCols := make([]ui.TableColumn, 0, len(cols))
			for _, col := range cols {
				uiCols = append(uiCols, ui.TableColumn{
					Title:     col.Title,
					Width:     col.Width,
					MinWidth:  col.MinWidth,
					MaxWidth:  col.MaxWidth,
					Align:     styleAlign(col.Align),
					Sortable:  col.Sortable,
					Fixed:     col.Fixed,
					Frozen:    col.Frozen,
					RowHeader: col.RowHeader,
				})
			}
			rec.tableCols().Set(uiCols)
			return nil
		}
		return fail("columns prop is only supported on Grid/Table")
	case "rows":
		if rec.Type == "Input" {
			f, ok := propFloatAny(value)
			if !ok || f < 1 || f != float64(int(f)) {
				return fail(fmt.Sprintf("expected positive integer, got %v", value))
			}
			a.propSignal(rec, key).Set(value)
			return nil
		}
		if rec.Type != "Grid" {
			return fail("rows prop is only supported on Grid/Input")
		}
		tracks, err := parseTrackList(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.gridRows().Set(tracks)
		return nil
	case "svg", "content":
		if rec.Type != "Icon" && rec.Type != "Svg" {
			return fail(key + " prop is only supported on Icon/Svg")
		}
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected SVG string, got %T", value))
		}
		if strings.TrimSpace(str) == "" {
			rec.svg().Set(nil)
			return nil
		}
		parsed, err := ui.ParseSVG([]byte(str))
		if err != nil {
			return fail("invalid svg: " + err.Error())
		}
		rec.svg().Set(parsed)
		return nil
	case "src":
		if rec.Type == "Svg" {
			str, ok := value.(string)
			if !ok {
				return fail(fmt.Sprintf("expected SVG string, got %T", value))
			}
			if strings.TrimSpace(str) == "" {
				rec.svg().Set(nil)
				return nil
			}
			parsed, err := ui.ParseSVG([]byte(str))
			if err != nil {
				return fail("invalid svg: " + err.Error())
			}
			rec.svg().Set(parsed)
			return nil
		}
		if rec.Type != "Image" {
			return fail("src prop is only supported on Image/Svg")
		}
		src, err := decodeImageProp(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.img().Set(src)
		return nil
	case "fit":
		if rec.Type != "Image" && rec.Type != "Svg" {
			return fail("fit prop is only supported on Image/Svg")
		}
		if _, ok := value.(string); !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		return nil
	case "commands":
		if rec.Type != "Canvas" {
			return fail("commands prop is only supported on Canvas")
		}
		ops, err := parseCanvasCommands(value)
		if err != nil {
			return fail(err.Error())
		}
		rec.canvasCmds().Set(ops)
		rec.canvasVersion().Set(rec.canvasVersion().Peek() + 1)
		if rec.canvasElem.Valid() && !rec.disposed {
			rec.canvasElem.Repaint()
		}
		return nil
	case "width", "height":
		if rec.Type != "Canvas" {
			return fail(key + " prop is only supported on Canvas (use style w/h for layout size)")
		}
		f, ok := propFloatAny(value)
		if !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		n := int(f)
		if f != float64(n) || n <= 0 || n > maxCanvasDimension {
			return fail(fmt.Sprintf("canvas %s must be an integer in 1..%d", key, maxCanvasDimension))
		}
		other := rec.canvasHeight().Peek()
		if key == "width" {
			other = rec.canvasHeight().Peek()
		} else {
			other = rec.canvasWidth().Peek()
		}
		if int64(n)*int64(other) > maxCanvasPixels {
			return fail(fmt.Sprintf("canvas pixel area exceeds %d pixels", maxCanvasPixels))
		}
		if key == "width" {
			rec.canvasWidth().Set(n)
		} else {
			rec.canvasHeight().Set(n)
		}
		rec.canvasVersion().Set(rec.canvasVersion().Peek() + 1)
		if rec.canvasElem.Valid() && !rec.disposed {
			rec.canvasElem.Repaint()
		}
		return nil
	case "preset", "shader", "uniforms", "fps", "radius":
		if rec.Type != "ShaderBox" {
			return fail(key + " prop is only supported on ShaderBox")
		}
		return a.applyShaderProp(rec, key, value, fail)
	case "theme", "accent", "spacing", "palette":
		if rec.Type != "ThemeProvider" {
			return fail(key + " prop is only supported on ThemeProvider")
		}
		return a.recomputeTheme(rec, fail)
	case "anchor":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" {
			return fail(key + " prop is only supported on Popover/Menu")
		}
		str, ok := value.(string)
		if !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		rec.anchor().Set(str)
		return nil
	case "placement", "align", "offset":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Menu" {
			return fail(key + " prop is only supported on Popover/Menu")
		}
		if key == "align" || key == "placement" {
			if _, ok := value.(string); !ok {
				return fail(fmt.Sprintf("expected string, got %T", value))
			}
		}
		if key == "offset" {
			if _, ok := propFloatAny(value); !ok {
				return fail(fmt.Sprintf("expected number, got %T", value))
			}
		}
		return nil
	case "orientation":
		str, ok := value.(string)
		if !ok || (str != "horizontal" && str != "vertical") {
			return fail("orientation expects horizontal or vertical")
		}
		return nil
	case "vertical", "percent":
		if rec.Type != "Split" {
			return fail(key + " prop is only supported on Split")
		}
		if key == "percent" {
			if _, ok := value.(bool); !ok {
				return fail(fmt.Sprintf("expected boolean, got %T", value))
			}
		}
		return nil
	case "keepScrollbars":
		if rec.Type != "ScrollView" {
			return fail("keepScrollbars is only supported on ScrollView")
		}
		if _, ok := value.(bool); !ok {
			return fail(fmt.Sprintf("expected boolean, got %T", value))
		}
		return nil
	case "scrollbar":
		if rec.Type != "ScrollView" {
			return fail("scrollbar is only supported on ScrollView")
		}
		if _, ok := parseScrollbarStyle(value); !ok {
			return fail("scrollbar expects an object")
		}
		return nil
	case "rowHeight":
		if rec.Type != "List" {
			return fail("rowHeight is only supported on List")
		}
		if _, ok := propFloatAny(value); !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		return nil
	case "key", "keyName", "hotkey", "mods":
		if rec.Type != "Shortcut" {
			return fail(key + " prop is only supported on Shortcut")
		}
		if key == "mods" {
			if _, ok := value.([]any); !ok {
				if _, ok := value.(string); !ok {
					return fail(fmt.Sprintf("expected string array, got %T", value))
				}
			}
		} else if _, ok := value.(string); !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		return nil
	case "message", "title", "description", "type", "id":
		if rec.Type != "Toast" {
			return fail(key + " prop is only supported on Toast")
		}
		if _, ok := value.(string); !ok {
			return fail(fmt.Sprintf("expected string, got %T", value))
		}
		return nil
	case "timeout":
		if rec.Type != "Toast" {
			return fail("timeout prop is only supported on Toast")
		}
		if _, ok := propFloatAny(value); !ok {
			return fail(fmt.Sprintf("expected number, got %T", value))
		}
		return nil
	}
	if a.opts.DevMode {
		return a.renderErr(rec, key, "unknown prop")
	}
	return nil
}
