package main

import (
	"strings"
	"testing"

	"github.com/egoist/mygo/ui"
	mygotsx "mygotsx"
)

// --- Wave 13 UIArc Desktop & Shell deep fixtures ---

type wave13Runner struct {
	h     *acceptHarness
	t     *testing.T
	theme string
	dark  bool
	comp  string
	out   []deepCapture
}

func newWave13Runner(h *acceptHarness, theme string, dark bool, comp string) *wave13Runner {
	return &wave13Runner{h: h, t: h.t, theme: theme, dark: dark, comp: comp}
}

func (w *wave13Runner) add(tt *ui.Tester, state string) {
	w.out = append(w.out, deepCapture{Theme: w.theme, State: state, Snap: w.h.capture(tt, w.comp, w.theme, state)})
}

func (w *wave13Runner) run(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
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

func (w *wave13Runner) motion(pick, prefix string, prep, trigger func(*mygotsx.Instance, *ui.Tester)) {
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

func w13AccessTry(tt *ui.Tester, name string) (ui.AccessInfo, bool) {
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

func w13AccessPrefix(tt *ui.Tester, prefix string) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if strings.HasPrefix(a.Name, prefix) && a.Bounds.W > 0 && a.Bounds.H > 0 && !a.Offscreen {
			return a, true
		}
	}
	for _, a := range tt.AccessAll() {
		if strings.HasPrefix(a.Name, prefix) && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func w13Access(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	if a, ok := w13AccessTry(tt, name); ok {
		return a
	}
	t.Errorf("missing access name %q; all=%+v", name, tt.AccessAll())
	return ui.AccessInfo{}
}

func w13AccessPrefixInfo(t *testing.T, tt *ui.Tester, prefix string) ui.AccessInfo {
	t.Helper()
	if a, ok := w13AccessPrefix(tt, prefix); ok {
		return a
	}
	t.Errorf("missing access name prefix %q; all=%+v", prefix, tt.AccessAll())
	return ui.AccessInfo{}
}

func w13HasFocused(tt *ui.Tester) bool {
	for _, a := range tt.AccessAll() {
		if a.Focused {
			return true
		}
	}
	return false
}

func w13Hover(tt *ui.Tester, info ui.AccessInfo) {
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return
	}
	tt.MoveTo(info.Bounds.Center())
	tt.Frame()
}

func w13Press(tt *ui.Tester, info ui.AccessInfo) {
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return
	}
	c := info.Bounds.Center()
	tt.MoveTo(c)
	tt.Frame()
	tt.Press(c, 0)
	tt.Frame()
}

func w13Click(t *testing.T, tt *ui.Tester, info ui.AccessInfo) {
	t.Helper()
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return
	}
	c := info.Bounds.Center()
	tt.MoveTo(c)
	tt.Frame()
	tt.ClickAt(c)
	tt.Frame()
}

func w13Center(tt *ui.Tester, text string) ui.Point {
	if r, ok := tt.Find(text); ok && r.W > 0 && r.H > 0 {
		return r.Center()
	}
	return ui.Point{}
}

func w13SplitHandle(tt *ui.Tester) ui.AccessInfo {
	for _, role := range []ui.AccessRole{ui.RoleSplitter, ui.RoleSeparator} {
		for _, a := range tt.AccessAll() {
			if a.Role == role && a.Bounds.W > 0 && a.Bounds.H > 0 && !a.Offscreen {
				return a
			}
		}
	}
	return ui.AccessInfo{}
}

func w13ScrollAreaPoint(tt *ui.Tester, label string) ui.Point {
	if a, ok := w13AccessTry(tt, label); ok && a.Bounds.W > 0 && a.Bounds.H > 0 {
		return ui.Point{X: a.Bounds.X + a.Bounds.W*0.5, Y: a.Bounds.Center().Y}
	}
	return ui.Point{X: 210, Y: 150}
}

// w13Scroll scrolls the viewport at p by (0, dy) and waits for the native
// scroll layout to settle before capturing.
func w13Scroll(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, p ui.Point, dy float64) {
	t.Helper()
	tt.Scroll(p, 0, float32(dy))
	tt.Frame()
	// Scroll metrics are delivered asynchronously to JS; keep presenting frames
	// until the native scroll offset has been applied.
	for i := 0; i < 6; i++ {
		tt.Frame()
	}
	settleAccept(tt)
}

