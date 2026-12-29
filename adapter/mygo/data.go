package mygo

import (
	"encoding/json"
	"fmt"
	"slices"
	"strconv"

	s "github.com/egoist/mygo/style"
)

// Data structures backing the virtualized / data-driven MyGo widgets. They
// are parsed from JSON props sent by @mygo-tsx/core and stored in MyGo
// signals so the native widgets can keep rows keyed and virtualized.

type listItem struct {
	Key    string
	Text   string
	Detail string
}

type tableItem struct {
	Key   string
	Cells []string
}

type tableColumn struct {
	Title     string
	Width     float32
	MinWidth  float32
	MaxWidth  float32
	Align     string
	Sortable  bool
	Fixed     bool
	Frozen    bool
	RowHeader bool
}

type treeItem struct {
	Key  string
	Text string
	Kids []treeItem
}

type sidebarItemData struct {
	ID    string
	Label string
	Icon  string
	Badge string
}

type sidebarSectionData struct {
	Title string
	Open  bool
	Items []sidebarItemData
}

type menuItemData struct {
	Label     string
	Value     string
	Separator bool
	Disabled  bool
	Checked   bool
	Danger    bool
}

func equalListItems(a, b []listItem) bool { return slices.Equal(a, b) }

func equalTableItems(a, b []tableItem) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i].Key != b[i].Key || !slices.Equal(a[i].Cells, b[i].Cells) {
			return false
		}
	}
	return true
}

func equalTreeItems(a, b []treeItem) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i].Key != b[i].Key || a[i].Text != b[i].Text {
			return false
		}
		if (a[i].Kids == nil) != (b[i].Kids == nil) {
			return false
		}
		if !equalTreeItems(a[i].Kids, b[i].Kids) {
			return false
		}
	}
	return true
}

func equalSidebarSections(a, b []sidebarSectionData) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i].Title != b[i].Title || a[i].Open != b[i].Open || !slices.Equal(a[i].Items, b[i].Items) {
			return false
		}
	}
	return true
}
func equalMenuItems(a, b []menuItemData) bool { return slices.Equal(a, b) }
func equalStrings(a, b []string) bool         { return slices.Equal(a, b) }

func propStringAny(v any) string {
	switch x := v.(type) {
	case nil:
		return ""
	case string:
		return x
	case json.Number:
		return x.String()
	case bool:
		if x {
			return "true"
		}
		return "false"
	case float64:
		if x == float64(int64(x)) {
			return strconv.FormatInt(int64(x), 10)
		}
		return strconv.FormatFloat(x, 'f', -1, 64)
	case float32:
		return strconv.FormatFloat(float64(x), 'f', -1, 32)
	case int:
		return strconv.Itoa(x)
	case int64:
		return strconv.FormatInt(x, 10)
	case uint32:
		return strconv.FormatUint(uint64(x), 10)
	default:
		return fmt.Sprint(v)
	}
}

func propBoolAny(v any) bool {
	switch x := v.(type) {
	case bool:
		return x
	case string:
		return x == "true" || x == "1"
	case float64:
		return x != 0
	case int:
		return x != 0
	default:
		return false
	}
}

func propFloatAny(v any) (float64, bool) {
	switch x := v.(type) {
	case float64:
		return x, true
	case float32:
		return float64(x), true
	case int:
		return float64(x), true
	case int64:
		return float64(x), true
	case uint32:
		return float64(x), true
	case json.Number:
		f, err := x.Float64()
		return f, err == nil
	case string:
		f, err := strconv.ParseFloat(x, 64)
		return f, err == nil
	default:
		return 0, false
	}
}

func anySlice(v any) []any {
	switch x := v.(type) {
	case []any:
		return x
	case []string:
		out := make([]any, len(x))
		for i, s := range x {
			out[i] = s
		}
		return out
	default:
		return nil
	}
}

func parseStringSlice(v any) error {
	if v == nil {
		return nil
	}
	arr := anySlice(v)
	if arr == nil {
		return fmt.Errorf("expected array of strings")
	}
	for _, item := range arr {
		if _, ok := item.(string); !ok {
			return fmt.Errorf("expected array of strings")
		}
	}
	return nil
}

func toStringSlice(v any) []string {
	arr := anySlice(v)
	out := make([]string, 0, len(arr))
	for _, item := range arr {
		out = append(out, propStringAny(item))
	}
	return out
}

func objectMap(v any) (map[string]any, bool) {
	m, ok := v.(map[string]any)
	return m, ok
}

