package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
	mygotsx "mygotsx"
)

// --- Wave 14 Headless B1 deep fixtures ---
// New ids are namespaced with "headless-" because Headless pages share page
// names with UIArc components (whose 121 existing deep fixtures stay intact).

type wave14Runner struct {
	h     *acceptHarness
	t     *testing.T
	theme string
	dark  bool
	comp  string
	out   []deepCapture
}

func newWave14Runner(h *acceptHarness, theme string, dark bool, comp string) *wave14Runner {
	return &wave14Runner{h: h, t: h.t, theme: theme, dark: dark, comp: comp}
}

func (w *wave14Runner) add(tt *ui.Tester, state string) {
	w.out = append(w.out, deepCapture{Theme: w.theme, State: state, Snap: w.h.capture(tt, w.comp, w.theme, state)})
}

func (w *wave14Runner) run(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
	w.t.Helper()
	ins, tt := w.h.mount(deepPickProps(w.comp, w.dark, pick))
	settleAccept(tt)
	if prep != nil {
		prep(ins, tt)
		tt.Frame()
		settleAccept(tt)
	}
	w.add(tt, state)
	w.h.close(ins, tt)
}

func (w *wave14Runner) motion(pick, prefix string, prep, trigger func(*mygotsx.Instance, *ui.Tester)) {
	w.t.Helper()
	ins, tt := w.h.mount(deepPickProps(w.comp, w.dark, pick))
	settleAccept(tt)
	if prep != nil {
		prep(ins, tt)
		tt.Frame()
		settleAccept(tt)
	}
	runAcceptMotion(tt, prefix, func() { trigger(ins, tt) }, func(state string) { w.add(tt, state) })
	w.h.close(ins, tt)
}

func w14TryVisible(tt *ui.Tester, role ui.AccessRole, name string) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if a.Role == role && a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 && !a.Offscreen {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func w14TryName(tt *ui.Tester, name string) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 && !a.Offscreen {
			return a, true
		}
	}
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func w14Role(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	if a, ok := w14TryVisible(tt, role, name); ok {
		return a
	}
	if a, ok := w14TryName(tt, name); ok {
		return a
	}
	t.Errorf("missing access role=%v name=%q; all=%+v", role, name, tt.AccessAll())
	return ui.AccessInfo{}
}

func w14ActionTarget(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) (ui.AccessInfo, bool) {
	t.Helper()
	if a, ok := w14TryVisible(tt, role, name); ok {
		return a, true
	}
	if a, ok := w14TryName(tt, name); ok {
		return a, true
	}
	t.Errorf("missing action target role=%v name=%q; all=%+v", role, name, tt.AccessAll())
	return ui.AccessInfo{}, false
}

func w14HoverRole(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) bool {
	t.Helper()
	info, ok := w14ActionTarget(t, tt, role, name)
	if !ok || info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return false
	}
	tt.MoveTo(info.Bounds.Center())
	tt.Frame()
	return true
}

func w14PressRole(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) bool {
	t.Helper()
	info, ok := w14ActionTarget(t, tt, role, name)
	if !ok || info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return false
	}
	c := info.Bounds.Center()
	tt.MoveTo(c)
	tt.Frame()
	tt.Press(c, 0)
	tt.Frame()
	return true
}

func w14ClickRole(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) bool {
	t.Helper()
	info, ok := w14ActionTarget(t, tt, role, name)
	if !ok || info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return false
	}
	c := info.Bounds.Center()
	tt.MoveTo(c)
	tt.Frame()
	tt.ClickAt(c)
	tt.Frame()
	return true
}

func w14Focused(tt *ui.Tester) []ui.AccessInfo {
	var out []ui.AccessInfo
	for _, a := range tt.AccessAll() {
		if a.Focused && a.Bounds.W > 0 && a.Bounds.H > 0 {
			out = append(out, a)
		}
	}
	return out
}

func w14HasFocusedRole(tt *ui.Tester, role ui.AccessRole, name string) bool {
	for _, a := range tt.AccessAll() {
		if a.Role == role && a.Name == name && a.Focused {
			return true
		}
	}
	return false
}

