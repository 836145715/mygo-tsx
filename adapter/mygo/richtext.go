package mygo

import (
	"fmt"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// richRun is one parsed inline run of a RichText paragraph. Style is compiled
// once from the run's style tokens so updates only replace a comparable slice.
type richRun struct {
	Text      string
	Key       string
	Link      string
	Tooltip   string
	Clickable bool
	Attr      s.Attr
	HasStyle  bool
	sig       string
}

func equalRichRuns(a, b []richRun) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i].Text != b[i].Text || a[i].Key != b[i].Key ||
			a[i].Link != b[i].Link || a[i].Tooltip != b[i].Tooltip ||
			a[i].Clickable != b[i].Clickable ||
			a[i].HasStyle != b[i].HasStyle || a[i].sig != b[i].sig {
			return false
		}
	}
	return true
}

// richRuns returns the lazy run-list signal backing a RichText node.
func (r *NodeRecord) richRuns() *ui.Signal[[]richRun] {
	if r.richRunsSig == nil {
		r.richRunsSig = ui.NewSignalFunc([]richRun(nil), equalRichRuns)
	}
	return r.richRunsSig
}

func (a *Adapter) applyRichTextProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "runs":
		if rec.Type != "RichText" {
			return true, fail("runs prop is only supported on RichText")
		}
		runs, err := a.parseRichRuns(value)
		if err != nil {
			return true, fail(err.Error())
		}
		rec.richRuns().Set(runs)
		return true, nil
	}
	return false, nil
}

func (a *Adapter) parseRichRuns(value any) ([]richRun, error) {
	list, ok := value.([]any)
	if !ok {
		return nil, fmt.Errorf("runs expects an array")
	}
	out := make([]richRun, 0, len(list))
	for i, raw := range list {
		run, err := parseRichRun(raw)
		if err != nil {
			return nil, fmt.Errorf("runs[%d]: %w", i, err)
		}
		out = append(out, run)
	}
	return out, nil
}

func parseRichRun(raw any) (richRun, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return richRun{}, fmt.Errorf("expected run object")
	}
	text, err := richRunText(m["text"])
	if err != nil {
		return richRun{}, err
	}
	run := richRun{Text: text}
	if v, ok := m["link"]; ok && v != nil {
		str, ok := v.(string)
		if !ok {
			return richRun{}, fmt.Errorf("link expects a string, got %T", v)
		}
		run.Link = str
	}
	if v, ok := m["key"]; ok && v != nil {
		run.Key = propStringAny(v)
	}
	if v, ok := m["tooltip"]; ok && v != nil {
		str, ok := v.(string)
		if !ok {
			return richRun{}, fmt.Errorf("tooltip expects a string, got %T", v)
		}
		run.Tooltip = str
	}
	if v, ok := m["clickable"]; ok && v != nil {
		b, ok := v.(bool)
		if !ok {
			return richRun{}, fmt.Errorf("clickable expects a boolean, got %T", v)
		}
		run.Clickable = b
	}
	spec, err := richRunStyleSpec(m)
	if err != nil {
		return richRun{}, err
	}
	if len(spec) > 0 {
		attr, err := compileStyleSpec(spec)
		if err != nil {
			return richRun{}, err
		}
		run.Attr = attr
		run.HasStyle = true
		run.sig = styleCacheKey(spec)
	}
	return run, nil
}

func richRunText(raw any) (string, error) {
	switch x := raw.(type) {
	case nil:
		return "", nil
	case string:
		return x, nil
	case float64, float32, int, int64, uint32:
		return fmt.Sprint(x), nil
	default:
		return "", fmt.Errorf("text expects a string or number, got %T", raw)
	}
}