func w13Readout(t *testing.T, tt *ui.Tester, want string) {
	t.Helper()
	for _, s := range tt.Texts() {
		if strings.Contains(s, want) {
			return
		}
	}
	t.Errorf("missing readout %q; texts=%q", want, tt.Texts())
}

func w13HasText(tt *ui.Tester, want string) bool {
	for _, s := range tt.Texts() {
		if strings.Contains(s, want) {
			return true
		}
	}
	return false
}

func (h *acceptHarness) deepTitleBar(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "title-bar")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if info, ok := tt.AccessByRole(ui.RoleBanner, "Workspace \u00b7 Preview"); !ok || !info.Focusable {
			// Banner itself is not focusable; reference only asserts role/name.
			if !ok {
				h.t.Errorf("title-bar missing banner role/name; all=%+v", tt.AccessAll())
			}
		}
		if !w13HasText(tt, "Workspace \u00b7 Preview") || !w13HasText(tt, "TitleBar + WindowOptions") {
			h.t.Errorf("title-bar default texts=%q", tt.Texts())
		}
		share := w13Access(h.t, tt, "Share")
		if share.Bounds.W <= 0 || !share.Focusable {
			h.t.Errorf("title-bar Share ARIA=%+v", share)
		}
	})
	w.run("", "hover-share", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Share"))
	})
	w.run("", "pressed-share", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Share"))
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if share, ok := tt.AccessByRole(ui.RoleButton, "Share"); ok && !share.Focused {
			h.t.Errorf("title-bar Tab did not focus Share; all=%+v", tt.AccessAll())
		}
		if !w13HasFocused(tt) {
			h.t.Errorf("title-bar Tab did not focus a control; all=%+v", tt.AccessAll())
		}
	})
	w.run("borderless", "borderless", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w13HasText(tt, "Workspace \u00b7 Preview") {
			h.t.Errorf("title-bar borderless title missing; texts=%q", tt.Texts())
		}
	})
	w.run("controls", "controls", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, name := range []string{"Minimize", "Maximize", "Close"} {
			info := w13Access(h.t, tt, name)
			if info.Bounds.W <= 0 || !info.Focusable {
				h.t.Errorf("title-bar window control %q ARIA=%+v", name, info)
			}
		}
	})
	for _, pair := range []struct {
		pick, state, button string
	}{
		{"controls", "hover-minimize", "Minimize"},
		{"controls", "pressed-minimize", "Minimize"},
		{"controls", "hover-maximize", "Maximize"},
		{"controls", "pressed-maximize", "Maximize"},
		{"controls", "hover-close", "Close"},
		{"controls", "pressed-close", "Close"},
	} {
		pair := pair
		w.run(pair.pick, pair.state, func(_ *mygotsx.Instance, tt *ui.Tester) {
			info := w13Access(h.t, tt, pair.button)
			if strings.HasPrefix(pair.state, "hover-") {
				w13Hover(tt, info)
			} else {
				w13Press(tt, info)
			}
		})
	}
	w.motion("", "press", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Share"))
	})
	w.motion("", "release", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := w13Access(h.t, tt, "Share")
		if info.Bounds.W > 0 {
			c := info.Bounds.Center()
			tt.MoveTo(c)
			tt.Frame()
			tt.Press(c, 0)
		}
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		if info, ok := w13AccessTry(tt, "Share"); ok {
			tt.Release(info.Bounds.Center())
		} else {
			tt.Release(ui.Point{X: 210, Y: 100})
		}
	})
	return w.out
}