func w14HasFocusedName(tt *ui.Tester, name string) bool {
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Focused {
			return true
		}
	}
	return false
}

func w14EditField(t *testing.T, tt *ui.Tester, name, text string) bool {
	t.Helper()
	if err := tt.Click(name); err != nil {
		t.Errorf("click field %q: %v; all=%+v", name, err, tt.AccessAll())
		return false
	}
	tt.Frame()
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Type(text)
	tt.Frame()
	return true
}

func w14ClearField(t *testing.T, tt *ui.Tester, name string) bool {
	t.Helper()
	if err := tt.Click(name); err != nil {
		t.Errorf("click field %q: %v; all=%+v", name, err, tt.AccessAll())
		return false
	}
	tt.Frame()
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Frame()
	return true
}

func w14OpenDialog(t *testing.T, tt *ui.Tester) bool {
	t.Helper()
	if !w14ClickRole(t, tt, ui.RoleButton, "Rename project") {
		return false
	}
	settleAccept(tt)
	if _, ok := w14TryVisible(tt, ui.RoleDialog, "Rename project"); !ok {
		t.Errorf("dialog did not open; all=%+v", tt.AccessAll())
		return false
	}
	return true
}

func w14OpenAlert(t *testing.T, tt *ui.Tester) bool {
	t.Helper()
	if !w14ClickRole(t, tt, ui.RoleButton, "Archive project") {
		return false
	}
	settleAccept(tt)
	if _, ok := w14TryVisible(tt, ui.RoleAlertDialog, "Archive project?"); !ok {
		t.Errorf("alert dialog did not open; all=%+v", tt.AccessAll())
		return false
	}
	return true
}

func w14OpenDrawer(t *testing.T, tt *ui.Tester) bool {
	t.Helper()
	if !w14ClickRole(t, tt, ui.RoleButton, "Notifications") {
		return false
	}
	settleAccept(tt)
	if _, ok := w14TryVisible(tt, ui.RoleDialog, "Notify me about"); !ok {
		t.Errorf("drawer did not open; all=%+v", tt.AccessAll())
		return false
	}
	return true
}

func w14IsOpen(tt *ui.Tester, role ui.AccessRole, name string) bool {
	_, ok := w14TryVisible(tt, role, name)
	return ok
}

