package mygo

import (
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func (a *Adapter) buildSimpleContainer(el ui.Element, rec *NodeRecord, children func()) ui.Element {
	el = a.click(rec, a.common(rec, el))
	el.Children(children)
	return el
}

func (a *Adapter) buildBoxNode(rec *NodeRecord, children func()) ui.Element {
	return a.buildSimpleContainer(ui.Box(), rec, children)
}

func (a *Adapter) buildColumnNode(rec *NodeRecord, children func()) ui.Element {
	return a.buildSimpleContainer(ui.Column(), rec, children)
}

func (a *Adapter) buildRowNode(rec *NodeRecord, children func()) ui.Element {
	return a.buildSimpleContainer(ui.Row(), rec, children)
}

// buildTitleBarNode builds a hidden-titlebar drag row that clears the native
// window controls (Context.TitleBar) and keeps the bar draggable.
func (a *Adapter) buildTitleBarNode(rec *NodeRecord, children func()) ui.Element {
	el := ui.Row().DragWindow()
	el = a.click(rec, a.common(rec, el))
	bar := ui.Current().TitleBar()
	el.Style(s.Dynamic(func() s.Attr {
		b := bar.Get()
		padStart, padEnd := float32(16), float32(16)
		if b.Left > 0 {
			padStart = max(16, b.Left+max(12, b.ControlsLeft))
		}
		if b.Right > 0 {
			padEnd = max(16, b.Right+max(12, b.ControlsRight))
		}
		minH := max(float32(52), b.Height, b.Bottom)
		return s.Of(s.Padding(0, padEnd, 0, padStart), s.MinHeight(minH))
	}))
	el.Children(children)
	return el
}

func (a *Adapter) buildScrollViewNode(rec *NodeRecord, children func()) ui.Element {
	el := ui.ScrollView()
	el = a.click(rec, a.common(rec, el))
	if propBoolAny(rec.props["keepScrollbars"]) {
		el = el.KeepScrollbars(true)
	}
	if raw, ok := rec.props["scrollbars"]; ok {
		el = el.Scrollbars(propBoolAny(raw))
	}
	if raw, ok := rec.props["scrollbar"]; ok {
		if style, ok := parseScrollbarStyle(raw); ok {
			el = el.ScrollbarStyle(style)
		}
	}
	if raw, ok := rec.props["scrollbarInsets"]; ok {
		if edges, err := parseScrollbarInsets(raw); err == nil {
			el = el.ScrollbarInsets(edges)
		}
	}
	if raw, ok := rec.props["scrollSnap"]; ok {
		if mode, err := parseScrollSnap(raw); err == nil && mode != 0 {
			el = el.ScrollSnap(mode)
		}
	}
	st := ui.NewScrollState()
	el = el.TrackScroll(st)
	a.attachScrollView(rec, el, st)
	if propBoolAny(rec.props["followEnd"]) {
		el = el.FollowEnd()
	}
	el.Children(children)
	return el
}

func (a *Adapter) buildButtonBaseNode(rec *NodeRecord, children func()) ui.Element {
	return a.buildSimpleContainer(ui.ButtonBase(), rec, children)
}

func (a *Adapter) buildTextNode(rec *NodeRecord) ui.Element {
	var el ui.Element
	if st := a.ensureNumericTextState(rec); st != nil {
		el = ui.Text(st.get)
	} else if rec.dyn("text") {
		el = ui.Text(func() string { return rec.text().Get() })
	} else {
		el = ui.Text(rec.text().Peek())
	}
	el = a.click(rec, a.common(rec, el))
	return el
}

func (a *Adapter) buildButtonNode(rec *NodeRecord) ui.Element {
	var el ui.Element
	if st := a.ensureNumericTextState(rec); st != nil {
		el = ui.Button(st.get)
	} else if rec.dyn("text") {
		el = ui.Button(func() string { return rec.text().Get() })
	} else {
		el = ui.Button(rec.text().Peek())
	}
	el = a.click(rec, a.common(rec, el))
	return el
}

func (a *Adapter) buildInputNode(rec *NodeRecord) ui.Element {
	reactiveBool := func(key string, fallback bool) func() bool {
		if _, ok := rec.props[key]; !ok {
			return func() bool { return fallback }
		}
		return func() bool { return propBoolAny(a.propSignal(rec, key).Get()) }
	}
	dispatch := func() {
		rec.lastSelected = rec.value().Peek()
		rec.nativeSeq++
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type":      "change",
			"target":    rec.ID,
			"value":     rec.lastSelected,
			"nativeSeq": rec.nativeSeq,
		})
	}
	submit := func() {
		a.dispatchEvent(rec, nativeEventSubmit, map[string]any{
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
		if minLines, maxLines, ok, err := parseTextAreaLines(rec.props); err == nil && ok {
			ta.Lines(minLines, maxLines)
		}
		if maxLen, ok := propFloatAny(rec.props["maxLength"]); ok && maxLen > 0 {
			ta.MaxLength(int(maxLen))
		}
		if _, ok := rec.props["readOnly"]; ok {
			ta.ReadOnly(reactiveBool("readOnly", false))
		}
		ta.OnChange(dispatch)
		ta.OnSubmit(submit)
		rec.inputSel = func() (int, int) { return ta.TextSelection() }
		rec.inputSetSel = func(start, end int) { ta.SetTextSelection(start, end) }
		rec.inputReplace = func(start, end int, s string) { ta.ReplaceText(start, end, s) }
		rec.inputSetLines = func(min, max int) { ta.Lines(min, max) }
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
	rec.inputSel = func() (int, int) { return ti.TextSelection() }
	rec.inputSetSel = func(start, end int) { ti.SetTextSelection(start, end) }
	rec.inputReplace = func(start, end int, s string) { ti.ReplaceText(start, end, s) }
	el := a.common(rec, ti.Element)
	return el
}

func (a *Adapter) buildErrorCardNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildGridNode(rec *NodeRecord, children func()) ui.Element {
	el := ui.Box()
	el = a.click(rec, a.common(rec, el))
	el = el.Style(a.gridAttr(rec))
	el.Children(children)
	return el
}

func (a *Adapter) buildSplitNode(rec *NodeRecord) ui.Element {
	var firstProbe, secondProbe ui.Element
	first := func() {
		a.buildPane(rec, 0)
		ui.Box().BaseStyle(s.Position(s.Absolute), s.Insets(0)).PassThrough(true).AccessHidden(true).Ref(&firstProbe)
	}
	second := func() {
		a.buildPane(rec, 1)
		ui.Box().BaseStyle(s.Position(s.Absolute), s.Insets(0)).PassThrough(true).AccessHidden(true).Ref(&secondProbe)
	}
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
	rec.split = split
	if raw, ok := rec.props["limits"]; ok {
		if lim, err := parseSplitLimits(raw); err == nil {
			split.Limits(lim)
		}
	}
	gapPositive := false
	if f, ok := propFloatAny(rec.props["gap"]); ok && f > 0 {
		split.Gap(float32(f))
		gapPositive = true
	}
	if f, ok := propFloatAny(rec.props["reset"]); ok && f > 0 {
		split.Reset(float32(f))
	}
	if propBoolAny(rec.props["second"]) {
		split.Second()
		rec.splitSecond = true
	}
	if b, ok := rec.props["collapsed"].(bool); ok {
		if rec.splitCollapsed == nil {
			rec.splitCollapsed = ui.NewSignal(b)
		} else {
			rec.splitCollapsed.Set(b)
		}
		split.Collapsed(rec.splitCollapsed.Get)
		rec.splitCollapsedBound = true
	}
	if label := propStringAny(rec.props["dividerLabel"]); label != "" {
		split.Label(label)
	}
	watchNative(rec, a.gen.Load, rec.size(), &rec.lastSize, func(v float32, seq uint64) {
		a.dispatchEvent(rec, nativeEventChange, map[string]any{
			"type": "change", "target": rec.ID, "value": float64(v), "nativeSeq": seq,
		})
	})
	split.Element = a.common(rec, split.Element)
	if raw, ok := rec.props["grip"]; ok {
		if cfg, err := parseSplitGrip(raw); err == nil {
			rec.splitGrip = cfg
		}
	}
	if rec.splitGrip.enabled {
		a.setupSplitGrip(rec, split, vertical, !gapPositive, &firstProbe, &secondProbe)
	}
	return split.Element
}