func (h *acceptHarness) deepScaffold(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "scaffold")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if _, ok := tt.AccessByRole(ui.RoleBanner, "Desktop Shell"); !ok {
			h.t.Errorf("scaffold missing banner Desktop Shell; all=%+v", tt.AccessAll())
		}
		if !w13HasText(tt, "Active pane: Overview") || !w13HasText(tt, "collapse/expand the sidebar") {
			h.t.Errorf("scaffold default texts=%q", tt.Texts())
		}
		for _, name := range []string{"Overview", "Metrics", "Settings"} {
			info := w13Access(h.t, tt, name)
			if info.Bounds.W <= 0 {
				h.t.Errorf("scaffold item %q ARIA=%+v", name, info)
			}
		}
		if _, ok := tt.AccessByRole(ui.RoleNavigation, "Embedded sidebar"); !ok {
			if _, ok := tt.AccessByRole(ui.RoleTree, "Embedded sidebar"); !ok {
				h.t.Errorf("scaffold sidebar landmark missing; all=%+v", tt.AccessAll())
			}
		}
	})
	w.run("", "hover-toggle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Toggle embedded sidebar"))
	})
	w.run("", "pressed-toggle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Toggle embedded sidebar"))
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info, ok := w13AccessTry(tt, "Toggle embedded sidebar"); ok && !info.Focused {
			h.t.Errorf("scaffold Tab did not focus sidebar toggle: %+v all=%+v", info, tt.AccessAll())
		}
		if !w13HasFocused(tt) {
			h.t.Errorf("scaffold Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-item-metrics", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Metrics"))
	})
	w.run("", "pressed-item-settings", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Settings"))
	})
	w.run("selected-metrics", "selected-metrics", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Readout(h.t, tt, "Active pane: Metrics")
		info := w13Access(h.t, tt, "Metrics")
		if !info.Checked && !info.Selected {
			h.t.Errorf("scaffold selected Metrics item not marked: %+v", info)
		}
	})
	w.run("collapsed", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w13AccessTryExists(tt, "Metrics") || w13AccessTryExists(tt, "Overview") {
			h.t.Errorf("scaffold collapsed still shows sidebar items; texts=%q all=%+v", tt.Texts(), tt.AccessAll())
		}
		if !w13HasText(tt, "Active pane: Overview") {
			h.t.Errorf("scaffold collapsed content missing; texts=%q", tt.Texts())
		}
	})
	w.run("collapsed", "collapsed-hover-toggle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Toggle embedded sidebar"))
	})
	w.motion("", "collapse", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Toggle embedded sidebar"))
	})
	w.motion("collapsed", "expand", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Toggle embedded sidebar"))
	})
	w.motion("", "select", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Metrics"))
	})
	return w.out
}

func w13AccessTryExists(tt *ui.Tester, name string) bool {
	_, ok := w13AccessTry(tt, name)
	return ok
}

func (h *acceptHarness) deepSidebar(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "sidebar")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if _, ok := tt.AccessByRole(ui.RoleTree, "Mail folders"); !ok {
			if _, ok := tt.AccessByRole(ui.RoleNavigation, "Mail folders"); !ok {
				h.t.Errorf("sidebar root landmark missing; all=%+v", tt.AccessAll())
			} else {
				h.t.Errorf("sidebar root role=navigation, reference expects RoleTree; all=%+v", tt.AccessAll())
			}
		}
		if !w13HasText(tt, "Mailbox") || !w13HasText(tt, "Inbox") || !w13HasText(tt, "Sent") || !w13HasText(tt, "Drafts") || !w13HasText(tt, "Selected folder: inbox") {
			h.t.Errorf("sidebar default texts=%q", tt.Texts())
		}
		if info, ok := tt.AccessByRole(ui.RoleTreeItem, "Inbox 4"); !ok || !info.Selected {
			h.t.Errorf("sidebar Inbox item missing reference treeitem/selected semantics: ok=%v info=%+v all=%+v", ok, info, tt.AccessAll())
		}
	})
	w.run("", "hover-sent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Sent"))
	})
	w.run("", "pressed-sent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Sent"))
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w13HasFocused(tt) {
			h.t.Errorf("sidebar Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-section", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13AccessPrefixInfo(h.t, tt, "Mailbox"))
	})
	w.run("", "selected-sent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Sent"))
		// Reference readout is built from the initial Peek value and stays
		// "Selected folder: inbox"; selection is asserted on the tree item.
		if info, ok := tt.AccessByRole(ui.RoleTreeItem, "Sent"); !ok || !info.Selected {
			h.t.Errorf("sidebar Sent item not selected after click: ok=%v info=%+v all=%+v", ok, info, tt.AccessAll())
		}
	})
	w.run("collapsed", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w13AccessTryExists(tt, "Sent") || w13AccessTryExists(tt, "Inbox") {
			h.t.Errorf("sidebar collapsed group still shows items; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "keyboard-down", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if err := tt.Focus("Mail folders"); err != nil {
			h.t.Errorf("sidebar Focus(Mail folders): %v", err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		// Reference readout stays at its initial Peek value; the keyboard
		// selection is asserted through the Sent tree item state.
		if info, ok := tt.AccessByRole(ui.RoleTreeItem, "Sent"); !ok || !info.Selected {
			h.t.Errorf("sidebar keyboard Down did not select Sent: ok=%v info=%+v all=%+v", ok, info, tt.AccessAll())
		}
	})
	w.run("", "section-collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Mailbox"))
		if w13HasText(tt, "Drafts") {
			h.t.Errorf("sidebar section-collapsed still shows Drafts; texts=%q", tt.Texts())
		}
	})
	w.run("", "section-restored", func(_ *mygotsx.Instance, tt *ui.Tester) {
		head := w13AccessPrefixInfo(h.t, tt, "Mailbox")
		w13Click(h.t, tt, head)
		settleAccept(tt)
		if info, ok := w13AccessPrefix(tt, "Mailbox"); ok {
			w13Click(h.t, tt, info)
		}
		settleAccept(tt)
		if !w13HasText(tt, "Drafts") {
			h.t.Errorf("sidebar section-restored missing Drafts; texts=%q", tt.Texts())
		}
	})
	w.motion("", "select", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Sent"))
	})
	w.motion("", "hover", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Sent"))
	})
	w.motion("", "collapse", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Mailbox"))
	})
	w.motion("collapsed", "expand", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Mailbox"))
	})
	return w.out
}