func (h *acceptHarness) deepHeadlessToolbar(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-toolbar")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		toolbar := w14Role(h.t, tt, ui.RoleToolbar, "Text formatting")
		if toolbar.Bounds.W <= 0 || toolbar.Bounds.H <= 0 {
			h.t.Errorf("headless-toolbar missing role=toolbar Text formatting: %+v", toolbar)
		}
		bold := w14Role(h.t, tt, ui.RoleToggleButton, "Bold")
		italic := w14Role(h.t, tt, ui.RoleToggleButton, "Italic")
		if !bold.Checked || italic.Checked {
			h.t.Errorf("headless-toolbar default checked bold=%v italic=%v", bold.Checked, italic.Checked)
		}
		if clear := w14Role(h.t, tt, ui.RoleButton, "Clear"); clear.Bounds.W <= 0 {
			h.t.Errorf("headless-toolbar Clear button missing: %+v", clear)
		}
		if !deepHasText(tt, "Field notes") {
			h.t.Errorf("headless-toolbar missing Field notes; texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-bold", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleToggleButton, "Bold")
	})
	w.run("", "pressed-bold", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleToggleButton, "Bold")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleToggleButton, "Bold") {
			h.t.Errorf("headless-toolbar Tab did not focus Bold; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "keyboard-right", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleToggleButton, "Italic") {
			h.t.Errorf("headless-toolbar ArrowRight did not focus Italic; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "toggle-italic", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleToggleButton, "Italic")
		bold := w14Role(h.t, tt, ui.RoleToggleButton, "Bold")
		italic := w14Role(h.t, tt, ui.RoleToggleButton, "Italic")
		if !bold.Checked || !italic.Checked {
			h.t.Errorf("headless-toolbar toggle-italic checked bold=%v italic=%v", bold.Checked, italic.Checked)
		}
	})
	w.run("", "toggle-bold-off", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleToggleButton, "Bold")
		bold := w14Role(h.t, tt, ui.RoleToggleButton, "Bold")
		if bold.Checked {
			h.t.Errorf("headless-toolbar toggle-bold-off still checked: %+v", bold)
		}
	})
	w.run("", "cleared", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleToggleButton, "Italic")
		w14ClickRole(h.t, tt, ui.RoleButton, "Clear")
		bold := w14Role(h.t, tt, ui.RoleToggleButton, "Bold")
		italic := w14Role(h.t, tt, ui.RoleToggleButton, "Italic")
		if bold.Checked || italic.Checked {
			h.t.Errorf("headless-toolbar Clear did not uncheck both: bold=%v italic=%v", bold.Checked, italic.Checked)
		}
	})
	w.run("", "keyboard-space", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		bold := w14Role(h.t, tt, ui.RoleToggleButton, "Bold")
		if bold.Checked {
			h.t.Errorf("headless-toolbar Space did not toggle Bold: %+v", bold)
		}
	})
	w.run("disabled", "disabled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, target := range []struct {
			role ui.AccessRole
			name string
		}{
			{ui.RoleToggleButton, "Bold"},
			{ui.RoleToggleButton, "Italic"},
			{ui.RoleButton, "Clear"},
		} {
			info := w14Role(h.t, tt, target.role, target.name)
			if !info.Disabled {
				h.t.Errorf("headless-toolbar disabled %q not marked: %+v", target.name, info)
			}
		}
	})
	// Reference toolbar frames settle before the next sampled tick (state
	// colors switch within the click helper's frames), so the motion gate
	// checks trigger->end change and settled end without an intermediate pose.
	w.motion("", "toggle", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleToggleButton, "Bold")
	})
	w.motion("", "hover", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleToggleButton, "Bold")
	})
	return w.out
}

func (h *acceptHarness) deepHeadlessAccordion(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-accordion")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		shipping := w14Role(h.t, tt, ui.RoleDisclosure, "Shipping")
		returns := w14Role(h.t, tt, ui.RoleDisclosure, "Returns")
		refunds := w14Role(h.t, tt, ui.RoleDisclosure, "Refunds")
		if !shipping.Expanded || returns.Expanded || refunds.Expanded {
			h.t.Errorf("headless-accordion default expanded shipping=%v returns=%v refunds=%v", shipping.Expanded, returns.Expanded, refunds.Expanded)
		}
		if !deepHasText(tt, "Orders ship within 2 business days.") {
			h.t.Errorf("headless-accordion Shipping panel text missing; texts=%q", tt.Texts())
		}
		if !deepHasText(tt, "Order help") {
			h.t.Errorf("headless-accordion label Order help missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-returns", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleDisclosure, "Returns")
	})
	w.run("", "pressed-refunds", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleDisclosure, "Refunds")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleDisclosure, "Shipping") {
			h.t.Errorf("headless-accordion Tab did not focus Shipping; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "keyboard-down", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleDisclosure, "Returns") {
			h.t.Errorf("headless-accordion ArrowDown did not focus Returns; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "keyboard-end", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleDisclosure, "Refunds") {
			h.t.Errorf("headless-accordion End did not focus Refunds; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "open-returns", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Returns")
		returns := w14Role(h.t, tt, ui.RoleDisclosure, "Returns")
		shipping := w14Role(h.t, tt, ui.RoleDisclosure, "Shipping")
		if !returns.Expanded || shipping.Expanded {
			h.t.Errorf("headless-accordion open-returns shipping=%v returns=%v", shipping.Expanded, returns.Expanded)
		}
		if !deepHasText(tt, "Return unused items within 30 days.") {
			h.t.Errorf("headless-accordion Returns panel text missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "all-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Shipping")
		shipping := w14Role(h.t, tt, ui.RoleDisclosure, "Shipping")
		if shipping.Expanded {
			h.t.Errorf("headless-accordion all-closed Shipping still expanded: %+v", shipping)
		}
	})
	w.run("", "keyboard-enter", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		returns := w14Role(h.t, tt, ui.RoleDisclosure, "Returns")
		if !returns.Expanded {
			h.t.Errorf("headless-accordion Enter did not open Returns: %+v", returns)
		}
	})
	w.motion("", "expand", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Shipping")
		tt.Frame()
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Shipping")
	})
	// Reference collapse frames settle within the click helper (Show removes
	// the panel before the next tick), so no intermediate frame gate applies.
	w.motion("", "collapse", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Shipping")
	})
	return w.out
}