func parseListItems(v any) ([]listItem, error) {
	if v == nil {
		return nil, nil
	}
	arr, ok := v.([]any)
	if !ok {
		return nil, fmt.Errorf("items expects an array")
	}
	out := make([]listItem, 0, len(arr))
	for i, raw := range arr {
		m, ok := objectMap(raw)
		if !ok {
			// Shorthand: a string item becomes both key and text.
			str, sok := raw.(string)
			if !sok {
				return nil, fmt.Errorf("items[%d] expects an object or string", i)
			}
			out = append(out, listItem{Key: fmt.Sprintf("%d", i), Text: str})
			continue
		}
		key := ""
		for _, k := range []string{"key", "id", "value"} {
			if x, exists := m[k]; exists {
				key = propStringAny(x)
				break
			}
		}
		if key == "" {
			key = fmt.Sprintf("%d", i)
		}
		text := ""
		for _, k := range []string{"text", "label", "title", "name"} {
			if x, exists := m[k]; exists {
				text = propStringAny(x)
				break
			}
		}
		detail := ""
		for _, k := range []string{"detail", "description", "subtitle"} {
			if x, exists := m[k]; exists {
				detail = propStringAny(x)
				break
			}
		}
		out = append(out, listItem{Key: key, Text: text, Detail: detail})
	}
	return out, nil
}

func parseTableItems(v any) ([]tableItem, error) {
	if v == nil {
		return nil, nil
	}
	arr, ok := v.([]any)
	if !ok {
		return nil, fmt.Errorf("items expects an array")
	}
	out := make([]tableItem, 0, len(arr))
	for i, raw := range arr {
		m, ok := objectMap(raw)
		if !ok {
			return nil, fmt.Errorf("items[%d] expects an object", i)
		}
		key := ""
		for _, k := range []string{"key", "id"} {
			if x, exists := m[k]; exists {
				key = propStringAny(x)
				break
			}
		}
		if key == "" {
			key = fmt.Sprintf("%d", i)
		}
		var cells []string
		if rawCells, exists := m["cells"]; exists {
			cells = toStringSlice(rawCells)
		} else if rawRow, exists := m["row"]; exists {
			cells = toStringSlice(rawRow)
		}
		out = append(out, tableItem{Key: key, Cells: cells})
	}
	return out, nil
}

func parseTableColumns(v any) ([]tableColumn, error) {
	if v == nil {
		return nil, nil
	}
	arr, ok := v.([]any)
	if !ok {
		return nil, fmt.Errorf("columns expects an array")
	}
	out := make([]tableColumn, 0, len(arr))
	for i, raw := range arr {
		if str, ok := raw.(string); ok {
			out = append(out, tableColumn{Title: str})
			continue
		}
		m, ok := objectMap(raw)
		if !ok {
			return nil, fmt.Errorf("columns[%d] expects an object or string", i)
		}
		col := tableColumn{}
		if x, ok := m["title"]; ok {
			col.Title = propStringAny(x)
		}
		if x, ok := m["width"]; ok {
			if f, ok := propFloatAny(x); ok {
				col.Width = float32(f)
			}
		}
		if x, ok := m["minWidth"]; ok {
			if f, ok := propFloatAny(x); ok {
				col.MinWidth = float32(f)
			}
		}
		if x, ok := m["maxWidth"]; ok {
			if f, ok := propFloatAny(x); ok {
				col.MaxWidth = float32(f)
			}
		}
		if x, ok := m["align"]; ok {
			col.Align = propStringAny(x)
		}
		if x, ok := m["sortable"]; ok {
			col.Sortable = propBoolAny(x)
		}
		if x, ok := m["fixed"]; ok {
			col.Fixed = propBoolAny(x)
		}
		if x, ok := m["frozen"]; ok {
			col.Frozen = propBoolAny(x)
		}
		if x, ok := m["rowHeader"]; ok {
			col.RowHeader = propBoolAny(x)
		}
		out = append(out, col)
	}
	return out, nil
}

func parseTreeItems(v any) ([]treeItem, error) {
	if v == nil {
		return nil, nil
	}
	nodeList, err := parseTreeNodes(v)
	if err != nil {
		return nil, err
	}
	return nodeList, nil
}

func parseTreeNodes(v any) ([]treeItem, error) {
	arr, ok := v.([]any)
	if !ok {
		return nil, fmt.Errorf("tree items expects an array")
	}
	out := make([]treeItem, 0, len(arr))
	for i, raw := range arr {
		m, ok := objectMap(raw)
		if !ok {
			if str, ok := raw.(string); ok {
				out = append(out, treeItem{Key: fmt.Sprintf("n%d", i), Text: str})
				continue
			}
			return nil, fmt.Errorf("item[%d] expects an object", i)
		}
		key := ""
		for _, k := range []string{"key", "id"} {
			if x, exists := m[k]; exists {
				key = propStringAny(x)
				break
			}
		}
		if key == "" {
			key = fmt.Sprintf("n%d", i)
		}
		text := ""
		for _, k := range []string{"text", "label", "title", "name"} {
			if x, exists := m[k]; exists {
				text = propStringAny(x)
				break
			}
		}
		item := treeItem{Key: key, Text: text}
		if rawKids, exists := m["children"]; exists {
			if rawKids == nil {
				item.Kids = nil
			} else {
				kids, err := parseTreeNodes(rawKids)
				if err != nil {
					return nil, err
				}
				if kids == nil {
					kids = []treeItem{}
				}
				item.Kids = kids
			}
		}
		out = append(out, item)
	}
	return out, nil
}

