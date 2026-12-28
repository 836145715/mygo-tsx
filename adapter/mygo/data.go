package mygo

import (
	"encoding/json"
	"fmt"
	"slices"
	"strconv"
	"strings"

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

// ---------------------------------------------------------------------------
// Grid tracks

// parseTrackList parses the TSX columns/rows prop values into MyGo
// style.TrackList. Accepts:
//   - a number n: Repeat(n, Fr(1))
//   - a string: "1fr 2fr", "220px fit-content", "repeat(3, 1fr)",
//     "repeat(auto-fill, minmax(240px, 1fr))", "minmax(240, 1fr)"
//   - an array of those or track objects {fixed|fr|percent|fit|min|max|minContent}
func parseTrackList(v any) (s.TrackList, error) {
	switch x := v.(type) {
	case nil:
		return s.TrackList{}, nil
	case float64, float32, int, int64, uint32:
		f, _ := propFloatAny(x)
		n := int(f)
		if n <= 0 {
			return s.TrackList{}, fmt.Errorf("grid track count must be positive")
		}
		return s.Repeat(n, s.Fr(1)), nil
	case string:
		return parseTrackString(x)
	case []any:
		tracks := make([]s.Track, 0, len(x))
		for i, item := range x {
			switch t := item.(type) {
			case map[string]any:
				track, err := parseTrackObject(t)
				if err != nil {
					return s.TrackList{}, fmt.Errorf("track[%d]: %w", i, err)
				}
				tracks = append(tracks, track)
			case string:
				// A single array element may itself be a repeat(...) list
				// only if it is the only element; otherwise parse one track.
				track, err := parseSingleTrack(t)
				if err != nil {
					return s.TrackList{}, fmt.Errorf("track[%d]: %w", i, err)
				}
				tracks = append(tracks, track)
			default:
				f, ok := propFloatAny(item)
				if !ok {
					return s.TrackList{}, fmt.Errorf("track[%d]: unsupported value %T", i, item)
				}
				tracks = append(tracks, s.Fixed(float32(f)))
			}
		}
		return s.Tracks(tracks...), nil
	case map[string]any:
		track, err := parseTrackObject(x)
		if err != nil {
			return s.TrackList{}, err
		}
		return s.Tracks(track), nil
	default:
		return s.TrackList{}, fmt.Errorf("unsupported grid tracks value %T", v)
	}
}

func parseTrackObject(m map[string]any) (s.Track, error) {
	var t s.Track
	set := false
	if v, ok := m["fixed"]; ok {
		f, _ := propFloatAny(v)
		t = s.Fixed(float32(f))
		set = true
	} else if v, ok := m["fr"]; ok {
		f, ok := propFloatAny(v)
		if !ok {
			return t, fmt.Errorf("fr expects a number")
		}
		t = s.Fr(float32(f))
		set = true
	} else if v, ok := m["percent"]; ok {
		f, _ := propFloatAny(v)
		t = s.PercentTrack(float32(f))
		set = true
	} else if v, ok := m["fit"]; ok {
		if propBoolAny(v) {
			t = s.FitContent()
			set = true
		}
	} else if v, ok := m["content"]; ok {
		if propBoolAny(v) {
			t = s.FitContent()
			set = true
		}
	}
	if !set {
		t = s.FitContent()
	}
	if v, ok := m["min"]; ok {
		if f, ok := propFloatAny(v); ok {
			t = t.Min(float32(f))
		}
	}
	if v, ok := m["max"]; ok {
		if f, ok := propFloatAny(v); ok {
			t = t.Max(float32(f))
		}
	}
	if v, ok := m["minContent"]; ok && propBoolAny(v) {
		t = t.MinContent()
	}
	return t, nil
}

func splitTrackTokens(input string) []string {
	var out []string
	var cur strings.Builder
	depth := 0
	for _, r := range input {
		switch r {
		case '(':
			depth++
			cur.WriteRune(r)
		case ')':
			if depth > 0 {
				depth--
			}
			cur.WriteRune(r)
		case ',', ' ', '\t', '\n':
			if depth > 0 {
				cur.WriteRune(r)
				continue
			}
			if cur.Len() > 0 {
				out = append(out, strings.TrimSpace(cur.String()))
				cur.Reset()
			}
		default:
			cur.WriteRune(r)
		}
	}
	if cur.Len() > 0 {
		out = append(out, strings.TrimSpace(cur.String()))
	}
	return out
}

func parseTrackString(input string) (s.TrackList, error) {
	tokens := splitTrackTokens(input)
	if len(tokens) == 0 {
		return s.TrackList{}, fmt.Errorf("empty grid tracks")
	}
	if len(tokens) == 1 {
		if list, ok, err := parseRepeatToken(tokens[0]); ok || err != nil {
			return list, err
		}
		track, err := parseSingleTrack(tokens[0])
		if err != nil {
			return s.TrackList{}, err
		}
		return s.Tracks(track), nil
	}
	tracks := make([]s.Track, 0, len(tokens))
	for _, tok := range tokens {
		track, err := parseSingleTrack(tok)
		if err != nil {
			return s.TrackList{}, err
		}
		tracks = append(tracks, track)
	}
	return s.Tracks(tracks...), nil
}

func parseRepeatToken(tok string) (s.TrackList, bool, error) {
	low := strings.ToLower(strings.TrimSpace(tok))
	if !strings.HasPrefix(low, "repeat(") || !strings.HasSuffix(low, ")") {
		return s.TrackList{}, false, nil
	}
	inner := tok[len("repeat(") : len(tok)-1]
	comma := strings.Index(inner, ",")
	if comma < 0 {
		return s.TrackList{}, true, fmt.Errorf("repeat expects repeat(count, track)")
	}
	countStr := strings.TrimSpace(inner[:comma])
	trackStr := strings.TrimSpace(inner[comma+1:])
	track, err := parseSingleTrack(trackStr)
	if err != nil {
		return s.TrackList{}, true, err
	}
	switch strings.ToLower(countStr) {
	case "auto-fill":
		return s.RepeatAutoFill(track), true, nil
	case "auto-fit":
		return s.RepeatAutoFit(track), true, nil
	default:
		n, err := strconv.Atoi(countStr)
		if err != nil || n <= 0 {
			return s.TrackList{}, true, fmt.Errorf("invalid repeat count %q", countStr)
		}
		return s.Repeat(n, track), true, nil
	}
}

func parseSingleTrack(tok string) (s.Track, error) {
	tok = strings.TrimSpace(tok)
	low := strings.ToLower(tok)
	if low == "auto" || low == "content" || low == "fit" || low == "fit-content" || low == "auto-content" {
		return s.FitContent(), nil
	}
	if strings.HasPrefix(low, "minmax(") && strings.HasSuffix(low, ")") {
		inner := tok[len("minmax(") : len(tok)-1]
		parts := strings.SplitN(inner, ",", 2)
		if len(parts) != 2 {
			return s.Track{}, fmt.Errorf("minmax expects two arguments")
		}
		minStr := strings.TrimSpace(parts[0])
		maxStr := strings.TrimSpace(parts[1])
		var track s.Track
		maxLower := strings.ToLower(maxStr)
		switch {
		case strings.HasSuffix(maxLower, "fr"):
			f, err := strconv.ParseFloat(strings.TrimSuffix(maxLower, "fr"), 32)
			if err != nil {
				return s.Track{}, fmt.Errorf("invalid fr track %q", maxStr)
			}
			track = s.Fr(float32(f))
		case maxLower == "auto" || maxLower == "content":
			track = s.FitContent()
		default:
			f, err := strconv.ParseFloat(strings.TrimSuffix(maxLower, "px"), 32)
			if err != nil {
				return s.Track{}, fmt.Errorf("invalid track max %q", maxStr)
			}
			track = s.Fixed(float32(f))
		}
		if minLower := strings.ToLower(minStr); !(minLower == "auto" || minLower == "0") {
			if f, err := strconv.ParseFloat(strings.TrimSuffix(minLower, "px"), 32); err == nil {
				track = track.Min(float32(f))
			}
		}
		if strings.Contains(low, "mincontent") {
			track = track.MinContent()
		}
		return track, nil
	}
	if strings.HasSuffix(low, "fr") {
		f, err := strconv.ParseFloat(strings.TrimSuffix(low, "fr"), 32)
		if err != nil {
			return s.Track{}, fmt.Errorf("invalid fr track %q", tok)
		}
		return s.Fr(float32(f)), nil
	}
	if strings.HasSuffix(low, "%") {
		f, err := strconv.ParseFloat(strings.TrimSuffix(low, "%"), 32)
		if err != nil {
			return s.Track{}, fmt.Errorf("invalid percent track %q", tok)
		}
		return s.PercentTrack(float32(f)), nil
	}
	if strings.HasSuffix(low, "mincontent") {
		// e.g. "1fr:mincontent" or "fr-mincontent"
		return s.Fr(1).MinContent(), nil
	}
	if f, err := strconv.ParseFloat(strings.TrimSuffix(low, "px"), 32); err == nil {
		return s.Fixed(float32(f)), nil
	}
	return s.Track{}, fmt.Errorf("unknown grid track %q", tok)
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