func (h *acceptHarness) deepHeadlessCollapsible(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-collapsible")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		trigger := w14Role(h.t, tt, ui.RoleDisclosure, "Flight details")
		if !trigger.Expanded {
			h.t.Errorf("headless-collapsible default trigger not expanded: %+v", trigger)
		}
		if !deepHasText(tt, "Seattle \u2192 Portland") || !deepHasText(tt, "AS 204 \u00b7 Gate C12 \u00b7 9:40 AM") {
			h.t.Errorf("headless-collapsible default panel texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleDisclosure, "Flight details")
	})
	w.run("", "pressed-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleDisclosure, "Flight details")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleDisclosure, "Flight details") {
			h.t.Errorf("headless-collapsible Tab did not focus trigger; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Flight details")
		trigger := w14Role(h.t, tt, ui.RoleDisclosure, "Flight details")
		if trigger.Expanded {
			h.t.Errorf("headless-collapsible collapsed trigger still expanded: %+v", trigger)
		}
		if deepHasText(tt, "Seattle \u2192 Portland") {
			h.t.Errorf("headless-collapsible collapsed panel still visible; texts=%q", tt.Texts())
		}
	})
	w.run("", "restored", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Flight details")
		tt.Frame()
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Flight details")
		trigger := w14Role(h.t, tt, ui.RoleDisclosure, "Flight details")
		if !trigger.Expanded || !deepHasText(tt, "Seattle \u2192 Portland") {
			h.t.Errorf("headless-collapsible restored trigger=%+v texts=%q", trigger, tt.Texts())
		}
	})
	w.run("", "keyboard-space", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		trigger := w14Role(h.t, tt, ui.RoleDisclosure, "Flight details")
		if trigger.Expanded {
			h.t.Errorf("headless-collapsible Space did not collapse: %+v", trigger)
		}
	})
	w.run("", "keyboard-enter", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		trigger := w14Role(h.t, tt, ui.RoleDisclosure, "Flight details")
		if trigger.Expanded {
			h.t.Errorf("headless-collapsible Enter did not collapse: %+v", trigger)
		}
	})
	w.motion("", "collapse", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Flight details")
	})
	w.motion("collapsed", "expand", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleDisclosure, "Flight details")
	})
	return w.out
}