func w13SplitReadout(t *testing.T, tt *ui.Tester) string {
	t.Helper()
	for _, s := range tt.Texts() {
		if strings.HasPrefix(s, "Leading pane: ") && strings.HasSuffix(s, "px") {
			return s
		}
	}
	t.Errorf("missing split-pane readout; texts=%q", tt.Texts())
	return ""
}

func w13SplitExpect(t *testing.T, tt *ui.Tester, wantValue string) {
	t.Helper()
	info := w13SplitHandle(tt)
	if info.Bounds.W <= 0 {
		t.Errorf("split-pane handle missing; all=%+v", tt.AccessAll())
		return
	}
	if info.Value != wantValue {
		t.Errorf("split-pane divider value=%q now=%v, want %q; all=%+v", info.Value, info.Now, wantValue, tt.AccessAll())
	}
}

func (h *acceptHarness) deepSplitPane(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "split-pane")
	handle := func(tt *ui.Tester) ui.AccessInfo {
		info := w13SplitHandle(tt)
		if info.Bounds.W <= 0 {
			h.t.Errorf("split-pane handle missing; all=%+v", tt.AccessAll())
		}
		return info
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		if info.Role != ui.RoleSplitter {
			h.t.Errorf("split-pane handle role=%v, reference expects RoleSplitter", info.Role)
		}
		if got := w13SplitReadout(h.t, tt); got != "Leading pane: 220px" {
			h.t.Errorf("split-pane default readout=%q", got)
		}
		if !w13HasText(tt, "Drag the centered divider grip") {
			h.t.Errorf("split-pane default texts=%q", tt.Texts())
		}
		w13SplitExpect(h.t, tt, "209")
	})
	w.run("", "hover-divider", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, handle(tt))
	})
	w.run("", "pressed-divider", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, handle(tt))
	})
	w.run("", "dragging", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		c := info.Bounds.Center()
		tt.MoveTo(c)
		tt.Frame()
		tt.Press(c, 0)
		tt.Frame()
		tt.MoveTo(ui.Point{X: c.X + 30, Y: c.Y})
		tt.Frame()
		settleAccept(tt)
		// Reference fixture readout stays at its initial Peek value; the
		// interaction is asserted through the native splitter range/value.
		if got := w13SplitReadout(h.t, tt); got != "Leading pane: 220px" {
			h.t.Errorf("split-pane dragging readout=%q", got)
		}
		w13SplitExpect(h.t, tt, "209")
	})
	w.run("", "dragged-right", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		c := info.Bounds.Center()
		tt.MoveTo(c)
		tt.Frame()
		tt.Drag(c, ui.Point{X: c.X + 40, Y: c.Y})
		tt.Frame()
		settleAccept(tt)
		w13SplitExpect(h.t, tt, "209")
	})
	w.run("", "dragged-left", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		c := info.Bounds.Center()
		tt.MoveTo(c)
		tt.Frame()
		tt.Drag(c, ui.Point{X: c.X - 60, Y: c.Y})
		tt.Frame()
		settleAccept(tt)
		w13SplitExpect(h.t, tt, "149")
	})
	w.run("", "clamped-min", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		c := info.Bounds.Center()
		tt.MoveTo(c)
		tt.Frame()
		tt.Drag(c, ui.Point{X: c.X - 200, Y: c.Y})
		tt.Frame()
		settleAccept(tt)
		w13SplitExpect(h.t, tt, "120")
	})
	w.run("", "keyboard-right", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		if err := tt.Focus(info.Name); err != nil {
			h.t.Errorf("split-pane focus handle %q: %v", info.Name, err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		settleAccept(tt)
		w13SplitExpect(h.t, tt, "209")
	})
	w.run("", "keyboard-left", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		if err := tt.Focus(info.Name); err != nil {
			h.t.Errorf("split-pane focus handle %q: %v", info.Name, err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyLeft)
		tt.Frame()
		settleAccept(tt)
		w13SplitExpect(h.t, tt, "199")
	})
	w.run("", "keyboard-home", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		if err := tt.Focus(info.Name); err != nil {
			h.t.Errorf("split-pane focus handle %q: %v", info.Name, err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		settleAccept(tt)
		// Native Split reference only steps with arrows; Home keeps the value
		// at 209 while the focused state is what distinguishes this frame.
		w13SplitExpect(h.t, tt, "209")
	})
	w.run("collapsed", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, a := range tt.AccessAll() {
			if a.Name == "Leading pane" || a.Role == ui.RoleSplitter {
				h.t.Errorf("split-pane collapsed still exposes pane/splitter: %+v; all=%+v", a, tt.AccessAll())
			}
		}
		if !w13HasText(tt, "Drag the centered divider grip") {
			h.t.Errorf("split-pane collapsed missing trailing pane; texts=%q", tt.Texts())
		}
		if got := w13SplitReadout(h.t, tt); got != "Leading pane: 220px" {
			h.t.Errorf("split-pane collapsed readout=%q", got)
		}
	})
	w.motion("", "drag", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(tt)
		c := info.Bounds.Center()
		tt.MoveTo(c)
		tt.Frame()
		tt.Drag(c, ui.Point{X: c.X + 40, Y: c.Y})
	})
	w.motion("", "grip", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		// Reference harness triggers grip hover with its MoveTo+Frame helper.
		w13Hover(tt, handle(tt))
	})
	return w.out
}

