package mygo

import (
	"errors"
	"fmt"
	"image"
	"strconv"
	"strings"
	"sync"
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
	"mygotsx/registry"
)

// widgetContext implements registry.WidgetContext for a custom widget.
type widgetContext struct {
	a   *Adapter
	rec *NodeRecord
}

func (w *widgetContext) NodeID() uint32 { return w.rec.ID }

func (w *widgetContext) Prop(key string) any { return w.rec.props[key] }

func (w *widgetContext) PropString(key string) string {
	return propStringAny(w.rec.props[key])
}

func (w *widgetContext) PropInt(key string) int {
	f, ok := propFloatAny(w.rec.props[key])
	if !ok {
		return 0
	}
	return int(f)
}

func (w *widgetContext) PropSignal(key string) *ui.Signal[any] {
	return w.a.propSignal(w.rec, key)
}

func (w *widgetContext) OnProp(key string, fn func(value any)) {
	if fn == nil {
		return
	}
	if w.rec.propWatchers == nil {
		w.rec.propWatchers = make(map[string][]func(any))
	}
	w.rec.propWatchers[key] = append(w.rec.propWatchers[key], fn)
	// Deliver the current value once so widgets can initialise without
	// reading Prop separately.
	if v, ok := w.rec.props[key]; ok {
		func() {
			defer func() { _ = recover() }()
			fn(v)
		}()
	}
}

func (w *widgetContext) Emit(event string, payload map[string]any) {
	if payload == nil {
		payload = map[string]any{}
	}
	if _, ok := payload["type"]; !ok {
		payload["type"] = event
	}
	if _, ok := payload["target"]; !ok {
		payload["target"] = w.rec.ID
	}
	w.a.dispatchEvent(w.rec, event, payload)
}

func (w *widgetContext) OnDispose(fn func()) {
	if fn != nil {
		w.rec.disposers = append(w.rec.disposers, fn)
	}
}

func (w *widgetContext) Stream(id uint32) (*registry.Stream, bool) {
	if w.a.opts.Streams == nil || id == 0 {
		return nil, false
	}
	return w.a.opts.Streams.LookupStream(id)
}

func (w *widgetContext) SubscribeStream(id uint32, fn func(data []byte)) bool {
	stream, ok := w.Stream(id)
	if !ok || stream == nil || fn == nil {
		return false
	}
	a := w.a
	rec := w.rec
	unsub := stream.Subscribe(func(data []byte) {
		payload := append([]byte(nil), data...)
		a.Post(func() {
			if rec.disposed || rec.Gen != a.gen.Load() {
				return
			}
			func() {
				defer func() { _ = recover() }()
				fn(payload)
			}()
		})
	})
	w.OnDispose(unsub)
	return true
}

// watchNative reports changes coming from the native control (not from
// applyProp's JS-driven writes) through the node's registered "change" event.
// Each real native change bumps rec.nativeSeq and hands that revision to on.
func watchNative[T comparable](rec *NodeRecord, gen func() uint64, sig *ui.Signal[T], last *T, on func(T, uint64)) {
	if sig == nil {
		return
	}
	*last = sig.Peek()
	ui.Watch(sig.Get, func(v, _ T) {
		if rec.Gen != gen() || rec.disposed {
			return
		}
		if v == *last {
			return
		}
		*last = v
		rec.nativeSeq++
		if on != nil {
			on(v, rec.nativeSeq)
		}
	})
}

var (
	emptyIconOnce  sync.Once
	emptyIconSVG   *ui.SVG
	emptyImageOnce sync.Once
	emptyImage     *ui.Bitmap
)

func emptyIcon() *ui.SVG {
	emptyIconOnce.Do(func() {
		emptyIconSVG = ui.MustParseSVG([]byte(`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>`))
	})
	return emptyIconSVG
}

func emptyBitmap() *ui.Bitmap {
	emptyImageOnce.Do(func() {
		emptyImage = ui.NewBitmap(image.NewRGBA(image.Rect(0, 0, 1, 1)))
	})
	return emptyImage
}

// styleAttr builds the dynamic style binding for a record. Style IDs are
// compiled lazily on first use; lookups happen on the UI thread.
func (a *Adapter) styleAttr(rec *NodeRecord) s.Attr {
	if rec.dyn("style") {
		return a.styleSignalAttr(rec.styleID())
	}
	if attr, ok := a.styles[rec.styleID().Peek()]; ok {
		return attr
	}
	return s.Attr{}
}

func (a *Adapter) styleSignalAttr(sig *ui.Signal[uint32]) s.Attr {
	return s.Dynamic(func() s.Attr {
		id := sig.Get()
		if id == 0 {
			return s.Attr{}
		}
		if attr, ok := a.styles[id]; ok {
			return attr
		}
		return s.Attr{}
	})
}

func (a *Adapter) gridAttr(rec *NodeRecord) s.Attr {
	return s.Dynamic(func() s.Attr {
		cols := rec.gridCols().Get()
		rows := rec.gridRows().Get()
		attrs := make([]s.Attr, 0, 2)
		if cols.Len() > 0 {
			attrs = append(attrs, s.Columns(cols))
		} else {
			attrs = append(attrs, s.Columns(s.Repeat(1, s.Fr(1))))
		}
		if rows.Len() > 0 {
			attrs = append(attrs, s.Rows(rows))
		}
		return s.Of(attrs...)
	})
}

func (a *Adapter) common(rec *NodeRecord, el ui.Element) ui.Element {
	return a.applyCommon(rec, el, true)
}

// widgetCommon applies the shared style/disabled/hidden bindings to a custom
// widget element WITHOUT treating the widget's "label" prop as an
// accessibility label. Custom widgets use props such as label via
// WidgetContext.PropSignal as their own data; the adapter must not overwrite
// the accessible name of the element the widget rendered (the widget can call
// Element.Label itself if it wants an explicit accessible name).
func (a *Adapter) widgetCommon(rec *NodeRecord, el ui.Element) ui.Element {
	return a.applyCommon(rec, el, false)
}

