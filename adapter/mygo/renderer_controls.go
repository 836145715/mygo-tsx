package mygo

import (
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func (a *Adapter) buildTabsNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildTabsBaseNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildComboboxBaseNode(rec *NodeRecord) ui.Element {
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
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	cb.Input.Element = a.common(rec, cb.Input.Element)
	return cb.Input.Element
}

func (a *Adapter) buildSelectNode(rec *NodeRecord) ui.Element {
	el := ui.Select(rec.selected(), func() []string { return rec.options().Peek() })
	watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	el = a.common(rec, el)
	return el
}

func (a *Adapter) buildSidebarNode(rec *NodeRecord) ui.Element {
	watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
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
}

func (a *Adapter) buildListNode(rec *NodeRecord) ui.Element {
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
			a.dispatchEvent(rec, nativeEventActivate, map[string]any{
				"type": "activate", "target": rec.ID, "value": it.Key, "text": it.Text,
			})
		})
	if rh, ok := propFloatAny(rec.props["rowHeight"]); ok && rh > 0 {
		list.RowHeight(float32(rh))
	}
	watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	list.Element = a.common(rec, list.Element)
	return list.Element
}

func (a *Adapter) buildTableNode(rec *NodeRecord) ui.Element {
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
			a.dispatchEvent(rec, nativeEventActivate, map[string]any{
				"type": "activate", "target": rec.ID, "value": it.Key,
			})
		})
	watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	tb.Element = a.common(rec, tb.Element)
	return tb.Element
}