func parseSidebar(v any) ([]sidebarSectionData, error) {
	if v == nil {
		return nil, nil
	}
	parseItem := func(i int, raw any) (sidebarItemData, error) {
		m, ok := objectMap(raw)
		if !ok {
			return sidebarItemData{}, fmt.Errorf("sidebar item[%d] expects an object", i)
		}
		item := sidebarItemData{}
		for _, k := range []string{"id", "key", "value"} {
			if x, exists := m[k]; exists {
				item.ID = propStringAny(x)
				break
			}
		}
		if item.ID == "" {
			item.ID = fmt.Sprintf("item-%d", i)
		}
		for _, k := range []string{"label", "text", "title"} {
			if x, exists := m[k]; exists {
				item.Label = propStringAny(x)
				break
			}
		}
		if x, exists := m["icon"]; exists {
			item.Icon = propStringAny(x)
		}
		if x, exists := m["badge"]; exists {
			item.Badge = propStringAny(x)
		}
		return item, nil
	}
	// Either a flat items array or a sections array.
	if arr, ok := v.([]any); ok {
		// Detect sections by an item having a nested items array.
		hasSections := false
		for _, raw := range arr {
			if m, ok := objectMap(raw); ok {
				if _, exists := m["items"]; exists {
					hasSections = true
					break
				}
			}
		}
		if !hasSections {
			sec := sidebarSectionData{Title: "", Open: true}
			for i, raw := range arr {
				it, err := parseItem(i, raw)
				if err != nil {
					return nil, err
				}
				sec.Items = append(sec.Items, it)
			}
			return []sidebarSectionData{sec}, nil
		}
		out := make([]sidebarSectionData, 0, len(arr))
		for si, raw := range arr {
			m, ok := objectMap(raw)
			if !ok {
				return nil, fmt.Errorf("sidebar section[%d] expects an object", si)
			}
			sec := sidebarSectionData{Title: propStringAny(m["title"]), Open: true}
			if x, exists := m["open"]; exists {
				sec.Open = propBoolAny(x)
			}
			if rawItems, exists := m["items"]; exists {
				itemArr, ok := rawItems.([]any)
				if !ok {
					return nil, fmt.Errorf("sidebar section[%d].items expects an array", si)
				}
				for i, rawItem := range itemArr {
					it, err := parseItem(i, rawItem)
					if err != nil {
						return nil, err
					}
					sec.Items = append(sec.Items, it)
				}
			}
			out = append(out, sec)
		}
		return out, nil
	}
	return nil, fmt.Errorf("sidebar expects an array")
}

func parseMenuItems(v any) ([]menuItemData, error) {
	if v == nil {
		return nil, nil
	}
	arr, ok := v.([]any)
	if !ok {
		return nil, fmt.Errorf("menu items expects an array")
	}
	out := make([]menuItemData, 0, len(arr))
	for i, raw := range arr {
		m, ok := objectMap(raw)
		if !ok {
			if str, ok := raw.(string); ok {
				out = append(out, menuItemData{Label: str, Value: str})
				continue
			}
			return nil, fmt.Errorf("menu items[%d] expects an object", i)
		}
		item := menuItemData{}
		if x, exists := m["label"]; exists {
			item.Label = propStringAny(x)
		} else if x, exists := m["text"]; exists {
			item.Label = propStringAny(x)
		}
		if x, exists := m["value"]; exists {
			item.Value = propStringAny(x)
		} else {
			item.Value = item.Label
		}
		if x, exists := m["separator"]; exists {
			item.Separator = propBoolAny(x)
		}
		if x, exists := m["disabled"]; exists {
			item.Disabled = propBoolAny(x)
		}
		if x, exists := m["checked"]; exists {
			item.Checked = propBoolAny(x)
		}
		if x, exists := m["danger"]; exists {
			item.Danger = propBoolAny(x)
		}
		out = append(out, item)
	}
	return out, nil
}

func styleAlign(v string) s.Alignment {
	switch v {
	case "center":
		return s.Center
	case "end":
		return s.End
	case "stretch":
		return s.Stretch
	case "spaceBetween":
		return s.SpaceBetween
	case "spaceAround":
		return s.SpaceAround
	case "spaceEvenly":
		return s.SpaceEvenly
	case "baseline":
		return s.Baseline
	default:
		return s.Start
	}
}