func (h *acceptHarness) deepScrollArea(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "scroll-area")
	solid := func(tt *ui.Tester) ui.Point { return w13ScrollAreaPoint(tt, "Solid surface activity") }
	transparent := func(tt *ui.Tester) ui.Point { return w13ScrollAreaPoint(tt, "Transparent activity") }
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w13HasText(tt, "Solid surface") || !w13HasText(tt, "Transparent") || !w13HasText(tt, "Review requested") {
			h.t.Errorf("scroll-area default texts=%q", tt.Texts())
		}
		if _, ok := w13AccessTry(tt, "Solid surface activity"); !ok {
			h.t.Errorf("scroll-area missing accessible Solid surface activity; all=%+v", tt.AccessAll())
		}
		if _, ok := w13AccessTry(tt, "Transparent activity"); !ok {
			h.t.Errorf("scroll-area missing accessible Transparent activity; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-thumb", func(_ *mygotsx.Instance, tt *ui.Tester) {
		p := solid(tt)
		tt.MoveTo(ui.Point{X: p.X + 175, Y: p.Y})
		tt.Frame()
	})
	w.run("", "pressed-thumb", func(_ *mygotsx.Instance, tt *ui.Tester) {
		p := solid(tt)
		c := ui.Point{X: p.X + 175, Y: p.Y}
		tt.MoveTo(c)
		tt.Frame()
		tt.Press(c, 0)
		tt.Frame()
	})
	w.run("", "scrolled-solid", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w13Scroll(h.t, tt, ins, solid(tt), 68)
	})
	w.run("", "scrolled-both", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w13Scroll(h.t, tt, ins, solid(tt), 68)
		w13Scroll(h.t, tt, ins, transparent(tt), 68)
	})
	w.run("", "scrolled-bottom", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w13Scroll(h.t, tt, ins, solid(tt), 4000)
		w13Scroll(h.t, tt, ins, transparent(tt), 4000)
		if !w13HasText(tt, "Branch archived") {
			h.t.Errorf("scroll-area bottom missing last event; texts=%q", tt.Texts())
		}
	})
	w.run("", "scrolled-back-top", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w13Scroll(h.t, tt, ins, solid(tt), 68)
		w13Scroll(h.t, tt, ins, solid(tt), -68)
	})
	w.motion("", "scroll", nil, func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Scroll(solid(tt), 0, 68)
	})
	w.motion("", "fade", nil, func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Scroll(transparent(tt), 0, 120)
	})
	return w.out
}