func (h *acceptHarness) deepHeadlessNavigationMenu(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-navigation-menu")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		nav := w14Role(h.t, tt, ui.RoleNavigation, "Workspace")
		if nav.Bounds.W <= 0 || nav.Bounds.H <= 0 {
			h.t.Errorf("headless-navigation-menu missing navigation Workspace: %+v", nav)
		}
		if _, ok := w14TryVisible(tt, ui.RoleHeading, "Inbox"); !ok {
			h.t.Errorf("headless-navigation-menu heading Inbox missing; all=%+v", tt.AccessAll())
		}
		w14Role(h.t, tt, ui.RoleButton, "Mail")
		w14Role(h.t, tt, ui.RoleButton, "People")
		if w14IsOpen(tt, ui.RoleLink, "Drafts") {
			h.t.Errorf("headless-navigation-menu default panel unexpectedly open")
		}
	})
	w.run("", "hover-mail", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleButton, "Mail")
	})
	w.run("", "pressed-mail", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleButton, "Mail")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleButton, "Mail") {
			h.t.Errorf("headless-navigation-menu Tab did not focus Mail; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "keyboard-right", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleButton, "People") {
			h.t.Errorf("headless-navigation-menu ArrowRight did not focus People; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "open-mail", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
		mail := w14Role(h.t, tt, ui.RoleButton, "Mail")
		if !mail.Expanded {
			h.t.Errorf("headless-navigation-menu open-mail trigger not expanded: %+v", mail)
		}
		for _, link := range []string{"Inbox", "Sent", "Drafts"} {
			if _, ok := w14TryVisible(tt, ui.RoleLink, link); !ok {
				h.t.Errorf("headless-navigation-menu open-mail missing link %q; all=%+v", link, tt.AccessAll())
			}
		}
	})
	w.run("", "open-mail-hover-sent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
		w14HoverRole(h.t, tt, ui.RoleLink, "Sent")
	})
	w.run("", "open-mail-keyboard-down", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		tt.Frame()
		settleAccept(tt)
		if !w14HasFocusedRole(tt, ui.RoleLink, "Inbox") {
			h.t.Errorf("headless-navigation-menu ArrowDown did not focus first link Inbox; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "open-mail-keyboard-down-more", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		// Reference link focus stays on Inbox for this sequence; the frame is
		// compared against the reference baseline and gated separately.
		if !deepHasText(tt, "Drafts") {
			h.t.Errorf("headless-navigation-menu keyboard-down-more panel not open; texts=%q", tt.Texts())
		}
	})
	w.run("", "open-mail-selected-sent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
		w14ClickRole(h.t, tt, ui.RoleLink, "Sent")
		settleAccept(tt)
		if _, ok := w14TryVisible(tt, ui.RoleHeading, "Sent"); !ok {
			h.t.Errorf("headless-navigation-menu selected Sent heading missing; all=%+v", tt.AccessAll())
		}
		if w14IsOpen(tt, ui.RoleLink, "Drafts") {
			h.t.Errorf("headless-navigation-menu selected Sent panel still open")
		}
	})
	w.run("", "open-people", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "People")
		settleAccept(tt)
		people := w14Role(h.t, tt, ui.RoleButton, "People")
		if !people.Expanded {
			h.t.Errorf("headless-navigation-menu open-people trigger not expanded: %+v", people)
		}
		for _, link := range []string{"Contacts", "Groups"} {
			if _, ok := w14TryVisible(tt, ui.RoleLink, link); !ok {
				h.t.Errorf("headless-navigation-menu open-people missing link %q; all=%+v", link, tt.AccessAll())
			}
		}
	})
	w.run("", "open-mail-hover-people", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
		w14HoverRole(h.t, tt, ui.RoleButton, "People")
	})
	w.run("", "open-mail-escape", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleLink, "Drafts") {
			h.t.Errorf("headless-navigation-menu Escape did not close panel; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open-mail-outside-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
		tt.ClickAt(ui.Point{X: 8, Y: 300})
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleLink, "Drafts") {
			h.t.Errorf("headless-navigation-menu outside press did not close panel; all=%+v", tt.AccessAll())
		}
	})
	// Reference open/close popup frames settle before the next sampled tick,
	// so the gate checks trigger->end change and settled end only.
	w.motion("", "open", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
	})
	w.motion("", "close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
		settleAccept(tt)
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Mail")
	})
	return w.out
}