func (a *Adapter) buildTreeNode(rec *NodeRecord) ui.Element {
	tree := ui.Tree(rec.treeItems(), func(t treeItem) string { return t.Key },
		func(t treeItem) []treeItem { return t.Kids },
		func(t treeItem, _ ui.TreeRow) {
			ui.Text(t.Text).Style(s.NoWrap(true))
		}).Select(rec.selected()).
		RowLabel(func(t treeItem) string { return t.Text }).
		OnActivate(func(t treeItem) {
			a.dispatchEvent(rec, nativeEventActivate, map[string]any{
				"type": "activate", "target": rec.ID, "value": t.Key, "text": t.Text,
			})
		})
	if rec.treeExpanded != nil && rec.treeExpanded.PeekLen() > 0 {
		tree.Expanded(rec.treeExpanded)
	}
	watchNative(rec, a.gen.Load, rec.selected(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	tree.Element = a.common(rec, tree.Element)
	return tree.Element
}

func (a *Adapter) buildToggleNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildToggleBaseNode(rec *NodeRecord, children func()) ui.Element {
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
	el = a.common(rec, el.Group())
	el.Children(children)
	return el
}

func (a *Adapter) buildRadioGroupNode(rec *NodeRecord) ui.Element {
	el := ui.RadioGroup(func() { a.buildChildren(rec) })
	watchNative(rec, a.gen.Load, rec.value(), &rec.lastSelected, func(v string, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	el = a.common(rec, el)
	return el
}

func (a *Adapter) buildRadioBaseNode(rec *NodeRecord, children func()) ui.Element {
	group := a.ancestorOf(rec, "RadioGroup")
	if group == nil {
		return a.buildInlineError("RadioBase requires an enclosing RadioGroup")
	}
	key := propStringAny(rec.props["value"])
	el := ui.RadioBase(group.value(), key)
	el = a.common(rec, el.Group())
	el.Children(children)
	return el
}

func (a *Adapter) buildSliderNode(rec *NodeRecord) ui.Element {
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
		ctrl, hasCtrl := LookupThemeControl(th)
		trackColor, fillColor, thumbColor := th.SurfacePressed, th.Accent, th.Accent
		thumbSize := float32(18)
		if hasCtrl {
			trackColor, fillColor, thumbColor = ctrl.Track, ctrl.Fill, ctrl.Thumb
			thumbSize = 22
		}
		lo, hi := loFn(), hiFn()
		v := rec.num().Peek()
		f := float32(0)
		if hi > lo {
			f = float32(max(lo, min(v, hi)-lo) / (hi - lo))
		}
		const thTrack = float32(6)
		thThumb := thumbSize
		if vertical {
			x := r.X + r.W/2
			top := r.Y + thThumb/2
			bottom := r.Y + r.H - thThumb/2
			bh := max(bottom-top, 1)
			p.Fill(ui.Rect{X: x - thTrack/2, Y: top, W: thTrack, H: bh}, trackColor, thTrack/2)
			fillH := bh * f
			if fillH > 0 {
				p.Fill(ui.Rect{X: x - thTrack/2, Y: top + bh - fillH, W: thTrack, H: fillH}, fillColor, thTrack/2)
			}
			cy := top + (1-f)*bh
			thumb := ui.Rect{X: x - thThumb/2, Y: cy - thThumb/2, W: thThumb, H: thThumb}
			if hasCtrl {
				p.Fill(thumb, thumbColor, thThumb/2)
			} else {
				p.Fill(thumb, thumbColor, thThumb/2)
				p.Border(thumb, th.Background, 2, thThumb/2)
			}
		} else {
			y := r.Y + r.H/2
			left := r.X + thThumb/2
			right := r.X + r.W - thThumb/2
			bw := max(right-left, 1)
			p.Fill(ui.Rect{X: left, Y: y - thTrack/2, W: bw, H: thTrack}, trackColor, thTrack/2)
			fillW := bw * f
			if fillW > 0 {
				p.Fill(ui.Rect{X: left, Y: y - thTrack/2, W: fillW, H: thTrack}, fillColor, thTrack/2)
			}
			cx := left + f*bw
			thumb := ui.Rect{X: cx - thThumb/2, Y: y - thThumb/2, W: thThumb, H: thThumb}
			if hasCtrl {
				p.Fill(thumb, thumbColor, thThumb/2)
			} else {
				p.Fill(thumb, thumbColor, thThumb/2)
				p.Border(thumb, th.Background, 2, thThumb/2)
			}
		}
	})
	ui.Watch(rec.num().Get, func(_, _ float64) { el.Repaint() })
	watchNative(rec, a.gen.Load, rec.num(), &rec.lastNum, func(v float64, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	el = a.common(rec, el)
	return el
}

func (a *Adapter) buildIconNode(rec *NodeRecord) ui.Element {
	el := ui.Icon(func() *ui.SVG {
		if svg := rec.svg().Get(); svg != nil {
			return svg
		}
		return emptyIcon()
	})
	el = a.common(rec, el)
	return el
}

func (a *Adapter) buildImageNode(rec *NodeRecord) ui.Element {
	img := ui.Image(func() ui.ImageSource {
		if src := rec.img().Get(); src != nil {
			return src
		}
		return emptyBitmap()
	})
	a.applyImageFit(rec, img)
	el := a.common(rec, img.Element)
	return el
}

func (a *Adapter) buildSvgNode(rec *NodeRecord) ui.Element {
	img := ui.Image(func() ui.ImageSource {
		if svg := rec.svg().Get(); svg != nil {
			return svg
		}
		return emptyIcon()
	})
	a.applyImageFit(rec, img)
	el := a.common(rec, img.Element)
	return el
}

func (a *Adapter) buildBadgeNode(rec *NodeRecord) ui.Element {
	var el ui.Element
	if rec.dyn("text") {
		el = ui.Badge(func() string { return rec.text().Get() })
	} else {
		el = ui.Badge(rec.text().Peek())
	}
	el = a.common(rec, el)
	return el
}

func (a *Adapter) buildSpinnerNode(rec *NodeRecord) ui.Element {
	el := a.common(rec, ui.Spinner())
	return el
}

func (a *Adapter) buildDividerNode(rec *NodeRecord) ui.Element {
	el := a.common(rec, ui.Divider())
	return el
}

func (a *Adapter) buildProgressNode(rec *NodeRecord) ui.Element {
	el := ui.ProgressBar(func() float64 { return rec.num().Get() })
	watchNative(rec, a.gen.Load, rec.num(), &rec.lastNum, func(v float64, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": v, "nativeSeq": seq,
		})
	})
	el = a.common(rec, el)
	return el
}

func (a *Adapter) buildShortcutNode(rec *NodeRecord) ui.Element {
	wrapper := ui.Box()
	key, mods, err := parseShortcut(rec.props)
	if err != nil {
		return a.buildInlineError("shortcut: " + err.Error())
	}
	wrapper.Children(func() {
		ui.Shortcut(mods, key, func() {
			a.dispatchEvent(rec, nativeEventTrigger, map[string]any{
				"type": "trigger", "target": rec.ID,
			})
		})
	})
	return wrapper
}

func (a *Adapter) buildThemeProviderNode(rec *NodeRecord, children func()) ui.Element {
	if propBoolAny(rec.props["windowTheme"]) {
		return a.buildWindowThemeProviderNode(rec, children)
	}
	el := ui.Themed(func() *ui.Theme { return rec.theme().Get() })
	el = a.common(rec, el)
	el.Children(children)
	return el
}

// buildWindowThemeProviderNode applies the provider theme to the window
// itself (Context.SetTheme) rather than a scoped ui.Themed subtree. Window
// activation, native widgets and MyGo's inactive accent fade then draw from
// the same theme, so losing focus does not crossfade the content from the
// default MyGo palette to the app palette.
func (a *Adapter) buildWindowThemeProviderNode(rec *NodeRecord, children func()) ui.Element {
	el := ui.Box()
	el = a.common(rec, el)
	ctx := ui.Current()
	apply := func(t *ui.Theme) {
		if t == nil || ctx == nil || rec.disposed || rec.Gen != a.gen.Load() {
			return
		}
		ctx.SetTheme(t)
		a.syncWindowChrome(t)
	}
	ui.Watch(rec.theme().Get, func(t, prev *ui.Theme) {
		if t != prev {
			apply(t)
		}
	})
	ui.OnCleanup(func() {
		if !rec.disposed && rec.Gen == a.gen.Load() && ctx != nil {
			ctx.SetTheme(nil)
		}
	})
	el.Children(children)
	return el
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