func (h *acceptHarness) deepToolbarStatusBar(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "toolbar-and-status-bar")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if _, ok := tt.AccessByRole(ui.RoleToolbar, "Demo toolbar"); !ok {
			h.t.Errorf("toolbar missing role=toolbar Demo toolbar; all=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleStatus, "Demo status"); !ok {
			h.t.Errorf("status bar missing role=status Demo status; all=%+v", tt.AccessAll())
		}
		for _, want := range []string{"Ready", "ZStack base layer", "main*", "UTF-8", "Ln 42, Col 8", "toolbar: Ready / 0 saves"} {
			if !w13HasText(tt, want) {
				h.t.Errorf("toolbar-and-status-bar missing %q; texts=%q", want, tt.Texts())
			}
		}
		if info := w13Access(h.t, tt, "New file"); info.Bounds.W <= 0 || info.Disabled || !info.Focusable {
			h.t.Errorf("toolbar New file ARIA=%+v", info)
		}
	})
	w.run("", "hover-new-file", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "New file"))
	})
	w.run("", "pressed-new-file", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "New file"))
	})
	w.run("", "hover-format", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Format"))
	})
	w.run("", "pressed-format", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Format"))
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info, ok := w13AccessTry(tt, "New file"); ok && !info.Focused {
			h.t.Errorf("toolbar Tab did not focus New file: %+v", info)
		}
		if !w13HasFocused(tt) {
			h.t.Errorf("toolbar Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "clicked-new", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "New file"))
		// Reference fixture reads status.Peek()/saves.Peek() so the readout
		// stays at its initial values while the click still updates buttons.
		w13Readout(h.t, tt, "toolbar: Ready / 0 saves")
	})
	w.run("", "clicked-format", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Format"))
		// Same reference Peek() readout semantics as clicked-new.
		w13Readout(h.t, tt, "toolbar: Ready / 0 saves")
	})
	w.run("disabled", "disabled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if info := w13Access(h.t, tt, "New file"); !info.Disabled {
			h.t.Errorf("toolbar disabled New file ARIA=%+v", info)
		}
	})
	w.motion("", "press", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "New file"))
	})
	w.motion("", "release", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := w13Access(h.t, tt, "New file")
		if info.Bounds.W > 0 {
			c := info.Bounds.Center()
			tt.MoveTo(c)
			tt.Frame()
			tt.Press(c, 0)
		}
	}, func(_ *mygotsx.Instance, tt *ui.Tester) {
		if info, ok := w13AccessTry(tt, "New file"); ok {
			tt.Release(info.Bounds.Center())
		} else {
			tt.Release(ui.Point{X: 100, Y: 100})
		}
	})
	return w.out
}

func (h *acceptHarness) deepFlyout(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "flyout")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		trigger := w13Access(h.t, tt, "Open flyout")
		if trigger.Bounds.W <= 0 || !trigger.Focusable {
			h.t.Errorf("flyout trigger ARIA=%+v", trigger)
		}
		if !w13HasText(tt, "flyout: closed") {
			h.t.Errorf("flyout default readout=%q", tt.Texts())
		}
		for _, a := range tt.AccessAll() {
			if a.Name == "Quick Inspector" {
				h.t.Errorf("flyout default unexpectedly open: %+v", a)
			}
		}
	})
	w.run("", "hover-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Open flyout"))
	})
	w.run("", "pressed-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Open flyout"))
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info, ok := w13AccessTry(tt, "Open flyout"); ok && !info.Focused {
			h.t.Errorf("flyout Tab did not focus trigger: %+v", info)
		}
		if !w13HasFocused(tt) {
			h.t.Errorf("flyout Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("open", "open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		panel, ok := tt.AccessByRole(ui.RoleGroup, "Quick Inspector")
		if !ok {
			h.t.Errorf("flyout open missing surface group Quick Inspector; all=%+v", tt.AccessAll())
		} else if panel.Description != "Panel details appear here." {
			h.t.Errorf("flyout surface description=%q", panel.Description)
		}
		for _, want := range []string{"Quick Inspector", "Panel details appear here.", "Layer: Hero banner", "Opacity: 100%", "Desktop native", "flyout: open"} {
			if !w13HasText(tt, want) {
				h.t.Errorf("flyout open missing %q; texts=%q", want, tt.Texts())
			}
		}
		if info := w13Access(h.t, tt, "Close"); info.Bounds.W <= 0 || !info.Focusable {
			h.t.Errorf("flyout Close button ARIA=%+v", info)
		}
	})
	w.run("open", "open-hover-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Close"))
	})
	w.run("open", "open-pressed-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Close"))
	})
	w.run("open", "closed-after-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Close"))
		// Reference readout is built from the initial Peek value and remains
		// "flyout: open"; closing is asserted through the removed surface.
		if !w13HasText(tt, "flyout: open") {
			h.t.Errorf("flyout close readout changed against reference semantics; texts=%q", tt.Texts())
		}
		for _, a := range tt.AccessAll() {
			if a.Name == "Quick Inspector" {
				h.t.Errorf("flyout surface still present after Close: %+v", a)
			}
		}
	})
	w.motion("", "open", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Open flyout"))
	})
	w.motion("open", "close", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Close"))
	})
	return w.out
}