func (h *acceptHarness) deepHeadlessDialog(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-dialog")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Northwind") {
			h.t.Errorf("headless-dialog default project text missing; texts=%q", tt.Texts())
		}
		trigger := w14Role(h.t, tt, ui.RoleButton, "Rename project")
		if trigger.Bounds.W <= 0 || !trigger.Focusable {
			h.t.Errorf("headless-dialog trigger ARIA=%+v", trigger)
		}
		if w14IsOpen(tt, ui.RoleDialog, "Rename project") {
			h.t.Errorf("headless-dialog default unexpectedly open")
		}
	})
	w.run("", "hover-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleButton, "Rename project")
	})
	w.run("", "pressed-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleButton, "Rename project")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleButton, "Rename project") {
			h.t.Errorf("headless-dialog Tab did not focus trigger; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		dialog := w14Role(h.t, tt, ui.RoleDialog, "Rename project")
		if dialog.Bounds.W <= 0 || dialog.Bounds.H <= 0 {
			h.t.Errorf("headless-dialog open panel geometry=%+v", dialog)
		}
		if _, ok := w14TryVisible(tt, ui.RoleHeading, "Rename project"); !ok {
			h.t.Errorf("headless-dialog open title heading missing; all=%+v", tt.AccessAll())
		}
		field := w14Role(h.t, tt, ui.RoleTextField, "Project name")
		if !field.Focused {
			h.t.Errorf("headless-dialog open input not focused: %+v", field)
		}
		save := w14Role(h.t, tt, ui.RoleButton, "Save")
		if save.Disabled {
			h.t.Errorf("headless-dialog open Save unexpectedly disabled: %+v", save)
		}
	})
	w.run("", "open-hover-cancel", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenDialog(h.t, tt) {
			w14HoverRole(h.t, tt, ui.RoleButton, "Cancel")
		}
	})
	w.run("", "open-pressed-cancel", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenDialog(h.t, tt) {
			w14PressRole(h.t, tt, ui.RoleButton, "Cancel")
		}
	})
	w.run("", "open-hover-save", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenDialog(h.t, tt) {
			w14HoverRole(h.t, tt, ui.RoleButton, "Save")
		}
	})
	w.run("", "open-pressed-save", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenDialog(h.t, tt) {
			w14PressRole(h.t, tt, ui.RoleButton, "Save")
		}
	})
	w.run("", "open-save-disabled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		w14ClearField(h.t, tt, "Project name")
		save := w14Role(h.t, tt, ui.RoleButton, "Save")
		if !save.Disabled {
			h.t.Errorf("headless-dialog cleared draft Save not disabled: %+v", save)
		}
	})
	w.run("", "open-draft-edited", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		w14EditField(h.t, tt, "Project name", "Southwind")
		if !w14IsOpen(tt, ui.RoleDialog, "Rename project") {
			h.t.Errorf("headless-dialog draft edit closed dialog unexpectedly")
		}
	})
	w.run("", "saved", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		w14EditField(h.t, tt, "Project name", "Southwind")
		w14ClickRole(h.t, tt, ui.RoleButton, "Save")
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Rename project") {
			h.t.Errorf("headless-dialog Save did not close dialog")
		}
		if !deepHasText(tt, "Southwind") {
			h.t.Errorf("headless-dialog Save did not update project text; texts=%q", tt.Texts())
		}
	})
	w.run("", "cancelled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		w14EditField(h.t, tt, "Project name", "Southwind")
		w14ClickRole(h.t, tt, ui.RoleButton, "Cancel")
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Rename project") {
			h.t.Errorf("headless-dialog Cancel did not close dialog")
		}
		if !deepHasText(tt, "Northwind") || deepHasText(tt, "Southwind") {
			h.t.Errorf("headless-dialog Cancel changed project text; texts=%q", tt.Texts())
		}
	})
	w.run("", "escape-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Rename project") {
			h.t.Errorf("headless-dialog Escape did not close dialog; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "backdrop-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		tt.ClickAt(ui.Point{X: 8, Y: 8})
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Rename project") {
			h.t.Errorf("headless-dialog backdrop press did not close dialog; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open-tab-next", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDialog(h.t, tt) {
			return
		}
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleButton, "Cancel") {
			h.t.Errorf("headless-dialog Tab did not move focus to Cancel; focused=%+v", w14Focused(tt))
		}
	})
	w.motion("", "open", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Rename project")
	})
	w.motion("", "close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14OpenDialog(h.t, tt)
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyEscape)
	})
	return w.out
}