func (a *Adapter) applyCommon(rec *NodeRecord, el ui.Element, withLabel bool) ui.Element {
	if !el.Valid() {
		return el
	}
	el = el.Style(a.styleAttr(rec))
	if rec.dyn("disabled") {
		rec.hasDisabledBinding = true
		el = el.Disabled(func() bool { return rec.disabled().Get() })
	} else {
		rec.hasDisabledBinding = false
		if _, ok := rec.props["disabled"]; ok {
			el = el.Disabled(rec.disabled().Peek())
		}
	}
	if rec.dyn("hidden") {
		rec.hasHiddenBinding = true
		el = el.Hidden(func() bool { return rec.hidden().Get() })
	} else {
		rec.hasHiddenBinding = false
		if _, ok := rec.props["hidden"]; ok {
			el = el.Hidden(rec.hidden().Peek())
		}
	}
	if withLabel {
		if _, ok := rec.props["label"]; ok {
			if rec.dyn("label") {
				el = el.Label(func() string { return rec.label().Get() })
			} else {
				el = el.Label(rec.label().Peek())
			}
		}
	}
	if raw, ok := rec.props["role"]; ok {
		if role, ok := parseAccessRole(propStringAny(raw)); ok {
			el = el.Role(role)
		}
	}
	if raw, ok := rec.props["orientation"]; ok {
		if o, ok := parseOrientation(propStringAny(raw)); ok {
			el = el.Orientation(o)
		}
	}
	if raw, ok := rec.props["focusGroup"]; ok {
		if o, ok := parseOrientation(propStringAny(raw)); ok {
			el = el.FocusGroup(o)
		}
	}
	if propBoolAny(rec.props["focusable"]) {
		el = el.Focusable()
	}
	if propBoolAny(rec.props["group"]) {
		el = el.Group()
	}
	if _, ok := rec.props["checked"]; ok {
		switch rec.Type {
		case "Checkbox", "Toggle", "Switch", "CheckboxBase", "SwitchBase", "ToggleBase":
			// The native base binds the checked state itself.
		default:
			if rec.dyn("checked") {
				el = el.Checked(func() bool { return rec.checked().Get() })
			} else {
				el = el.Checked(rec.checked().Peek())
			}
		}
	}
	if _, ok := rec.props["mixed"]; ok {
		if rec.dyn("mixed") {
			el = el.AccessMixed(func() bool { return rec.mixed().Get() })
		} else {
			el = el.AccessMixed(rec.mixed().Peek())
		}
	}
	if _, ok := rec.props["accessExpanded"]; ok {
		if rec.dyn("accessExpanded") {
			el = el.Expanded(func() bool { return rec.accessExp().Get() })
		} else {
			el = el.Expanded(rec.accessExp().Peek())
		}
	}
	if _, ok := rec.props["accessSelected"]; ok {
		if rec.dyn("accessSelected") {
			el = el.AccessSelected(func() bool { return rec.accessSel().Get() })
		} else {
			el = el.AccessSelected(rec.accessSel().Peek())
		}
	}
	if _, ok := rec.props["accessHidden"]; ok {
		if rec.dyn("accessHidden") {
			el = el.AccessHidden(func() bool { return rec.accessHide().Get() })
		} else {
			el = el.AccessHidden(rec.accessHide().Peek())
		}
	}
	if _, ok := rec.events["keydown"]; ok {
		el = el.OnKey(func(k ui.KeyEvent) bool {
			a.dispatchEvent(rec, "keydown", map[string]any{
				"type":   "keydown",
				"target": rec.ID,
				"key":    keyNameOf(k.Key),
				"mods":   modsList(k.Mods),
				"repeat": k.Repeat,
			})
			return false
		})
	}
	if _, ok := rec.events["pointer"]; ok {
		el = el.OnPointer(func(ev ui.PointerEvent) {
			a.dispatchEvent(rec, "pointer", map[string]any{
				"type":    "pointer",
				"target":  rec.ID,
				"kind":    pointerKindName(ev.Kind),
				"button":  ev.Button,
				"x":       float64(ev.X),
				"y":       float64(ev.Y),
				"windowX": float64(ev.Window.X),
				"windowY": float64(ev.Window.Y),
				"clicks":  ev.Clicks,
				"mods":    modsList(ev.Mods),
			})
		})
	}
	if _, ok := rec.events["focuschange"]; ok {
		el = el.OnFocus(func(focused bool) {
			a.dispatchEvent(rec, "focuschange", map[string]any{
				"type":   "focuschange",
				"target": rec.ID,
				"value":  focused,
			})
		})
	}
	return el
}

func (a *Adapter) click(rec *NodeRecord, el ui.Element) ui.Element {
	// Only bind a native OnClick when the JS side registered a click listener:
	// in MyGo, clickable children absorb presses before their ancestors, so
	// always attaching OnClick to every Text/Box would stop clicks reaching a
	// parent ButtonBase (or a native tab/row).
	if _, ok := rec.events["click"]; !ok {
		return el
	}
	return el.OnClick(func() {
		a.dispatchEvent(rec, "click", map[string]any{"type": "click", "target": rec.ID})
	})
}

func (a *Adapter) buildChildren(rec *NodeRecord) {
	if !rec.dyn("children") {
		for _, id := range rec.children().Peek() {
			child := a.nodes[id]
			if child == nil || child.disposed {
				continue
			}
			a.buildNode(child)
		}
		return
	}
	ui.For(rec.children(), func(id uint32) uint32 { return id }, func(id uint32) {
		child := a.nodes[id]
		if child == nil || child.disposed {
			return
		}
		a.buildNode(child)
	})
}

func (a *Adapter) buildPane(rec *NodeRecord, idx int) {
	ui.DynamicOn(func() uint32 {
		cs := rec.children().Get()
		if idx >= 0 && idx < len(cs) {
			return cs[idx]
		}
		return 0
	}, func(id uint32) {
		if id == 0 {
			return
		}
		child := a.nodes[id]
		if child == nil || child.disposed {
			return
		}
		a.buildNode(child)
	})
}

func (a *Adapter) panelCommon(rec *NodeRecord, panel ui.Element) ui.Element {
	panel = panel.Style(a.styleAttr(rec))
	if rec.dyn("label") {
		panel = panel.Label(func() string { return rec.label().Get() })
	} else {
		panel = panel.Label(rec.label().Peek())
	}
	if raw, ok := rec.props["role"]; ok {
		if role, ok := parseAccessRole(propStringAny(raw)); ok {
			panel = panel.Role(role)
		}
	}
	return panel
}

