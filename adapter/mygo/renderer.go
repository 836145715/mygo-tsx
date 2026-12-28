package mygo

import (
	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

// widgetContext implements registry.WidgetContext for a custom widget.
type widgetContext struct {
	rec *NodeRecord
}

func (w *widgetContext) NodeID() uint32 { return w.rec.ID }

func (w *widgetContext) Prop(key string) any { return w.rec.props[key] }

func (w *widgetContext) OnDispose(fn func()) {
	if fn != nil {
		w.rec.disposers = append(w.rec.disposers, fn)
	}
}

// buildNode is the recursive NodeRecord descriptor renderer. It must run in
// a MyGo view construction context (view root, Children, For row, Show branch
// or Dynamic).
func (a *Adapter) buildNode(rec *NodeRecord) ui.Element {
	a.buildCount.Add(1)
	ui.OnCleanup(func() {
		rec.events = make(map[string]uint32)
		for _, fn := range rec.disposers {
			safeCall(fn)
		}
		rec.disposers = nil
		a.cleanupCount.Add(1)
	})

	styleAttr := func() s.Attr {
		return s.Dynamic(func() s.Attr {
			id := rec.styleID.Get()
			if id == 0 {
				return s.Attr{}
			}
			if attr, ok := a.styles[id]; ok {
				return attr
			}
			return s.Attr{}
		})
	}
	common := func(el ui.Element) ui.Element {
		el = el.Style(styleAttr()).
			Disabled(func() bool { return rec.disabled.Get() }).
			Hidden(func() bool { return rec.hidden.Get() })
		return el
	}
	withLabel := func(el ui.Element) ui.Element {
		return el.Label(func() string { return rec.label.Get() })
	}
	children := func() {
		ui.For(rec.children, func(id uint32) uint32 { return id }, func(id uint32) {
			child := a.nodes[id]
			if child == nil {
				return
			}
			a.buildNode(child)
		})
	}
	click := func(el ui.Element) ui.Element {
		return el.OnClick(func() {
			a.dispatchEvent(rec, "click", map[string]any{"type": "click", "target": rec.ID})
		})
	}

	switch rec.Type {
	case "Box":
		el := ui.Box()
		el = withLabel(common(el))
		el = click(el)
		el.Children(children)
		return el
	case "Column":
		el := ui.Column()
		el = withLabel(common(el))
		el = click(el)
		el.Children(children)
		return el
	case "Row":
		el := ui.Row()
		el = withLabel(common(el))
		el = click(el)
		el.Children(children)
		return el
	case "ScrollView":
		el := ui.ScrollView()
		el = withLabel(common(el))
		el = click(el)
		el.Children(children)
		return el
	case "Text":
		el := ui.Text(func() string { return rec.text.Get() })
		el = common(el)
		el = click(el)
		return el
	case "Button":
		el := ui.Button(func() string { return rec.text.Get() })
		el = common(el)
		el = click(el)
		return el
	case "Input":
		ti := ui.TextInput(rec.value)
		ti.Placeholder(func() string { return rec.placeholder.Get() })
		ti.OnChange(func() {
			a.dispatchEvent(rec, "change", map[string]any{
				"type":   "change",
				"target": rec.ID,
				"value":  rec.value.Peek(),
			})
		})
		ti.OnSubmit(func() {
			a.dispatchEvent(rec, "submit", map[string]any{
				"type":   "submit",
				"target": rec.ID,
				"value":  rec.value.Peek(),
			})
		})
		el := common(ti.Element)
		return el
	case "ErrorCard":
		el := ui.Column().
			Label("mygo-tsx-error-card").
			Style(s.Of(
				s.Padding(12), s.Gap(8),
				s.Background(s.Palette.Surface),
				s.BorderWidth(1), s.BorderColor(s.Palette.Danger),
				s.Radius(6),
			))
		el.Children(func() {
			ui.Text(func() string { return rec.text.Get() }).Label("mygo-tsx-error-message")
		})
		return el
	default:
		if factory := a.opts.Widgets[rec.Type]; factory != nil {
			wc := &widgetContext{rec: rec}
			builder, err := factory(wc)
			if err != nil {
				return a.buildInlineError("widget " + rec.Type + ": " + err.Error())
			}
			if builder == nil {
				return a.buildInlineError("widget " + rec.Type + " returned nil builder")
			}
			var el ui.Element
			func() {
				defer func() {
					if r := recover(); r != nil {
						el = a.buildInlineError("widget " + rec.Type + " panic: " + r2s(r))
					}
				}()
				el = builder()
			}()
			if !el.Valid() {
				return a.buildInlineError("widget " + rec.Type + " returned invalid element")
			}
			el = common(el)
			if len(rec.children.Peek()) > 0 {
				el.Children(children)
			}
			return el
		}
		return a.buildInlineError("unknown component " + rec.Type)
	}
}

func r2s(v any) string {
	switch x := v.(type) {
	case error:
		return x.Error()
	case string:
		return x
	default:
		return "panic"
	}
}

func (a *Adapter) buildInlineError(msg string) ui.Element {
	el := ui.Column().
		Label("mygo-tsx-error-card").
		Style(s.Of(
			s.Padding(12), s.Gap(8),
			s.Background(s.Palette.Surface),
			s.BorderWidth(1), s.BorderColor(s.Palette.Danger),
			s.Radius(6),
		))
	el.Children(func() {
		ui.Text(msg).Label("mygo-tsx-error-message")
	})
	return el
}

func (a *Adapter) buildErrorCard() {
	el := ui.Column().
		Label("mygo-tsx-error-card").
		Style(s.Of(
			s.Padding(12), s.Gap(8),
			s.Background(s.Palette.Surface),
			s.BorderWidth(1), s.BorderColor(s.Palette.Danger),
			s.Radius(6),
		))
	el.Children(func() {
		ui.Text("界面渲染错误").Label("mygo-tsx-error-title").Style(s.Of(s.TextColor(s.Palette.Danger)))
		ui.Text(func() string { return a.errorText.Get() }).Label("mygo-tsx-error-message")
		if a.onReload != nil {
			ui.Button("重新加载").OnClick(func() { a.onReload() })
		}
	})
}