func (h *acceptHarness) deepHeadlessAlertDialog(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-alert-dialog")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		trigger := w14Role(h.t, tt, ui.RoleButton, "Archive project")
		if trigger.Bounds.W <= 0 || !trigger.Focusable {
			h.t.Errorf("headless-alert-dialog trigger ARIA=%+v", trigger)
		}
		if w14IsOpen(tt, ui.RoleAlertDialog, "Archive project?") {
			h.t.Errorf("headless-alert-dialog default unexpectedly open")
		}
	})
	w.run("", "hover-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleButton, "Archive project")
	})
	w.run("", "pressed-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleButton, "Archive project")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleButton, "Archive project") {
			h.t.Errorf("headless-alert-dialog Tab did not focus trigger; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenAlert(h.t, tt) {
			return
		}
		alert := w14Role(h.t, tt, ui.RoleAlertDialog, "Archive project?")
		if alert.Description != "Northwind will move out of your active projects." {
			h.t.Errorf("headless-alert-dialog description=%q", alert.Description)
		}
		cancel := w14Role(h.t, tt, ui.RoleButton, "Cancel")
		if !cancel.Focused {
			h.t.Errorf("headless-alert-dialog open Cancel not focused: %+v", cancel)
		}
		if dialog := w14Role(h.t, tt, ui.RoleButton, "Archive"); dialog.Bounds.W <= 0 {
			h.t.Errorf("headless-alert-dialog Archive button missing: %+v", dialog)
		}
	})
	w.run("", "open-hover-cancel", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenAlert(h.t, tt) {
			w14HoverRole(h.t, tt, ui.RoleButton, "Cancel")
		}
	})
	w.run("", "open-pressed-cancel", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenAlert(h.t, tt) {
			w14PressRole(h.t, tt, ui.RoleButton, "Cancel")
		}
	})
	w.run("", "open-hover-archive", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenAlert(h.t, tt) {
			w14HoverRole(h.t, tt, ui.RoleButton, "Archive")
		}
	})
	w.run("", "open-pressed-archive", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenAlert(h.t, tt) {
			w14PressRole(h.t, tt, ui.RoleButton, "Archive")
		}
	})
	w.run("", "open-backdrop-stays", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenAlert(h.t, tt) {
			return
		}
		tt.ClickAt(ui.Point{X: 8, Y: 8})
		tt.Frame()
		settleAccept(tt)
		if !w14IsOpen(tt, ui.RoleAlertDialog, "Archive project?") {
			h.t.Errorf("headless-alert-dialog backdrop press dismissed alert; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open-escape-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenAlert(h.t, tt) {
			return
		}
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleAlertDialog, "Archive project?") {
			h.t.Errorf("headless-alert-dialog Escape did not close; all=%+v", tt.AccessAll())
		}
		if _, ok := w14TryVisible(tt, ui.RoleButton, "Restore project"); ok {
			h.t.Errorf("headless-alert-dialog Escape archived project unexpectedly")
		}
	})
	w.run("", "cancelled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenAlert(h.t, tt) {
			return
		}
		w14ClickRole(h.t, tt, ui.RoleButton, "Cancel")
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleAlertDialog, "Archive project?") {
			h.t.Errorf("headless-alert-dialog Cancel did not close")
		}
		if _, ok := w14TryVisible(tt, ui.RoleButton, "Archive project"); !ok {
			h.t.Errorf("headless-alert-dialog Cancel lost archive trigger; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "archived", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenAlert(h.t, tt) {
			return
		}
		w14ClickRole(h.t, tt, ui.RoleButton, "Archive")
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleAlertDialog, "Archive project?") {
			h.t.Errorf("headless-alert-dialog Archive did not close")
		}
		if _, ok := w14TryVisible(tt, ui.RoleButton, "Restore project"); !ok {
			h.t.Errorf("headless-alert-dialog Archive did not swap to Restore project; all=%+v", tt.AccessAll())
		}
	})
	w.run("archived", "restored", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if _, ok := w14TryVisible(tt, ui.RoleButton, "Restore project"); !ok {
			h.t.Errorf("headless-alert-dialog archived pick missing Restore project; all=%+v", tt.AccessAll())
			return
		}
		w14ClickRole(h.t, tt, ui.RoleButton, "Restore project")
		settleAccept(tt)
		if _, ok := w14TryVisible(tt, ui.RoleButton, "Archive project"); !ok {
			h.t.Errorf("headless-alert-dialog Restore did not swap back; all=%+v", tt.AccessAll())
		}
	})
	w.motion("", "open", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Archive project")
	})
	w.motion("", "close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14OpenAlert(h.t, tt)
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyEscape)
	})
	w.motion("", "archive", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14OpenAlert(h.t, tt)
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Archive")
	})
	w.motion("archived", "restore", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Restore project")
	})
	return w.out
}