// buildNode is the recursive NodeRecord descriptor renderer. It must run in
// a MyGo view construction context (view root, Children, For row, Show branch,
// Dynamic or DynamicOn).
func (a *Adapter) buildNode(rec *NodeRecord) ui.Element {
	a.buildCount.Add(1)
	rec.built = true
	ui.OnCleanup(func() {
		a.cleanupCount.Add(1)
	})

	children := func() { a.buildChildren(rec) }

	// A registered custom widget overrides a built-in component of the same
	// name (keeps Phase 1's Badge registration working and lets hosts wrap or
	// replace a built-in).
	if factory := a.opts.Widgets[rec.Type]; factory != nil {
		return a.buildWidget(rec, children)
	}

	switch rec.Type {
	case "Box":
		el := ui.Box()
		el = a.click(rec, a.common(rec, el))
		el.Children(children)
		return el
	case "Column":
		el := ui.Column()
		el = a.click(rec, a.common(rec, el))
		el.Children(children)
		return el
	case "Row":
		el := ui.Row()
		el = a.click(rec, a.common(rec, el))
		el.Children(children)
		return el
	case "ScrollView":
		el := ui.ScrollView()
		el = a.click(rec, a.common(rec, el))
		if propBoolAny(rec.props["keepScrollbars"]) {
			el = el.KeepScrollbars(true)
		}
		if raw, ok := rec.props["scrollbar"]; ok {
			if style, ok := parseScrollbarStyle(raw); ok {
				el = el.ScrollbarStyle(style)
			}
		}
		el.Children(children)
		return el
	case "ButtonBase":
		el := ui.ButtonBase()
		el = a.click(rec, a.common(rec, el))
		el.Children(children)
		return el
	case "Text":
		var el ui.Element
		if rec.dyn("text") {
			el = ui.Text(func() string { return rec.text().Get() })
		} else {
			el = ui.Text(rec.text().Peek())
		}
		el = a.click(rec, a.common(rec, el))
		return el
	case "Button":
		var el ui.Element
		if rec.dyn("text") {
			el = ui.Button(func() string { return rec.text().Get() })
		} else {
			el = ui.Button(rec.text().Peek())
		}
		el = a.click(rec, a.common(rec, el))
		return el
	case "Input":
		reactiveBool := func(key string, fallback bool) func() bool {
			if _, ok := rec.props[key]; !ok {
				return func() bool { return fallback }
			}
			return func() bool { return propBoolAny(a.propSignal(rec, key).Get()) }
		}
		dispatch := func() {
			rec.lastSelected = rec.value().Peek()
			rec.nativeSeq++
			a.dispatchEvent(rec, "change", map[string]any{
				"type":      "change",
				"target":    rec.ID,
				"value":     rec.lastSelected,
				"nativeSeq": rec.nativeSeq,
			})
		}
		submit := func() {
			a.dispatchEvent(rec, "submit", map[string]any{
				"type":   "submit",
				"target": rec.ID,
				"value":  rec.value().Peek(),
			})
		}
		if propBoolAny(rec.props["multiline"]) {
			ta := ui.TextArea(rec.value())
			if rec.dyn("placeholder") {
				ta.Placeholder(func() string { return rec.placeholder().Get() })
			} else if _, ok := rec.props["placeholder"]; ok {
				ta.Placeholder(rec.placeholder().Peek())
			}
			if rows, ok := propFloatAny(rec.props["rows"]); ok && rows > 0 {
				ta.Lines(int(rows), int(rows))
			}
			if maxLen, ok := propFloatAny(rec.props["maxLength"]); ok && maxLen > 0 {
				ta.MaxLength(int(maxLen))
			}
			if _, ok := rec.props["readOnly"]; ok {
				ta.ReadOnly(reactiveBool("readOnly", false))
			}
			ta.OnChange(dispatch)
			ta.OnSubmit(submit)
			el := a.common(rec, ta.Element)
			return el
		}
		ti := ui.TextInput(rec.value())
		if rec.dyn("placeholder") {
			ti.Placeholder(func() string { return rec.placeholder().Get() })
		} else if _, ok := rec.props["placeholder"]; ok {
			ti.Placeholder(rec.placeholder().Peek())
		}
		if _, ok := rec.props["password"]; ok {
			ti.Password(reactiveBool("password", false))
		}
		if propBoolAny(rec.props["search"]) {
			ti.Search()
		}
		if maxLen, ok := propFloatAny(rec.props["maxLength"]); ok && maxLen > 0 {
			ti.MaxLength(int(maxLen))
		}
		if _, ok := rec.props["readOnly"]; ok {
			ti.ReadOnly(reactiveBool("readOnly", false))
		}
		ti.OnChange(dispatch)
		ti.OnSubmit(submit)
		el := a.common(rec, ti.Element)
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
			ui.Text(func() string { return rec.text().Get() })
		})
		return el
	case "Grid":
		el := ui.Box()
		el = a.click(rec, a.common(rec, el))
		el = el.Style(a.gridAttr(rec))
		el.Children(children)
		return el
	case "Split":
		first := func() { a.buildPane(rec, 0) }
		second := func() { a.buildPane(rec, 1) }
		vertical := strings.EqualFold(propStringAny(rec.props["orientation"]), "vertical") || propBoolAny(rec.props["vertical"])
		percent := propBoolAny(rec.props["percent"])
		var split *ui.SplitElement
		switch {
		case vertical && percent:
			split = ui.SplitVerticalPercent(rec.size(), first, second)
		case vertical:
			split = ui.SplitVertical(rec.size(), first, second)
		case percent:
			split = ui.SplitPercent(rec.size(), first, second)
		default:
			split = ui.Split(rec.size(), first, second)
		}
		watchNative(rec, a.gen.Load, rec.size(), &rec.lastSize, func(v float32, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": float64(v), "nativeSeq": seq,
			})
		})
		split.Element = a.common(rec, split.Element)
		return split.Element
	case "Tabs":
		a.watchIndexChange(rec)
		el := ui.Column()
		el = a.common(rec, el)
		el.Children(func() {
			ui.DynamicOnFunc(func() []string { return rec.labels().Get() }, func(labels []string) {
				tabs := ui.Tabs(rec.index(), labels...)
				_ = tabs
			}, equalStrings)
			ui.Column().Children(func() {
				ui.For(rec.children(), func(id uint32) uint32 { return id }, func(id uint32) {
					child := a.nodes[id]
					if child == nil || child.disposed {
						return
					}
					panel := ui.Box().Hidden(func() bool {
						cs := rec.children().Get()
						idx := -1
						for i, c := range cs {
							if c == id {
								idx = i
								break
							}
						}
						return idx != rec.index().Get()
					})
					panel.Children(func() { a.buildNode(child) })
				})
			})
		})
		return el
	case "TabsBase":
		a.watchIndexChange(rec)
		parts := ui.TabsBase(rec.index())
		parts.List = a.common(rec, parts.List)
		parts.List = parts.List.Style(s.Of(s.Direction(s.Horizontal), s.Gap(2)))
		parts.List.Children(func() {
			ui.For(rec.children(), func(id uint32) uint32 { return id }, func(id uint32) {
				child := a.nodes[id]
				if child == nil || child.disposed {
					return
				}
				tab := parts.Tab()
				tab.Label(func() string {
					if l := child.label().Peek(); l != "" {
						return l
					}
					return child.text().Peek()
				})
				tab.Children(func() { a.buildNode(child) })
			})
		})
		return parts.List
	case "ComboboxBase":
		cb := ui.ComboboxBase(rec.value())
		if rec.dyn("placeholder") {
			cb.Input.Placeholder(func() string { return rec.placeholder().Get() })
		} else if _, ok := rec.props["placeholder"]; ok {
			cb.Input.Placeholder(rec.placeholder().Peek())
		}
		cb.Popup(func(panel ui.Element) {
			opts := rec.options().Peek()
			if len(opts) == 0 {
				cb.Empty(func() {
					ui.Text("No options").Style(s.Of(s.TextColor(s.Palette.TextMuted)))
				})
				return
			}
			for _, opt := range opts {
				opt := opt
				cb.Item(opt).Children(func() { ui.Text(opt) })
			}
		})
		watchNative(rec, a.gen.Load, rec.value(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		cb.Input.Element = a.common(rec, cb.Input.Element)
		return cb.Input.Element
	case "Select":
		el := ui.Select(rec.selected(), func() []string { return rec.options().Peek() })
		watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		el = a.common(rec, el)
		return el
	case "Sidebar":
		watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		// Sidebar adds itself to the current context, so wrap in a Box to
		// return a real element and apply common style to the wrapper.
		wrapper := ui.Box()
		wrapper = a.common(rec, wrapper)
		wrapper.Children(func() {
			ui.DynamicOnFunc(func() []sidebarSectionData { return rec.sidebarItems().Get() },
				func(secs []sidebarSectionData) {
					a.buildSidebar(rec, secs)
				}, equalSidebarSections)
		})
		return wrapper
	case "List":
		list := ui.List(rec.listItems(), func(it listItem) string { return it.Key }, func(it listItem, _ ui.ListRow) {
			ui.Column().Style(s.Of(s.Gap(2), s.Padding(4, 8))).Children(func() {
				ui.Text(it.Text)
				if it.Detail != "" {
					ui.Text(it.Detail).Style(s.Of(s.FontSize(12), s.TextColor(s.Palette.TextMuted)))
				}
			})
		}).Select(rec.selected()).
			RowLabel(func(it listItem) string { return it.Text }).
			OnActivate(func(it listItem) {
				a.dispatchEvent(rec, "activate", map[string]any{
					"type": "activate", "target": rec.ID, "value": it.Key, "text": it.Text,
				})
			})
		if rh, ok := propFloatAny(rec.props["rowHeight"]); ok && rh > 0 {
			list.RowHeight(float32(rh))
		}
		watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		list.Element = a.common(rec, list.Element)
		return list.Element
	case "Table":
		cols := rec.tableCols().Peek()
		tb := ui.Table(rec.tableItems(), func(it tableItem) string { return it.Key }, cols, func(it tableItem, col int) {
			txt := ""
			if col >= 0 && col < len(it.Cells) {
				txt = it.Cells[col]
			}
			ui.Text(txt).Style(s.NoWrap(true))
		}).Select(rec.selected()).
			RowLabel(func(it tableItem) string {
				if len(it.Cells) > 0 {
					return it.Cells[0]
				}
				return it.Key
			}).
			OnActivate(func(it tableItem) {
				a.dispatchEvent(rec, "activate", map[string]any{
					"type": "activate", "target": rec.ID, "value": it.Key,
				})
			})
		watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		tb.Element = a.common(rec, tb.Element)
		return tb.Element
	case "Tree":
		tree := ui.Tree(rec.treeItems(), func(t treeItem) string { return t.Key },
			func(t treeItem) []treeItem { return t.Kids },
			func(t treeItem, _ ui.TreeRow) {
				ui.Text(t.Text).Style(s.NoWrap(true))
			}).Select(rec.selected()).
			RowLabel(func(t treeItem) string { return t.Text }).
			OnActivate(func(t treeItem) {
				a.dispatchEvent(rec, "activate", map[string]any{
					"type": "activate", "target": rec.ID, "value": t.Key, "text": t.Text,
				})
			})
		if rec.treeExpanded != nil && rec.treeExpanded.PeekLen() > 0 {
			tree.Expanded(rec.treeExpanded)
		}
		watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		tree.Element = a.common(rec, tree.Element)
		return tree.Element
	case "Toggle", "Checkbox", "Switch":
		label := propStringAny(rec.props["label"])
		var el ui.Element
		switch rec.Type {
		case "Toggle":
			el = ui.Toggle(rec.checked(), label)
		case "Checkbox":
			el = ui.Checkbox(rec.checked(), label)
		default:
			el = ui.Switch(rec.checked(), label)
		}
		a.watchBoolChange(rec)
		el = a.common(rec, el)
		return el
	case "CheckboxBase", "SwitchBase", "ToggleBase":
		var el ui.Element
		switch rec.Type {
		case "CheckboxBase":
			el = ui.CheckboxBase(rec.checked())
		case "SwitchBase":
			el = ui.SwitchBase(rec.checked())
		default:
			el = ui.ToggleBase(rec.checked())
		}
		a.watchBoolChange(rec)
		el = a.common(rec, el)
		el.Children(children)
		return el
	case "RadioGroup":
		el := ui.RadioGroup(func() { a.buildChildren(rec) })
		watchNative(rec, a.gen.Load, rec.value(), &rec.lastSelected, func(v string, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		el = a.common(rec, el)
		return el
	case "RadioBase":
		group := a.ancestorOf(rec, "RadioGroup")
		if group == nil {
			return a.buildInlineError("RadioBase requires an enclosing RadioGroup")
		}
		key := propStringAny(rec.props["value"])
		el := ui.RadioBase(group.value(), key)
		el = a.common(rec, el)
		el.Children(children)
		return el
	case "Slider":
		var lo, hi float64 = 0, 100
		loFn := a.floatProp(rec, "min", &lo)
		hiFn := a.floatProp(rec, "max", &hi)
		opts := ui.SliderOptions{}
		if o, ok := parseOrientation(propStringAny(rec.props["orientation"])); ok {
			opts.Orientation = o
		}
		if step, ok := propFloatAny(rec.props["step"]); ok && step > 0 {
			opts.Step = step
		}
		el := ui.SliderBase(rec.num(), loFn, hiFn, opts)
		vertical := opts.Orientation == ui.Vertical
		el.Draw(func(p *ui.Painter, r ui.Rect) {
			th := p.Theme()
			lo, hi := loFn(), hiFn()
			v := rec.num().Peek()
			f := float32(0)
			if hi > lo {
				f = float32(max(lo, min(v, hi)-lo) / (hi - lo))
			}
			const thTrack = float32(6)
			const thThumb = float32(18)
			if vertical {
				x := r.X + r.W/2
				top := r.Y + thThumb/2
				bottom := r.Y + r.H - thThumb/2
				bh := max(bottom-top, 1)
				p.Fill(ui.Rect{X: x - thTrack/2, Y: top, W: thTrack, H: bh}, th.SurfacePressed, thTrack/2)
				fillH := bh * f
				if fillH > 0 {
					p.Fill(ui.Rect{X: x - thTrack/2, Y: top + bh - fillH, W: thTrack, H: fillH}, th.Accent, thTrack/2)
				}
				cy := top + (1-f)*bh
				p.Fill(ui.Rect{X: x - thThumb/2, Y: cy - thThumb/2, W: thThumb, H: thThumb}, th.Accent, thThumb/2)
				p.Border(ui.Rect{X: x - thThumb/2, Y: cy - thThumb/2, W: thThumb, H: thThumb}, th.Background, 2, thThumb/2)
			} else {
				y := r.Y + r.H/2
				left := r.X + thThumb/2
				right := r.X + r.W - thThumb/2
				bw := max(right-left, 1)
				p.Fill(ui.Rect{X: left, Y: y - thTrack/2, W: bw, H: thTrack}, th.SurfacePressed, thTrack/2)
				fillW := bw * f
				if fillW > 0 {
					p.Fill(ui.Rect{X: left, Y: y - thTrack/2, W: fillW, H: thTrack}, th.Accent, thTrack/2)
				}
				cx := left + f*bw
				p.Fill(ui.Rect{X: cx - thThumb/2, Y: y - thThumb/2, W: thThumb, H: thThumb}, th.Accent, thThumb/2)
				p.Border(ui.Rect{X: cx - thThumb/2, Y: y - thThumb/2, W: thThumb, H: thThumb}, th.Background, 2, thThumb/2)
			}
		})
		ui.Watch(rec.num().Get, func(_, _ float64) { el.Repaint() })
		watchNative(rec, a.gen.Load, rec.num(), &rec.lastNum, func(v float64, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		el = a.common(rec, el)
		return el
	case "Icon":
		el := ui.Icon(func() *ui.SVG {
			if svg := rec.svg().Get(); svg != nil {
				return svg
			}
			return emptyIcon()
		})
		el = a.common(rec, el)
		return el
	case "Image":
		img := ui.Image(func() ui.ImageSource {
			if src := rec.img().Get(); src != nil {
				return src
			}
			return emptyBitmap()
		})
		a.applyImageFit(rec, img)
		el := a.common(rec, img.Element)
		return el
	case "Svg":
		img := ui.Image(func() ui.ImageSource {
			if svg := rec.svg().Get(); svg != nil {
				return svg
			}
			return emptyIcon()
		})
		a.applyImageFit(rec, img)
		el := a.common(rec, img.Element)
		return el
	case "Canvas":
		return a.buildCanvas(rec)
	case "ShaderBox":
		return a.buildShaderBox(rec)
	case "Badge":
		var el ui.Element
		if rec.dyn("text") {
			el = ui.Badge(func() string { return rec.text().Get() })
		} else {
			el = ui.Badge(rec.text().Peek())
		}
		el = a.common(rec, el)
		return el
	case "Spinner":
		el := a.common(rec, ui.Spinner())
		return el
	case "Divider":
		el := a.common(rec, ui.Divider())
		return el
	case "Progress":
		el := ui.ProgressBar(func() float64 { return rec.num().Get() })
		watchNative(rec, a.gen.Load, rec.num(), &rec.lastNum, func(v float64, seq uint64) {
			a.dispatchEvent(rec, "change", map[string]any{
				"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
			})
		})
		el = a.common(rec, el)
		return el
	case "Popover", "PopoverBase":
		a.watchOpenChange(rec)
		anchorText := func() string {
			if v := rec.anchor().Get(); v != "" {
				return v
			}
			if v := rec.label().Get(); v != "" {
				return v
			}
			return "Open"
		}
		placements := parsePlacement(rec.props)
		wrapper := ui.Box().
			Disabled(func() bool { return rec.disabled().Get() }).
			Hidden(func() bool { return rec.hidden().Get() })
		wrapper.Children(func() {
			var anchor ui.Element
			if rec.Type == "PopoverBase" {
				anchor = ui.ButtonBase().Label(anchorText).Children(func() { ui.Text(anchorText) })
			} else {
				anchor = ui.Button(anchorText).Label(anchorText)
			}
			anchor = anchor.OnClick(func() { rec.open().Set(!rec.open().Peek()) })
			if _, ok := rec.props["anchorStyle"]; ok {
				anchor = anchor.Style(a.styleSignalAttr(rec.anchorStyleID()))
			}
			open := rec.open()
			panelFn := func(panel ui.Element) {
				panel = a.panelCommon(rec, panel)
				a.buildChildren(rec)
			}
			if rec.Type == "PopoverBase" {
				ui.PopoverBase(anchor, open, panelFn, placements...)
			} else {
				ui.Popover(anchor, open, panelFn, placements...)
			}
		})
		return wrapper
	case "Dialog":
		a.watchOpenChange(rec)
		wrapper := ui.Box().
			Disabled(func() bool { return rec.disabled().Get() }).
			Hidden(func() bool { return rec.hidden().Get() })
		wrapper.Children(func() {
			ui.Dialog(rec.open(), func(panel ui.Element) {
				panel = a.panelCommon(rec, panel)
				a.buildChildren(rec)
			})
		})
		return wrapper
	case "DialogBase":
		a.watchOpenChange(rec)
		wrapper := ui.Box().
			Disabled(func() bool { return rec.disabled().Get() }).
			Hidden(func() bool { return rec.hidden().Get() })
		wrapper.Children(func() {
			ui.DialogBase(rec.open(), func(backdrop, panel ui.Element) {
				if _, ok := rec.props["backdropStyle"]; ok {
					backdrop = backdrop.Style(a.styleSignalAttr(rec.backdropStyleID()))
				}
				panel = a.panelCommon(rec, panel)
				a.buildChildren(rec)
			})
		})
		return wrapper
	case "Menu":
		a.watchOpenChange(rec)
		labelFn := func() string {
			if v := rec.label().Get(); v != "" {
				return v
			}
			if v := rec.anchor().Get(); v != "" {
				return v
			}
			return "Menu"
		}
		opts := []ui.PopoverMenuButtonOptions{{Open: rec.open()}}
		if placements := parsePlacement(rec.props); len(placements) > 0 {
			opts[0].Placement = placements[0]
		}
		btn := ui.Button(labelFn).Label(labelFn)
		btn.Children(func() {
			ui.Text("▾").Style(s.Of(s.TextColor(s.Palette.TextMuted), s.FontSize(10), s.NoShrink(true)))
		})
		btn = btn.PopoverMenuButton(func(m *ui.Menu) {
			for _, item := range rec.menuItems().Peek() {
				item := item
				if item.Separator {
					m.Separator()
					continue
				}
				mi := m.Item(item.Label)
				if item.Disabled {
					mi.Disabled(true)
				}
				if item.Checked {
					mi.Checked(true)
				}
				if item.Danger {
					mi.Danger()
				}
				mi.OnClick(func() {
					a.dispatchEvent(rec, "select", map[string]any{
						"type": "select", "target": rec.ID, "value": item.Value, "label": item.Label,
					})
				})
			}
		}, opts...)
		btn = a.common(rec, btn)
		return btn
	case "Toast":
		wrapper := ui.Box()
		a.buildToast(rec)
		return wrapper
	case "Shortcut":
		wrapper := ui.Box()
		key, mods, err := parseShortcut(rec.props)
		if err != nil {
			return a.buildInlineError("shortcut: " + err.Error())
		}
		wrapper.Children(func() {
			ui.Shortcut(mods, key, func() {
				a.dispatchEvent(rec, "trigger", map[string]any{
					"type": "trigger", "target": rec.ID,
				})
			})
		})
		return wrapper
	case "ThemeProvider":
		el := ui.Themed(func() *ui.Theme { return rec.theme().Get() })
		el = a.common(rec, el)
		el.Children(children)
		return el
	default:
		return a.buildInlineError("unknown component " + rec.Type)
	}
}

func (a *Adapter) applyImageFit(rec *NodeRecord, img *ui.ImageElement) {
	switch propStringAny(rec.props["fit"]) {
	case "", "contain":
		img.Fit(ui.Contain)
	case "cover":
		img.Fit(ui.Cover)
	case "fill":
		img.Fit(ui.FillBox)
	case "scale-down", "scaleDown":
		img.Fit(ui.ScaleDown)
	case "natural", "naturalSize":
		img.Fit(ui.NaturalSize)
	}
}

func (a *Adapter) buildWidget(rec *NodeRecord, children func()) ui.Element {
	factory := a.opts.Widgets[rec.Type]
	wc := &widgetContext{a: a, rec: rec}
	builder, err := factory(wc)
	if err != nil {
		return a.buildInlineError("widget " + rec.Type + " failed: " + err.Error())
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
	el = a.widgetCommon(rec, el)
	if len(rec.children().Peek()) > 0 {
		el.Children(children)
	}
	return el
}

func (a *Adapter) watchBoolChange(rec *NodeRecord) {
	watchNative(rec, a.gen.Load, rec.checked(), &rec.lastChecked, func(v bool, seq uint64) {
		a.dispatchEvent(rec, "change", map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
}

func (a *Adapter) watchIndexChange(rec *NodeRecord) {
	watchNative(rec, a.gen.Load, rec.index(), &rec.lastIndex, func(v int, seq uint64) {
		a.dispatchEvent(rec, "change", map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
}

func (a *Adapter) watchOpenChange(rec *NodeRecord) {
	watchNative(rec, a.gen.Load, rec.open(), &rec.lastOpen, func(v bool, seq uint64) {
		a.dispatchEvent(rec, "change", map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
}

func (a *Adapter) buildSidebar(rec *NodeRecord, secs []sidebarSectionData) {
	ui.Sidebar(rec.selected(), func() {
		for _, sec := range secs {
			sec := sec
			buildItem := func(it sidebarItemData) {
				var icon *ui.SVG
				if strings.TrimSpace(it.Icon) != "" {
					if parsed, err := ui.ParseSVG([]byte(it.Icon)); err == nil {
						icon = parsed
					}
				}
				label := it.Label
				if label == "" {
					label = it.ID
				}
				item := ui.SidebarItem(it.ID, icon, label)
				if it.Badge != "" {
					item.Children(func() { ui.Badge(it.Badge) })
				}
			}
			if sec.Title == "" {
				for _, it := range sec.Items {
					buildItem(it)
				}
				continue
			}
			open := ui.NewSignal(sec.Open)
			ui.SidebarSection(sec.Title, open, func() {
				for _, it := range sec.Items {
					buildItem(it)
				}
			})
		}
	})
}

func (a *Adapter) buildToast(rec *NodeRecord) {
	c := ui.Current()
	title := propStringAny(rec.props["title"])
	if title == "" {
		title = propStringAny(rec.props["message"])
	}
	toast := ui.Toast{
		ID:          propStringAny(rec.props["id"]),
		Title:       title,
		Description: propStringAny(rec.props["description"]),
		Type:        propStringAny(rec.props["type"]),
	}
	if ms, ok := propFloatAny(rec.props["timeout"]); ok && ms != 0 {
		toast.Timeout = time.Duration(ms) * time.Millisecond
		if ms < 0 {
			toast.Timeout = -1
		}
	}
	toast.OnClose = func() {
		a.dispatchEvent(rec, "close", map[string]any{"type": "close", "target": rec.ID})
	}
	id := c.AddToast(toast)
	rec.disposers = append(rec.disposers, func() { c.CloseToast(id) })
}

func parseScrollbarStyle(raw any) (ui.ScrollbarStyle, bool) {
	m, ok := raw.(map[string]any)
	if !ok {
		return ui.ScrollbarStyle{}, false
	}
	var st ui.ScrollbarStyle
	if v, ok := propFloatAny(m["trackWidth"]); ok && v > 0 {
		st.TrackWidth = float32(v)
	}
	if v, ok := propFloatAny(m["thumbWidth"]); ok && v > 0 {
		st.ThumbWidth = float32(v)
	}
	if v, ok := propFloatAny(m["minLength"]); ok && v > 0 {
		st.MinLength = float32(v)
	}
	if v, ok := propFloatAny(m["radius"]); ok && v > 0 {
		st.Radius = float32(v)
	}
	if propBoolAny(m["square"]) {
		st.Square = true
	}
	if propBoolAny(m["flush"]) {
		st.Flush = true
	}
	colorField := func(key string, target *s.Color) {
		raw, ok := m[key]
		if !ok {
			return
		}
		str := propStringAny(raw)
		if str == "" {
			return
		}
		if c, err := s.ParseHex(str); err == nil {
			*target = c
		}
	}
	colorField("track", &st.Track)
	colorField("thumb", &st.Thumb)
	colorField("hover", &st.Hover)
	colorField("active", &st.Active)
	return st, true
}

func parsePlacement(props map[string]any) []ui.Placement {
	p := ui.Placement{}
	switch strings.ToLower(propStringAny(props["placement"])) {
	case "top":
		p.Side = ui.SideTop
	case "right":
		p.Side = ui.SideRight
	case "left":
		p.Side = ui.SideLeft
	case "bottom", "":
		p.Side = ui.SideBottom
	}
	switch strings.ToLower(propStringAny(props["align"])) {
	case "center":
		p.Align = s.Center
	case "end":
		p.Align = s.End
	case "start", "":
		p.Align = s.Start
	}
	if off, ok := propFloatAny(props["offset"]); ok {
		p.Offset = float32(off)
	}
	if _, has := props["placement"]; has {
		return []ui.Placement{p}
	}
	if _, has := props["align"]; has {
		return []ui.Placement{p}
	}
	if _, has := props["offset"]; has {
		return []ui.Placement{p}
	}
	return nil
}

func parseShortcut(props map[string]any) (ui.Key, ui.Modifiers, error) {
	keyStr := strings.ToLower(strings.TrimSpace(propStringAny(props["keyName"])))
	if keyStr == "" {
		keyStr = strings.ToLower(strings.TrimSpace(propStringAny(props["key"])))
	}
	var mods ui.Modifiers
	var modList []string
	if hotkey := strings.TrimSpace(propStringAny(props["hotkey"])); hotkey != "" {
		parts := strings.Split(hotkey, "+")
		if len(parts) == 0 {
			return 0, 0, &protocolErrorString{"shortcut requires key"}
		}
		keyStr = strings.ToLower(strings.TrimSpace(parts[len(parts)-1]))
		modList = append(modList, parts[:len(parts)-1]...)
	}
	if keyStr == "" {
		return 0, 0, &protocolErrorString{"shortcut requires keyName or hotkey (prop name \"key\" is reserved by JSX)"}
	}
	key, err := parseKeyName(keyStr)
	if err != nil {
		return 0, 0, err
	}
	switch m := props["mods"].(type) {
	case string:
		modList = append(modList, strings.Split(m, "+")...)
	case []any:
		for _, x := range m {
			modList = append(modList, propStringAny(x))
		}
	case []string:
		modList = append(modList, m...)
	}
	for _, mod := range modList {
		switch strings.ToLower(strings.TrimSpace(mod)) {
		case "":
			continue
		case "ctrl", "control":
			mods |= ui.Ctrl
		case "shift":
			mods |= ui.Shift
		case "alt", "option", "opt":
			mods |= ui.Alt
		case "super", "meta", "win", "windows":
			mods |= ui.Super
		case "cmd", "command":
			mods |= ui.Cmd
		default:
			return 0, 0, &protocolErrorString{"unknown modifier " + mod}
		}
	}
	return key, mods, nil
}

type protocolErrorString struct{ s string }

func (e *protocolErrorString) Error() string { return e.s }

func parseKeyName(name string) (ui.Key, error) {
	switch strings.ToLower(name) {
	case "escape", "esc":
		return ui.KeyEscape, nil
	case "enter", "return":
		return ui.KeyEnter, nil
	case "space", " ":
		return ui.KeySpace, nil
	case "tab":
		return ui.KeyTab, nil
	case "backspace":
		return ui.KeyBackspace, nil
	case "delete", "del":
		return ui.KeyDelete, nil
	case "insert":
		return ui.KeyInsert, nil
	case "home":
		return ui.KeyHome, nil
	case "end":
		return ui.KeyEnd, nil
	case "pageup", "page-up":
		return ui.KeyPageUp, nil
	case "pagedown", "page-down":
		return ui.KeyPageDown, nil
	case "left", "arrowleft":
		return ui.KeyLeft, nil
	case "right", "arrowright":
		return ui.KeyRight, nil
	case "up", "arrowup":
		return ui.KeyUp, nil
	case "down", "arrowdown":
		return ui.KeyDown, nil
	}
	lower := strings.ToLower(name)
	letters := map[string]ui.Key{
		"a": ui.KeyA, "b": ui.KeyB, "c": ui.KeyC, "d": ui.KeyD, "e": ui.KeyE,
		"f": ui.KeyF, "g": ui.KeyG, "h": ui.KeyH, "i": ui.KeyI, "j": ui.KeyJ,
		"k": ui.KeyK, "l": ui.KeyL, "m": ui.KeyM, "n": ui.KeyN, "o": ui.KeyO,
		"p": ui.KeyP, "q": ui.KeyQ, "r": ui.KeyR, "s": ui.KeyS, "t": ui.KeyT,
		"u": ui.KeyU, "v": ui.KeyV, "w": ui.KeyW, "x": ui.KeyX, "y": ui.KeyY,
		"z": ui.KeyZ,
		"0": ui.Key0, "1": ui.Key1, "2": ui.Key2, "3": ui.Key3, "4": ui.Key4,
		"5": ui.Key5, "6": ui.Key6, "7": ui.Key7, "8": ui.Key8, "9": ui.Key9,
	}
	if k, ok := letters[lower]; ok {
		return k, nil
	}
	if strings.HasPrefix(lower, "f") {
		if n, err := strconv.Atoi(lower[1:]); err == nil && n >= 1 && n <= 12 {
			return ui.KeyF1 + ui.Key(n-1), nil
		}
	}
	return 0, &protocolErrorString{"unknown key " + name}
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
		ui.Text(msg)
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
		ui.Text("界面渲染错误").Style(s.Of(s.TextColor(s.Palette.Danger)))
		ui.Text(func() string { return a.errorText.Get() })
		ui.Show(func() bool { return a.errorDetail.Get() != "" }, func() {
			ui.Text(func() string { return a.errorDetail.Get() }).
				Style(s.Of(s.TextColor(s.Palette.TextMuted), s.FontSize(12), s.NoWrap(false)))
		})
		if a.onReload != nil {
			ui.Button("重新加载").Label("重新加载").OnClick(func() {
				if a.onReload != nil {
					a.onReload()
				}
			})
		}
	})
}

// formatErrorDetail renders structured error context for the native error
// overlay without changing the structured error returned by Instance.Err.
// In DevMode it includes category, node/component path/prop, compile location,
// runtime phase/stack excerpt, timeout/memory summaries and the latest
// successful/failed Reload generation and attempt counters. In Release mode it
// degrades to the category and a compact reload summary, omitting internal
// paths, props, phases and JS stacks.
func formatErrorDetail(err error, devMode bool, info ReloadInfo) string {
	if err == nil {
		return ""
	}
	lines := make([]string, 0, 12)
	if code := protocol.CodeOf(err); code != "" {
		lines = append(lines, "错误类型: "+code)
	}
	if devMode {
		var re *protocol.RenderError
		if errors.As(err, &re) {
			if re.NodeType != "" || re.NodeID != 0 {
				lines = append(lines, fmt.Sprintf("节点: %s (#%d)", re.NodeType, re.NodeID))
			}
			if re.Path != "" {
				lines = append(lines, "组件路径: "+re.Path)
			}
			if re.Prop != "" {
				lines = append(lines, "属性: "+re.Prop)
			}
		}
		var rte *protocol.RuntimeError
		if errors.As(err, &rte) {
			if rte.Phase != "" {
				lines = append(lines, "阶段: "+rte.Phase)
			}
			if stack := trimStack(rte.Stack, 12); stack != "" {
				lines = append(lines, "调用栈:\n"+stack)
			}
		}
		var ce *protocol.CompileError
		if errors.As(err, &ce) {
			if ce.File != "" {
				loc := ce.File
				if ce.Line > 0 {
					loc += fmt.Sprintf(":%d", ce.Line)
					if ce.Column > 0 {
						loc += fmt.Sprintf(":%d", ce.Column)
					}
				}
				lines = append(lines, "位置: "+loc)
			}
		}
		var te *protocol.TimeoutError
		if errors.As(err, &te) {
			detail := "任务: " + te.Stage
			if te.Duration > 0 {
				detail += fmt.Sprintf(" (超时 %s)", te.Duration)
			}
			lines = append(lines, detail)
		}
		var mle *protocol.MemoryLimitError
		if errors.As(err, &mle) {
			lines = append(lines, fmt.Sprintf("内存: 上限 %d 字节 / 存活 %d 字节 / 已分配 %d 字节", mle.Limit, mle.Live, mle.Allocated))
		}
	}
	if info.Generation != 0 || info.Attempts != 0 {
		if devMode {
			lines = append(lines, fmt.Sprintf("重载: 世代 %d · 尝试 %d（成功 %d / 失败 %d / 回滚 %d）",
				info.Generation, info.Attempts, info.Successes, info.Failures, info.Rollbacks))
			if info.LastSuccessGeneration != 0 {
				if info.LastSuccessAttempt > 0 {
					lines = append(lines, fmt.Sprintf("最近成功重载: 世代 %d（第 %d 次尝试）", info.LastSuccessGeneration, info.LastSuccessAttempt))
				} else {
					lines = append(lines, fmt.Sprintf("最近成功重载: 初始加载（世代 %d）", info.LastSuccessGeneration))
				}
			}
			if info.Failures > 0 {
				lines = append(lines, fmt.Sprintf("最近失败重载: 第 %d 次尝试（阶段 %s，保留世代 %d）",
					info.LastFailureAttempt, info.LastFailureStage, info.Generation))
			} else {
				lines = append(lines, "最近失败重载: 无")
			}
		} else {
			lines = append(lines, fmt.Sprintf("重载: 世代 %d · 尝试 %d · 失败 %d", info.Generation, info.Attempts, info.Failures))
		}
	}
	return strings.Join(lines, "\n")
}

func trimStack(stack string, maxLines int) string {
	stack = strings.TrimSpace(stack)
	if stack == "" {
		return ""
	}
	stack = strings.ReplaceAll(stack, "\r\n", "\n")
	lines := strings.Split(stack, "\n")
	if len(lines) > maxLines {
		lines = append(lines[:maxLines], "…")
	}
	out := strings.Join(lines, "\n")
	const maxChars = 1200
	if len(out) > maxChars {
		out = out[:maxChars] + "…"
	}
	return out
}