// richRunStyleSpec turns run style tokens into a style spec compiled by the
// shared style compiler (same tokens/validation as node style props). `code`
// adds inline-code defaults only for fields the run did not set itself.
func richRunStyleSpec(m map[string]any) (map[string]any, error) {
	spec := map[string]any{}
	if raw, ok := m["style"]; ok && raw != nil {
		st, ok := raw.(map[string]any)
		if !ok {
			return nil, fmt.Errorf("style expects an object, got %T", raw)
		}
		for k, v := range st {
			spec[k] = v
		}
	}
	copyToken := func(from, to string) {
		if v, ok := m[from]; ok && v != nil {
			spec[to] = v
		}
	}
	copyToken("fontWeight", "fontWeight")
	copyToken("italic", "italic")
	copyToken("underline", "underline")
	copyToken("strikethrough", "strikethrough")
	copyToken("fontFamily", "fontFamily")
	copyToken("fontSize", "fontSize")
	copyToken("lineHeight", "lineHeight")
	copyToken("letterSpacing", "letterSpacing")
	copyToken("px", "px")
	copyToken("py", "py")
	copyToken("p", "p")
	copyToken("mx", "mx")
	copyToken("radius", "radius")
	copyToken("opacity", "opacity")
	copyToken("color", "fg")
	copyToken("fg", "fg")
	copyToken("textColor", "textColor")
	copyToken("background", "bg")
	copyToken("bg", "bg")

	code, err := richBoolToken(m, "code")
	if err != nil {
		return nil, err
	}
	mono, err := richBoolToken(m, "monospace")
	if err != nil {
		return nil, err
	}
	if code || mono {
		if _, ok := spec["fontFamily"]; !ok {
			spec["fontFamily"] = "monospace"
		}
	}
	if code {
		if _, ok := spec["bg"]; !ok {
			spec["bg"] = "surface"
		}
		if _, ok := spec["px"]; !ok {
			if _, ok := spec["p"]; !ok {
				spec["px"] = 3
			}
		}
		if _, ok := spec["py"]; !ok {
			if _, ok := spec["p"]; !ok {
				spec["py"] = 1
			}
		}
		if _, ok := spec["radius"]; !ok {
			spec["radius"] = 4
		}
	}
	return spec, nil
}

func richBoolToken(m map[string]any, key string) (bool, error) {
	raw, ok := m[key]
	if !ok || raw == nil {
		return false, nil
	}
	b, ok := raw.(bool)
	if !ok {
		return false, fmt.Errorf("%s expects a boolean, got %T", key, raw)
	}
	return b, nil
}

// buildRichTextNode maps a RichText record onto MyGo's native ui.RichText.
// Runs are composed as native Text/Link run elements inside a dynamic group so
// a runs prop update recomposes spans and re-wraps the paragraph natively.
// Links and clickable runs dispatch the node's "runclick" event to JS; URLs
// are never opened natively without an explicit JS handler.
func (a *Adapter) buildRichTextNode(rec *NodeRecord) ui.Element {
	runs := rec.richRuns()
	el := ui.RichText(func() {
		ui.DynamicOnFunc(func() []richRun { return runs.Get() }, func(list []richRun) {
			for i := range list {
				run := list[i]
				idx := i
				var runEl ui.Element
				if run.Link != "" {
					runEl = ui.Link(run.Text, "")
				} else {
					runEl = ui.Text(run.Text)
				}
				if run.HasStyle {
					runEl = runEl.Style(run.Attr)
				}
				if run.Tooltip != "" {
					runEl = runEl.Tooltip(run.Tooltip)
				}
				if run.Link != "" || run.Clickable {
					r := run
					runEl = runEl.OnClick(func() {
						payload := map[string]any{
							"type":   "runclick",
							"target": rec.ID,
							"index":  idx,
							"text":   r.Text,
						}
						if r.Key != "" {
							payload["key"] = r.Key
						}
						if r.Link != "" {
							payload["url"] = r.Link
							payload["link"] = r.Link
						}
						a.dispatchEvent(rec, nativeEventRunclick, payload)
					})
				}
			}
		}, equalRichRuns)
	})
	el = a.click(rec, a.common(rec, el))
	return el
}
