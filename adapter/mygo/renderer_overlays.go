package mygo

import (
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func (a *Adapter) buildPopoverNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildDialogNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildDialogBaseNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildMenuNode(rec *NodeRecord) ui.Element {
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
}

func (a *Adapter) buildToastNode(rec *NodeRecord) ui.Element {
	wrapper := ui.Box()
	a.buildToast(rec)
	return wrapper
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