func (h *acceptHarness) deepHeadlessDrawer(theme string, dark bool) []deepCapture {
	w := newWave14Runner(h, theme, dark, "headless-drawer")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		trigger := w14Role(h.t, tt, ui.RoleButton, "Notifications")
		if trigger.Bounds.W <= 0 || !trigger.Focusable {
			h.t.Errorf("headless-drawer trigger ARIA=%+v", trigger)
		}
		if w14IsOpen(tt, ui.RoleDialog, "Notify me about") {
			h.t.Errorf("headless-drawer default unexpectedly open")
		}
	})
	w.run("", "hover-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14HoverRole(h.t, tt, ui.RoleButton, "Notifications")
	})
	w.run("", "pressed-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14PressRole(h.t, tt, ui.RoleButton, "Notifications")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w14HasFocusedRole(tt, ui.RoleButton, "Notifications") {
			h.t.Errorf("headless-drawer Tab did not focus trigger; focused=%+v", w14Focused(tt))
		}
	})
	w.run("", "open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDrawer(h.t, tt) {
			return
		}
		replies := w14Role(h.t, tt, ui.RoleCheckBox, "Replies")
		mentions := w14Role(h.t, tt, ui.RoleCheckBox, "Mentions")
		if !replies.Checked || !mentions.Checked {
			h.t.Errorf("headless-drawer open checked replies=%v mentions=%v", replies.Checked, mentions.Checked)
		}
		if done := w14Role(h.t, tt, ui.RoleButton, "Done"); done.Bounds.W <= 0 {
			h.t.Errorf("headless-drawer Done missing: %+v", done)
		}
	})
	w.run("", "open-unchecked-replies", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDrawer(h.t, tt) {
			return
		}
		w14ClickRole(h.t, tt, ui.RoleCheckBox, "Replies")
		replies := w14Role(h.t, tt, ui.RoleCheckBox, "Replies")
		mentions := w14Role(h.t, tt, ui.RoleCheckBox, "Mentions")
		if replies.Checked || !mentions.Checked {
			h.t.Errorf("headless-drawer Replies toggle replies=%v mentions=%v", replies.Checked, mentions.Checked)
		}
	})
	w.run("", "open-unchecked-mentions", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDrawer(h.t, tt) {
			return
		}
		w14ClickRole(h.t, tt, ui.RoleCheckBox, "Mentions")
		replies := w14Role(h.t, tt, ui.RoleCheckBox, "Replies")
		mentions := w14Role(h.t, tt, ui.RoleCheckBox, "Mentions")
		if !replies.Checked || mentions.Checked {
			h.t.Errorf("headless-drawer Mentions toggle replies=%v mentions=%v", replies.Checked, mentions.Checked)
		}
	})
	w.run("", "open-hover-done", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenDrawer(h.t, tt) {
			w14HoverRole(h.t, tt, ui.RoleButton, "Done")
		}
	})
	w.run("", "open-pressed-done", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w14OpenDrawer(h.t, tt) {
			w14PressRole(h.t, tt, ui.RoleButton, "Done")
		}
	})
	w.run("", "open-done-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDrawer(h.t, tt) {
			return
		}
		w14ClickRole(h.t, tt, ui.RoleButton, "Done")
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Notify me about") {
			h.t.Errorf("headless-drawer Done did not close; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open-escape-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDrawer(h.t, tt) {
			return
		}
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Notify me about") {
			h.t.Errorf("headless-drawer Escape did not close; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open-backdrop-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w14OpenDrawer(h.t, tt) {
			return
		}
		tt.ClickAt(ui.Point{X: 8, Y: 8})
		tt.Frame()
		settleAccept(tt)
		if w14IsOpen(tt, ui.RoleDialog, "Notify me about") {
			h.t.Errorf("headless-drawer backdrop press did not close; all=%+v", tt.AccessAll())
		}
	})
	w.motion("", "open", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Notifications")
	})
	w.motion("", "close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14OpenDrawer(h.t, tt)
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w14ClickRole(h.t, tt, ui.RoleButton, "Done")
	})
	return w.out
}