func (h *acceptHarness) deepThemeUtilities(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "theme-and-utilities")
	mode := "light"
	other := "dark"
	if dark {
		mode = "dark"
		other = "light"
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Theme utilities"); !ok {
			h.t.Errorf("theme-and-utilities missing group Theme utilities; all=%+v", tt.AccessAll())
		}
		// Reference Theme & Utilities renders accent swatches as static text
		// pills (no named group / buttons); see refW13ThemeUtilities.
		for _, name := range []string{"Theme: " + mode, "Accent: Neutral", "Motion: full", "Dark mode"} {
			if info := w13Access(h.t, tt, name); info.Bounds.W <= 0 {
				h.t.Errorf("theme-and-utilities missing control %q: %+v", name, info)
			}
		}
		for _, accent := range []string{"Neutral", "Violet", "Blue", "Green", "Amber", "Orange", "Coral", "Rose"} {
			if !w13HasText(tt, accent) {
				h.t.Errorf("theme-and-utilities missing accent label %q; texts=%q", accent, tt.Texts())
			}
		}
		for _, want := range []string{"Theme: " + mode, "Accent: Neutral", "Motion: full", mode + " / Neutral / motion on", "Scoped dark ThemeScope", "Subtree renders independently of the outer window theme.", "Resolved: mygoui"} {
			if !w13HasText(tt, want) {
				h.t.Errorf("theme-and-utilities missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	// Reference accent pills are static (non-interactive) text rows; the
	// reference harness hovers/presses the "Blue" label, producing no visual
	// state change (hover/pressed baseline hashes equal default).
	w.run("", "hover-accent-blue", func(_ *mygotsx.Instance, tt *ui.Tester) {
		p := w13Center(tt, "Blue")
		if p.X > 0 || p.Y > 0 {
			tt.MoveTo(p)
			tt.Frame()
		}
	})
	w.run("", "pressed-accent-blue", func(_ *mygotsx.Instance, tt *ui.Tester) {
		p := w13Center(tt, "Blue")
		if p.X > 0 || p.Y > 0 {
			c := ui.Point{X: p.X, Y: p.Y}
			tt.MoveTo(c)
			tt.Frame()
			tt.Press(c, 0)
			tt.Frame()
		}
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w13HasFocused(tt) {
			h.t.Errorf("theme-and-utilities Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("selected-blue", "selected-blue", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if info := w13Access(h.t, tt, "Accent: Blue"); info.Bounds.W <= 0 {
			h.t.Errorf("theme-and-utilities Accent: Blue missing: %+v", info)
		}
		w13Readout(h.t, tt, mode+" / Blue / motion on")
	})
	w.run("", "hover-theme-switch", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Hover(tt, w13Access(h.t, tt, "Dark mode"))
	})
	w.run("", "pressed-theme-switch", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Press(tt, w13Access(h.t, tt, "Dark mode"))
	})
	// Reference harness reads extended appearance state with Peek(), so the
	// displayed labels/readout stay on the mount snapshot while the shared
	// appearance still drives ThemeSwitch checked/icon and button focus/hover.
	w.run("", "theme-switch-on", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Dark mode"))
		if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Dark mode"); !ok || info.Checked != (other == "dark") {
			h.t.Errorf("theme-and-utilities Dark mode checked after click: ok=%v %+v", ok, info)
		}
		w13Readout(h.t, tt, mode+" / Neutral / motion on")
	})
	w.run("", "next-accent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Accent: "))
		if info := w13Access(h.t, tt, "Accent: Neutral"); !info.Focused {
			h.t.Errorf("theme-and-utilities Accent button not focused after click: %+v", info)
		}
		w13Readout(h.t, tt, mode+" / Neutral / motion on")
	})
	w.run("", "keyboard-next-accent", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for i := 0; i < 2; i++ {
			tt.Key(0, ui.KeyTab)
			tt.Frame()
		}
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		if info := w13Access(h.t, tt, "Accent: Neutral"); !info.Focused {
			h.t.Errorf("theme-and-utilities keyboard Accent button not focused: %+v", info)
		}
		w13Readout(h.t, tt, mode+" / Neutral / motion on")
	})
	w.run("", "toggled-theme", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Theme: "))
		if info := w13Access(h.t, tt, "Theme: "+mode); !info.Focused {
			h.t.Errorf("theme-and-utilities Theme button not focused after click: %+v", info)
		}
		if info, ok := tt.AccessByRole(ui.RoleToggleButton, "Dark mode"); !ok || info.Checked != (other == "dark") {
			h.t.Errorf("theme-and-utilities Dark mode not synced after theme click: ok=%v %+v", ok, info)
		}
		w13Readout(h.t, tt, mode+" / Neutral / motion on")
	})
	w.run("", "toggled-motion", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Motion: "))
		if info := w13Access(h.t, tt, "Motion: full"); !info.Focused {
			h.t.Errorf("theme-and-utilities Motion button not focused after click: %+v", info)
		}
		w13Readout(h.t, tt, mode+" / Neutral / motion on")
	})
	w.motion("", "accent", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13AccessPrefixInfo(h.t, tt, "Accent: "))
	})
	w.motion("", "switch", nil, func(_ *mygotsx.Instance, tt *ui.Tester) {
		w13Click(h.t, tt, w13Access(h.t, tt, "Dark mode"))
	})
	return w.out
}

