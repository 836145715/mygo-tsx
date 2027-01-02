package mygo

import (
	"time"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"
)

func (a *Adapter) buildPopoverNode(rec *NodeRecord) ui.Element {
	return a.buildOverlayNode(rec)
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
			backdrop = a.overlayBackdrop(rec, backdrop, false)
			panel = a.panelCommon(rec, panel)
			if raw, ok := rec.props["motion"]; ok {
				if attr, err := compileOverlayMotion(raw); err == nil {
					panel = panel.Style(attr)
				}
			}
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
				a.dispatchEvent(rec, nativeEventSelect, map[string]any{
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
	if _, ok := a.stylePresets[rec.styleID().Peek()]; ok {
		panel = panel.Style(a.presetStyleAttr(rec))
	}
	panel = panel.Style(a.styleAttr(rec))
	if rec.dyn("label") {
		panel = panel.Label(func() string { return rec.label().Get() })
	} else {
		panel = panel.Label(rec.label().Peek())
	}
	if _, ok := rec.props["description"]; ok {
		sig := a.propSignal(rec, "description")
		panel = panel.Description(func() string { return propStringAny(sig.Get()) })
	}
	if raw, ok := rec.props["role"]; ok {
		if role, ok := parseAccessRole(propStringAny(raw)); ok {
			panel = panel.Role(role)
		}
	}
	if raw, ok := rec.props["tabStop"]; ok {
		// Reference popup panels use TabStop(false): focusable for assistive
		// technology and programmatic focus, but skipped by Tab.
		panel = panel.TabStop(propBoolAny(raw))
	} else if propBoolAny(rec.props["focusable"]) {
		panel = panel.Focusable()
	}
	if _, ok := rec.events[nativeEventKeydown]; ok {
		panel = panel.OnKey(func(k ui.KeyEvent) bool {
			res := a.dispatchEventResult(rec, nativeEventKeydown, map[string]any{
				"type":   "keydown",
				"target": rec.ID,
				"key":    keyNameOf(k.Key),
				"mods":   modsList(k.Mods),
				"repeat": k.Repeat,
			})
			consumed, _ := res.(bool)
			return consumed
		})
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
		a.dispatchEvent(rec, nativeEventClose, map[string]any{"type": "close", "target": rec.ID})
	}
	id := c.AddToast(toast)
	rec.disposers = append(rec.disposers, func() { c.CloseToast(id) })
}