func (h *acceptHarness) deepBlocksAndChrome(theme string, dark bool) []deepCapture {
	w := newWave13Runner(h, theme, dark, "blocks-and-chrome")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Weekly deploys", "1,284", "+8.4%", "Across 14 clusters", "P99 latency", "18 ms", "-3.1%", "us-east-1 edge", "Default accent", "Neutral", "ConfirmFlow guard", "Built-in AlertDialog"} {
			if !w13HasText(tt, want) {
				h.t.Errorf("blocks-and-chrome missing %q; texts=%q", want, tt.Texts())
			}
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "PropertyList"); !ok {
			// PropertyList has no built-in label; assert the role exists.
			found := false
			for _, a := range tt.AccessAll() {
				if a.Role == ui.RoleGroup && a.Bounds.W > 0 {
					found = true
				}
			}
			if !found {
				h.t.Errorf("blocks-and-chrome missing PropertyList group; all=%+v", tt.AccessAll())
			}
		}
	})
	w.run("", "hover-stat-deploys", func(_ *mygotsx.Instance, tt *ui.Tester) {
		p := w13Center(tt, "Weekly deploys")
		if p.X > 0 || p.Y > 0 {
			tt.MoveTo(p)
			tt.Frame()
		}
	})
	w.run("", "pressed-stat-latency", func(_ *mygotsx.Instance, tt *ui.Tester) {
		p := w13Center(tt, "P99 latency")
		if p.X > 0 || p.Y > 0 {
			tt.MoveTo(p)
			tt.Frame()
			tt.Press(p, 0)
			tt.Frame()
		}
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
	})
	w.run("stat-only", "stat-only", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w13HasText(tt, "ConfirmFlow guard") {
			h.t.Errorf("blocks-and-chrome stat-only still shows property list; texts=%q", tt.Texts())
		}
	})
	w.run("list-only", "list-only", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w13HasText(tt, "Weekly deploys") {
			h.t.Errorf("blocks-and-chrome list-only still shows stat cards; texts=%q", tt.Texts())
		}
	})
	w.run("danger", "danger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w13HasText(tt, "-3.1%") {
			h.t.Errorf("blocks-and-chrome danger delta missing; texts=%q", tt.Texts())
		}
	})
	w.run("neutral", "neutral", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !w13HasText(tt, "0.0%") {
			h.t.Errorf("blocks-and-chrome neutral delta missing; texts=%q", tt.Texts())
		}
	})
	w.run("no-delta", "no-delta", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w13HasText(tt, "+8.4%") {
			h.t.Errorf("blocks-and-chrome no-delta still shows delta; texts=%q", tt.Texts())
		}
	})
	w.run("no-caption", "no-caption", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if w13HasText(tt, "Across 14 clusters") {
			h.t.Errorf("blocks-and-chrome no-caption still shows caption; texts=%q", tt.Texts())
		}
	})
	return w.out
}
