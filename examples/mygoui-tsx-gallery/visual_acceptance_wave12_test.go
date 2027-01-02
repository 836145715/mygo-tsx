package main

import (
	"fmt"
	"strings"
	"testing"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// --- Wave 12 UIArc Social & Media + Charts deep fixtures ---

func w12NameInfo(tt *ui.Tester, name string) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func w12RoleNameInfo(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	if info, ok := tt.AccessByRole(role, name); ok && info.Bounds.W > 0 && info.Bounds.H > 0 {
		return info
	}
	if info, ok := w12NameInfo(tt, name); ok {
		return info
	}
	t.Errorf("missing role=%v name=%q; all=%+v", role, name, tt.AccessAll())
	return ui.AccessInfo{}
}

func w12AnyName(tt *ui.Tester, name string) bool {
	_, ok := w12NameInfo(tt, name)
	return ok
}

func w12HasFocused(tt *ui.Tester) bool {
	for _, a := range tt.AccessAll() {
		if a.Focused {
			return true
		}
	}
	return false
}

func w12HoverName(t *testing.T, tt *ui.Tester, name string) bool {
	t.Helper()
	info, ok := w12NameInfo(tt, name)
	if !ok {
		t.Errorf("hover missing name %q; all=%+v", name, tt.AccessAll())
		return false
	}
	tt.MoveTo(info.Bounds.Center())
	tt.Frame()
	return true
}

func w12PressName(t *testing.T, tt *ui.Tester, name string) bool {
	t.Helper()
	info, ok := w12NameInfo(tt, name)
	if !ok {
		t.Errorf("press missing name %q; all=%+v", name, tt.AccessAll())
		return false
	}
	center := info.Bounds.Center()
	tt.MoveTo(center)
	tt.Frame()
	tt.Press(center, 0)
	return true
}

func w12ClickName(t *testing.T, tt *ui.Tester, name string) bool {
	t.Helper()
	info, ok := w12NameInfo(tt, name)
	if !ok {
		t.Errorf("click missing name %q; all=%+v", name, tt.AccessAll())
		return false
	}
	tt.MoveTo(info.Bounds.Center())
	tt.Frame()
	tt.ClickAt(info.Bounds.Center())
	tt.Frame()
	return true
}

func w12TextField(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	return w12RoleNameInfo(t, tt, ui.RoleTextField, name)
}

func w12TypeInto(t *testing.T, tt *ui.Tester, name, text string) bool {
	t.Helper()
	info := w12TextField(t, tt, name)
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		return false
	}
	tt.MoveTo(info.Bounds.Center())
	tt.Frame()
	tt.ClickAt(info.Bounds.Center())
	tt.Frame()
	tt.Type(text)
	tt.Frame()
	return true
}

func w12FindRect(t *testing.T, tt *ui.Tester, label string) ui.Rect {
	t.Helper()
	rect, ok := tt.Find(label)
	if !ok || rect.W <= 0 || rect.H <= 0 {
		t.Errorf("missing rect %q; texts=%q all=%+v", label, tt.Texts(), tt.AccessAll())
		return ui.Rect{}
	}
	return rect
}

func w12GridInfo(t *testing.T, tt *ui.Tester) ui.AccessInfo {
	t.Helper()
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleGrid && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return a
		}
	}
	t.Errorf("missing heatmap grid role; all=%+v", tt.AccessAll())
	return ui.AccessInfo{}
}

type wave12Runner struct {
	h     *acceptHarness
	t     *testing.T
	theme string
	dark  bool
	comp  string
	out   []deepCapture
}

func newWave12Runner(h *acceptHarness, theme string, dark bool, comp string) *wave12Runner {
	return &wave12Runner{h: h, t: h.t, theme: theme, dark: dark, comp: comp}
}

func (w *wave12Runner) add(tt *ui.Tester, state string) {
	w.out = append(w.out, deepCapture{Theme: w.theme, State: state, Snap: w.h.capture(tt, w.comp, w.theme, state)})
}

func (w *wave12Runner) run(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
	w.t.Helper()
	ins, tt := w.h.mount(deepPickProps(w.comp, w.dark, pick))
	settleAccept(tt)
	if prep != nil {
		prep(ins, tt)
		settleAccept(tt)
	}
	w.add(tt, state)
	w.h.close(ins, tt)
}

func (w *wave12Runner) runRaw(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
	w.t.Helper()
	ins, tt := w.h.mount(deepPickProps(w.comp, w.dark, pick))
	settleAccept(tt)
	if prep != nil {
		prep(ins, tt)
		tt.Frame()
	}
	w.add(tt, state)
	w.h.close(ins, tt)
}

func (w *wave12Runner) motion(pick, prefix string, trigger func(*mygotsx.Instance, *ui.Tester)) {
	w.t.Helper()
	ins, tt := w.h.mount(deepPickProps(w.comp, w.dark, pick))
	settleAccept(tt)
	runAcceptMotion(tt, prefix, func() { trigger(ins, tt) }, func(state string) { w.add(tt, state) })
	w.h.close(ins, tt)
}

func (h *acceptHarness) deepChatThread(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "chat-thread")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Session linked to workspace main") || !deepHasText(tt, "Sure! ScrollView.FollowEnd keeps the newest reply pinned while streaming updates arrive.") {
			h.t.Errorf("chat-thread default messages missing; texts=%q", tt.Texts())
		}
		send := w12RoleNameInfo(h.t, tt, ui.RoleButton, "Send message")
		if send.Disabled != true {
			h.t.Errorf("chat-thread Send should start disabled: %+v", send)
		}
		_ = w12TextField(h.t, tt, "Chat message")
	})
	w.run("", "hover-switch", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Simulate typing shimmer")
	})
	w.run("", "pressed-switch", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Simulate typing shimmer")
	})
	w.run("", "typing", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Simulate typing shimmer")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Copilot is thinking...") }, "chat typing shimmer")
		if sw, ok := tt.AccessByRole(ui.RoleSwitch, "Simulate typing shimmer"); !ok || !sw.Checked {
			h.t.Errorf("chat-thread typing switch not checked: ok=%v %+v", ok, sw)
		}
	})
	w.run("", "typing-off", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Simulate typing shimmer")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Copilot is thinking...") }, "chat typing on")
		w12ClickName(h.t, tt, "Simulate typing shimmer")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Copilot is thinking...") }, "chat typing off")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("chat-thread Tab did not focus a control; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-copy", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Copy message")
	})
	w.run("", "pressed-copy", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Copy message")
	})
	w.run("", "typed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12TypeInto(h.t, tt, "Chat message", "Check the new build")
		deepWait(h.t, tt, ins, func() bool {
			b, ok := tt.AccessByRole(ui.RoleButton, "Send message")
			return ok && !b.Disabled
		}, "chat Send enabled after typing")
	})
	w.run("", "sent", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12TypeInto(h.t, tt, "Chat message", "Check the new build")
		deepWait(h.t, tt, ins, func() bool {
			b, ok := tt.AccessByRole(ui.RoleButton, "Send message")
			return ok && !b.Disabled
		}, "chat Send enabled for sent")
		w12ClickName(h.t, tt, "Send message")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Check the new build") }, "chat sent message")
		if !deepHasText(tt, "Just now") {
			h.t.Errorf("chat-thread sent message missing timestamp; texts=%q", tt.Texts())
		}
	})
	w.run("", "keyboard-send", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12TypeInto(h.t, tt, "Chat message", "Check the new build")
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Check the new build") }, "chat keyboard send")
	})
	w.motion("", "typing", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Simulate typing shimmer")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Copilot is thinking...") }, "chat typing motion")
	})
	return w.out
}

func (h *acceptHarness) deepCommentThread(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "comment-thread")
	// Reference harness reaction/toggle labels: "React <emoji> <count>",
	// "Show 1 reply" and the composer label "Add a comment...".
	reactName := "React \U0001F44D 4"
	reactToggledName := "React \U0001F44D 3"
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Component Review") || !deepHasText(tt, "Maintainer") || !deepHasText(tt, "Nathan Brooks") {
			h.t.Errorf("comment-thread default content missing; texts=%q", tt.Texts())
		}
		if !w12AnyName(tt, reactName) {
			h.t.Errorf("comment-thread default reaction %q missing; all=%+v", reactName, tt.AccessAll())
		}
	})
	w.run("", "hover-react", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, reactName)
	})
	w.run("", "pressed-react", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, reactName)
	})
	w.run("", "react-toggled", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, reactName)
		deepWait(h.t, tt, ins, func() bool { return w12AnyName(tt, reactToggledName) }, "comment reaction toggled to 3")
	})
	w.run("", "replies-collapsed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Hide replies")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Nathan Brooks") }, "comment replies hidden")
		if !deepHasText(tt, "Show 1 reply") {
			h.t.Errorf("comment-thread collapsed toggle missing Show 1 reply text; texts=%q", tt.Texts())
		}
	})
	w.run("", "replies-restored", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Hide replies")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Nathan Brooks") }, "comment replies hidden for restore")
		w12ClickName(h.t, tt, "Show 1 reply")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Nathan Brooks") }, "comment replies restored")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("comment-thread Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "typed-comment", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12TypeInto(h.t, tt, "Add a comment...", "Looks great")
	})
	w.run("", "added-comment", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12TypeInto(h.t, tt, "Add a comment...", "Looks great")
		w12ClickName(h.t, tt, "Reply")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Looks great") }, "comment reply added")
	})
	w.run("", "hover-reply-toggle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Hide replies")
	})
	w.run("", "pressed-reply-toggle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Hide replies")
	})
	w.motion("", "collapse", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Hide replies")
	})
	w.motion("", "expand", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Hide replies")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Nathan Brooks") }, "comment replies hidden for expand motion")
		settleAccept(tt)
		w12ClickName(h.t, tt, "Show 1 reply")
	})
	return w.out
}

func (h *acceptHarness) deepNotificationCenter(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "notification-center")
	// Reference Popover exposes an unnamed RolePopup panel (not a named dialog).
	popupOpen := func(tt *ui.Tester) bool {
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RolePopup && a.Bounds.W > 0 && a.Bounds.H > 0 {
				return true
			}
		}
		return false
	}
	openPanel := func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Notifications")
		deepWait(h.t, tt, ins, func() bool { return popupOpen(tt) }, "notification panel open")
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := w12RoleNameInfo(h.t, tt, ui.RoleButton, "Notifications")
		if btn.Expanded {
			h.t.Errorf("notification trigger should start collapsed: %+v", btn)
		}
		if !deepHasText(tt, "2") {
			h.t.Errorf("notification default unread badge 2 missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Notifications")
	})
	w.run("", "pressed-trigger", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Notifications")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("notification Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		if !deepHasText(tt, "2 unread") || !deepHasText(tt, "Release v0.5.0 staged") || !deepHasText(tt, "WASM bundle ready") {
			h.t.Errorf("notification open content missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "open-hover-close", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12HoverName(h.t, tt, "Close notifications")
	})
	w.run("", "open-unread", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Unread")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "WASM bundle ready") }, "notification unread filter")
		if !deepHasText(tt, "Release v0.5.0 staged") {
			h.t.Errorf("notification unread filter hid unread item; texts=%q", tt.Texts())
		}
	})
	w.run("", "open-mark-read", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Mark read Release v0.5.0 staged")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "1 unread") }, "notification mark one read")
	})
	w.run("", "open-mark-all", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Mark all read")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "0 unread") }, "notification mark all read")
		if deepHasText(tt, "Mark all read") {
			h.t.Errorf("notification Mark all read should hide after all read")
		}
	})
	w.run("", "open-empty", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Mark all read")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "0 unread") }, "notification mark all read for empty")
		w12ClickName(h.t, tt, "Unread")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Nothing unread") }, "notification Nothing unread empty state")
		if !w12AnyName(tt, "View all") {
			h.t.Errorf("notification empty state missing View all; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "open-clear-read", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Mark all read")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "0 unread") }, "notification mark all read for clear")
		w12ClickName(h.t, tt, "Clear read")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "All clear") }, "notification All clear empty state")
	})
	w.run("", "open-dismiss", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Dismiss Olivia mentioned you")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Olivia mentioned you") && deepHasText(tt, "1 unread") }, "notification dismissed item")
	})
	w.run("", "open-added", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Add alert")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "3") }, "notification Add alert badge 3")
		openPanel(ins, tt)
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "New deploy queued") }, "notification added item visible")
		if !deepHasText(tt, "3 unread") {
			h.t.Errorf("notification added should show 3 unread; texts=%q", tt.Texts())
		}
	})
	w.run("", "closed-after-close", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		w12ClickName(h.t, tt, "Close notifications")
		deepWait(h.t, tt, ins, func() bool { return !popupOpen(tt) }, "notification panel closed")
	})
	// Reference harness triggers the open motion with the click alone (no wait),
	// so the 0ms motion frame samples the entry spring at the same tick.
	w.motion("", "open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Notifications")
	})
	w.motion("", "close", func(ins *mygotsx.Instance, tt *ui.Tester) {
		openPanel(ins, tt)
		settleAccept(tt)
		w12ClickName(h.t, tt, "Close notifications")
	})
	return w.out
}

func (h *acceptHarness) deepCarousel(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "carousel")
	// Reference harness uses role=tab dots named "Slide N of 4".
	dot := func(n int) string { return fmt.Sprintf("Slide %d of 4", n) }
	activeDot := func(tt *ui.Tester, n int) bool {
		for _, a := range tt.AccessAll() {
			if a.Name == dot(n) && a.Bounds.W > 0 && a.Selected {
				return true
			}
		}
		return false
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Oklab Tokens") || !deepHasText(tt, "Native TitleBar") {
			h.t.Errorf("carousel default slides missing; texts=%q", tt.Texts())
		}
		if !activeDot(tt, 1) {
			h.t.Errorf("carousel initial dot 1 should be selected; all=%+v", tt.AccessAll())
		}
		prev := w12RoleNameInfo(h.t, tt, ui.RoleButton, "Previous slide")
		if !prev.Disabled {
			h.t.Errorf("carousel Previous should be disabled at start: %+v", prev)
		}
	})
	w.run("", "hover-next", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Next slide")
	})
	w.run("", "pressed-next", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Next slide")
	})
	w.run("", "hover-dot2", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, dot(2))
	})
	w.run("", "pressed-dot2", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, dot(2))
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("carousel Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	// Reference harness captures keyboard-right through its settled run helper;
	// settle after the Right key so the smooth ScrollIntoView animation lands.
	w.run("", "keyboard-right", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
	})
	w.run("", "selected-slide2", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Next slide")
		deepWait(h.t, tt, ins, func() bool { return activeDot(tt, 2) }, "carousel slide 2 selected")
	})
	w.run("", "selected-slide3", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Next slide")
		deepWait(h.t, tt, ins, func() bool { return activeDot(tt, 2) }, "carousel slide 2 for slide 3")
		w12ClickName(h.t, tt, "Next slide")
		deepWait(h.t, tt, ins, func() bool { return activeDot(tt, 3) }, "carousel slide 3 selected")
	})
	w.run("", "selected-last", func(ins *mygotsx.Instance, tt *ui.Tester) {
		for i := 0; i < 3; i++ {
			w12ClickName(h.t, tt, "Next slide")
			deepWait(h.t, tt, ins, func() bool { return activeDot(tt, i+2) }, fmt.Sprintf("carousel slide %d selected", i+2))
		}
		next := w12RoleNameInfo(h.t, tt, ui.RoleButton, "Next slide")
		if !next.Disabled {
			h.t.Errorf("carousel Next should be disabled at last slide: %+v", next)
		}
	})
	w.motion("", "slide", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Next slide")
	})
	w.motion("", "dot", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, dot(3))
	})
	return w.out
}

func (h *acceptHarness) deepImageCompare(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "image-compare")
	handle := func(t *testing.T, tt *ui.Tester) ui.AccessInfo {
		return w12RoleNameInfo(t, tt, ui.RoleSlider, "Before and after comparison")
	}
	waitReadout := func(ins *mygotsx.Instance, tt *ui.Tester, want string) {
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, want) }, "image-compare readout "+want)
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Daylight Surface") || !deepHasText(tt, "Midnight Surface") || !deepHasText(tt, "54%") {
			h.t.Errorf("image-compare default content missing; texts=%q", tt.Texts())
		}
		info := handle(h.t, tt)
		if info.Min != 0 || info.Max != 100 || info.Now != 54 {
			h.t.Errorf("image-compare default slider ARIA = %+v", info)
		}
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := handle(h.t, tt); !info.Focused {
			h.t.Errorf("image-compare Tab focus failed: %+v", info)
		}
	})
	w.run("", "pressed-handle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	w.run("", "dragging", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		center := info.Bounds.Center()
		if center.X > 0 {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Frame()
			tt.MoveTo(ui.Point{X: center.X + 80, Y: center.Y})
			tt.Frame()
			// Reference drag runs inside the Go UI loop and updates the divider
			// synchronously on the move; JS pointer-move delivery is async by
			// design, so wait for the held-drag position to apply before capture.
			waitReadout(ins, tt, "75%")
		}
	})
	w.run("", "dragged", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		center := info.Bounds.Center()
		if center.X > 0 {
			target := ui.Point{X: center.X - 80, Y: center.Y}
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Frame()
			tt.MoveTo(target)
			tt.Frame()
			tt.Release(target)
			tt.Frame()
			deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "54%") }, "image-compare drag changed readout")
		}
	})
	w.run("", "reset-50", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		center := info.Bounds.Center()
		if center.X > 0 {
			tt.ClickCount(center, 2)
			tt.Frame()
			waitReadout(ins, tt, "50%")
		}
	})
	w.run("", "keyboard-left", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		deepClickInfo(h.t, tt, info, "image-compare handle")
		tt.Key(0, ui.KeyLeft)
		tt.Frame()
		waitReadout(ins, tt, "53%")
	})
	w.run("", "keyboard-right", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		deepClickInfo(h.t, tt, info, "image-compare handle")
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		waitReadout(ins, tt, "55%")
	})
	w.run("", "keyboard-home", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		deepClickInfo(h.t, tt, info, "image-compare handle")
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		waitReadout(ins, tt, "0%")
	})
	w.run("", "keyboard-end", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		deepClickInfo(h.t, tt, info, "image-compare handle")
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		waitReadout(ins, tt, "100%")
	})
	w.motion("", "wipe", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := handle(h.t, tt)
		center := info.Bounds.Center()
		if center.X > 0 {
			target := ui.Point{X: center.X - 80, Y: center.Y}
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Frame()
			tt.MoveTo(target)
			tt.Frame()
			tt.Release(target)
			tt.Frame()
		}
	})
	return w.out
}

func (h *acceptHarness) deepExpandableCard(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "expandable-card")
	header := func(t *testing.T, tt *ui.Tester) ui.AccessInfo {
		return w12RoleNameInfo(t, tt, ui.RoleButton, "Edge Cluster Diagnostics")
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Edge Cluster Diagnostics") || !deepHasText(tt, "Active replicas") || !deepHasText(tt, "12 / 12") {
			h.t.Errorf("expandable-card default content missing; texts=%q", tt.Texts())
		}
		info := header(h.t, tt)
		if !info.Expanded {
			h.t.Errorf("expandable-card default should start expanded: %+v", info)
		}
	})
	w.run("collapsed", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if deepHasText(tt, "Active replicas") {
			h.t.Errorf("expandable-card collapsed should hide body; texts=%q", tt.Texts())
		}
		info := header(h.t, tt)
		if info.Expanded {
			h.t.Errorf("expandable-card collapsed header should not be expanded: %+v", info)
		}
	})
	w.run("", "hover-header", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Edge Cluster Diagnostics")
	})
	w.run("", "pressed-header", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Edge Cluster Diagnostics")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := header(h.t, tt); !info.Focused {
			h.t.Errorf("expandable-card Tab focus failed: %+v", info)
		}
	})
	w.run("collapsed", "expanded", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Edge Cluster Diagnostics")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Active replicas") }, "expandable-card expanded")
		if info := header(h.t, tt); !info.Expanded {
			h.t.Errorf("expandable-card expanded ARIA = %+v", info)
		}
	})
	w.run("", "closed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Edge Cluster Diagnostics")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Active replicas") }, "expandable-card body hidden")
	})
	w.run("collapsed", "keyboard-enter", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Active replicas") }, "expandable-card keyboard enter")
	})
	w.run("collapsed", "keyboard-space", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Active replicas") }, "expandable-card keyboard space")
	})
	// Reference harness captures escape-collapse through its settled run helper
	// (keyboard Tab, Escape, then settle), so capture the collapsed end state.
	w.run("", "escape-collapse", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		if deepHasText(tt, "Active replicas") {
			h.t.Errorf("expandable-card Escape should collapse open card; texts=%q", tt.Texts())
		}
	})
	w.run("", "close-button", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Close details")
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Active replicas") }, "expandable-card Close details")
	})
	w.motion("", "collapse", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Edge Cluster Diagnostics")
	})
	w.motion("collapsed", "expand", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Edge Cluster Diagnostics")
	})
	return w.out
}

func (h *acceptHarness) deepAnimatedCounter(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "animated-counter")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Monthly recurring", "Edge latency p50", "48,920", "18.4 ms"} {
			if !deepHasText(tt, want) && !strings.Contains(strings.Join(tt.Texts(), "|"), want) {
				h.t.Errorf("animated-counter default missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	w.run("zero", "zero", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "0") && !strings.Contains(strings.Join(tt.Texts(), "|"), "0") {
			h.t.Errorf("animated-counter zero state missing 0; texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-increment", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "+2,500")
	})
	w.run("", "pressed-increment", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "+2,500")
	})
	w.run("", "hover-reset", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Reset numbers")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("animated-counter Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "incremented", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "+2,500")
		deepWait(h.t, tt, ins, func() bool {
			joined := strings.Join(tt.Texts(), "|")
			return strings.Contains(joined, "51,420") && strings.Contains(joined, "16.7 ms")
		}, "animated-counter incremented")
	})
	w.run("", "reset", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "+2,500")
		deepWait(h.t, tt, ins, func() bool { return strings.Contains(strings.Join(tt.Texts(), "|"), "51,420") }, "animated-counter incremented for reset")
		w12ClickName(h.t, tt, "Reset numbers")
		deepWait(h.t, tt, ins, func() bool { return strings.Contains(strings.Join(tt.Texts(), "|"), "48,920") }, "animated-counter reset")
	})
	w.run("", "keyboard-enter", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12RoleNameInfo(h.t, tt, ui.RoleButton, "+2,500")
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return strings.Contains(strings.Join(tt.Texts(), "|"), "51,420") }, "animated-counter keyboard increment")
	})
	w.motion("", "count", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "+2,500")
	})
	return w.out
}

func (h *acceptHarness) deepTextShimmer(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "text-shimmer")
	// Reference refW12Run("default", nil) settles once. The continuous native
	// phase loop is time-sensitive, so assertions here must not take the
	// two-settle prep path used by interactive states.
	ins, tt := h.mount(deepPickProps("text-shimmer", dark, ""))
	settleAccept(tt)
	if !deepHasText(tt, "Synthesizing execution plan...") || !deepHasText(tt, "Indexing 110 documentation pages...") {
		h.t.Errorf("text-shimmer default content missing; texts=%q", tt.Texts())
	}
	sw := w12RoleNameInfo(h.t, tt, ui.RoleSwitch, "Shimmer active")
	if !sw.Checked {
		h.t.Errorf("text-shimmer switch should start active: %+v", sw)
	}
	w.add(tt, "default")
	h.close(ins, tt)
	w.run("", "inactive", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Shimmer active")
		if sw, ok := tt.AccessByRole(ui.RoleSwitch, "Shimmer active"); !ok || sw.Checked {
			h.t.Errorf("text-shimmer switch should be inactive: ok=%v %+v", ok, sw)
		}
		// The switch update crosses the JS bridge; wait for the removed
		// ColorEffect loop before capturing the inactive frame.
		waitGallery(h.t, tt, ins, func() bool { return !tt.Animating() }, "text-shimmer inactive loop removal")
	})
	w.run("", "hover-switch", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Shimmer active")
	})
	w.run("", "pressed-switch", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Shimmer active")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if sw, ok := tt.AccessByRole(ui.RoleSwitch, "Shimmer active"); !ok || !sw.Focused {
			h.t.Errorf("text-shimmer Tab focus failed: ok=%v %+v", ok, sw)
		}
	})
	w.run("", "keyboard-toggle", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		if sw, ok := tt.AccessByRole(ui.RoleSwitch, "Shimmer active"); !ok || sw.Checked {
			h.t.Errorf("text-shimmer Space toggle failed: ok=%v %+v", ok, sw)
		}
		waitGallery(h.t, tt, ins, func() bool { return !tt.Animating() }, "text-shimmer keyboard loop removal")
	})
	w.motion("", "shimmer", func(_ *mygotsx.Instance, tt *ui.Tester) {})
	return w.out
}

func (h *acceptHarness) deepTextReveal(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "text-reveal")
	checkWords := func(tt *ui.Tester) {
		if !deepHasText(tt, "Crafted") || !deepHasText(tt, "Oklab") || !deepHasText(tt, "Staggered word and line entrances") || !deepHasText(tt, "Settle immediately under ReduceMotion") {
			h.t.Errorf("text-reveal content missing; texts=%q", tt.Texts())
		}
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		checkWords(tt)
	})
	w.run("", "hover-replay", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Replay reveal")
	})
	w.run("", "pressed-replay", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Replay reveal")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("text-reveal Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "keyboard-replay", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		checkWords(tt)
	})
	w.run("", "replayed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Replay reveal")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Oklab") }, "text-reveal replayed")
		checkWords(tt)
	})
	w.motion("", "reveal", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Replay reveal")
	})
	return w.out
}

func (h *acceptHarness) deepTextMorph(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "text-morph")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		// Reference TextMorph renders one shared-glyph label, not per-word
		// token text nodes: the stage values are whole strings ("Save draft").
		if !deepHasText(tt, "Save draft") {
			h.t.Errorf("text-morph default label missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-cycle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Cycle label")
	})
	w.run("", "pressed-cycle", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Cycle label")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("text-morph Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "next-1", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Cycle label")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Deploying...") }, "text-morph Deploying")
	})
	w.run("", "next-2", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Cycle label")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Deploying...") }, "text-morph Deploying for next")
		w12ClickName(h.t, tt, "Cycle label")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Saved") }, "text-morph Saved")
	})
	w.run("", "next-3", func(ins *mygotsx.Instance, tt *ui.Tester) {
		for i := 0; i < 2; i++ {
			w12ClickName(h.t, tt, "Cycle label")
			tt.Frame()
		}
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Saved") }, "text-morph Saved for ready")
		w12ClickName(h.t, tt, "Cycle label")
		// Reference TextMorph keeps the phrase in a single Text node while
		// contentTransition morphs shared glyphs.
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Ready to ship") }, "text-morph Ready to ship")
	})
	w.run("", "wrap", func(ins *mygotsx.Instance, tt *ui.Tester) {
		for i := 0; i < 3; i++ {
			w12ClickName(h.t, tt, "Cycle label")
			tt.Frame()
		}
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Ready to ship") }, "text-morph Ready for wrap")
		w12ClickName(h.t, tt, "Cycle label")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Save draft") }, "text-morph wrapped")
	})
	w.run("", "keyboard-cycle", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Deploying...") }, "text-morph keyboard cycle")
	})
	w.motion("", "morph", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Cycle label")
	})
	return w.out
}

func (h *acceptHarness) deepSlotText(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "slot-text")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Workers") || !deepHasText(tt, "128") || !deepHasText(tt, "State") || !deepHasText(tt, "Queued") {
			h.t.Errorf("slot-text default content missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "hover-plus", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "+1 worker")
	})
	w.run("", "pressed-plus", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "+1 worker")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("slot-text Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "incremented", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "+1 worker")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "129") }, "slot-text incremented")
	})
	w.run("", "decremented", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "-1 worker")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "127") }, "slot-text decremented")
	})
	w.run("", "status-next", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Next status")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Building") }, "slot-text Building")
	})
	w.run("", "status-healthy", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Next status")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Building") }, "slot-text Building for Healthy")
		w12ClickName(h.t, tt, "Next status")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Healthy") }, "slot-text Healthy")
	})
	w.run("", "keyboard-plus", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "129") }, "slot-text keyboard increment")
	})
	w.motion("", "increment", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "+1 worker")
	})
	w.motion("", "status", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Next status")
	})
	return w.out
}

func (h *acceptHarness) deepLineChart(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "line-chart")
	// Reference harness targets the chart's labelled group ("Gateway Throughput")
	// for plot hover/click interactions (the plot has no legacy Svg label).
	focusPlot := func(ins *mygotsx.Instance, tt *ui.Tester) {
		rect := w12FindRect(h.t, tt, "Gateway Throughput")
		if rect.W > 0 {
			tt.MoveTo(rect.Center())
			tt.Frame()
			tt.ClickAt(rect.Center())
			tt.Frame()
		}
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Gateway Throughput") || !deepHasText(tt, "Last 7 days across global edge PoPs") || !deepHasText(tt, "Total traffic") || !deepHasText(tt, "Cache hits") {
			h.t.Errorf("line-chart default content missing; texts=%q", tt.Texts())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Gateway Throughput"); !ok {
			h.t.Errorf("line-chart group role missing; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-legend-cache", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Toggle Cache hits")
	})
	w.run("", "pressed-legend-cache", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Toggle Cache hits")
	})
	w.run("", "legend-hidden-cache", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Toggle Cache hits")
		deepWait(h.t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Toggle Cache hits")
			return ok && !info.Checked
		}, "line-chart cache series hidden")
	})
	w.run("", "hover-point", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Gateway Throughput")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Thu, May 8") }, "line-chart hover tooltip Thu")
	})
	// Reference keyboard selection after a pointer press updates the plot's
	// accessible name/description (TooltipWith stays dismissed until leave/re-enter),
	// so these states assert the dynamic plot label rather than a floating tooltip.
	w.run("", "keyboard-home", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusPlot(ins, tt)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			return tt.HasExactText("Mon, May 5: Total traffic 1,420 req/s · Cache hits 980 req/s")
		}, "line-chart keyboard Home plot label")
	})
	w.run("", "keyboard-right", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusPlot(ins, tt)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			return tt.HasExactText("Mon, May 5: Total traffic 1,420 req/s · Cache hits 980 req/s")
		}, "line-chart Home before Right")
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			return tt.HasExactText("Tue, May 6: Total traffic 1,860 req/s · Cache hits 1,240 req/s")
		}, "line-chart keyboard Right plot label")
	})
	w.run("", "keyboard-end", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusPlot(ins, tt)
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			return tt.HasExactText("Sun, May 11: Total traffic 2,950 req/s · Cache hits 2,290 req/s")
		}, "line-chart keyboard End plot label")
	})
	w.run("empty", "empty", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "No series data") {
			h.t.Errorf("line-chart empty state missing No series data; texts=%q", tt.Texts())
		}
	})
	w.motion("", "legend", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Toggle Cache hits")
	})
	return w.out
}

func (h *acceptHarness) deepBarChart(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "bar-chart")
	focusPlot := func(ins *mygotsx.Instance, tt *ui.Tester, label string) {
		rect := w12FindRect(h.t, tt, label)
		if rect.W > 0 {
			tt.MoveTo(rect.Center())
			tt.Frame()
			tt.ClickAt(rect.Center())
			tt.Frame()
		}
	}
	stacked := func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Stacked multi-series mode")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Cluster Spend") }, "bar-chart stacked mode")
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Focus Minutes") || !deepHasText(tt, "Weekly distribution with mean reference line") {
			h.t.Errorf("bar-chart default content missing; texts=%q", tt.Texts())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Focus Minutes"); !ok {
			h.t.Errorf("bar-chart group role missing; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-point", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Focus Minutes")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Thu") && deepHasText(tt, "86 min") }, "bar-chart hover tooltip Thu")
	})
	w.run("", "keyboard-nav", func(ins *mygotsx.Instance, tt *ui.Tester) {
		// Reference harness clicks the labelled card group ("Focus Minutes").
		focusPlot(ins, tt, "Focus Minutes")
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		// Reference keyboard selection after a press updates the plot's dynamic
		// accessible label (single-series format "Mon: 42 min") rather than opening
		// the dismissed floating tooltip.
		deepWait(h.t, tt, ins, func() bool { return tt.HasExactText("Mon: 42 min") }, "bar-chart keyboard Home plot label")
	})
	w.run("", "stacked", func(ins *mygotsx.Instance, tt *ui.Tester) {
		stacked(ins, tt)
		if !deepHasText(tt, "Compute") || !deepHasText(tt, "Storage") {
			h.t.Errorf("bar-chart stacked legend missing; texts=%q", tt.Texts())
		}
	})
	w.run("", "stacked-hover-legend-storage", func(ins *mygotsx.Instance, tt *ui.Tester) {
		stacked(ins, tt)
		w12HoverName(h.t, tt, "Toggle Storage")
	})
	w.run("", "stacked-pressed-legend-storage", func(ins *mygotsx.Instance, tt *ui.Tester) {
		stacked(ins, tt)
		w12PressName(h.t, tt, "Toggle Storage")
	})
	w.run("", "stacked-legend-hidden-storage", func(ins *mygotsx.Instance, tt *ui.Tester) {
		stacked(ins, tt)
		w12ClickName(h.t, tt, "Toggle Storage")
		deepWait(h.t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Toggle Storage")
			return ok && !info.Checked
		}, "bar-chart storage hidden")
	})
	w.run("", "stacked-keyboard-home", func(ins *mygotsx.Instance, tt *ui.Tester) {
		stacked(ins, tt)
		focusPlot(ins, tt, "Cluster Spend")
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			return tt.HasExactText("Q1: Compute 420 USD · Storage 180 USD")
		}, "bar-chart stacked keyboard Home plot label")
	})
	w.run("empty", "empty", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "No bar data") {
			h.t.Errorf("bar-chart empty state missing No bar data; texts=%q", tt.Texts())
		}
	})
	w.motion("", "stacked", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Stacked multi-series mode")
	})
	return w.out
}

func (h *acceptHarness) deepDonutChart(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "donut-chart")
	// Reference harness locates the ring by RoleImage ("Acquisition Channels"),
	// not the legacy Svg label.
	hoverSlice := func(_ *mygotsx.Instance, tt *ui.Tester) {
		ring := w12RoleNameInfo(h.t, tt, ui.RoleImage, "Acquisition Channels")
		if ring.Bounds.W > 0 {
			tt.MoveTo(ui.Point{X: ring.Bounds.X + ring.Bounds.W*0.9, Y: ring.Bounds.Center().Y})
			tt.Frame()
		}
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Acquisition Channels", "Sessions", "10,600", "Direct", "4,820", "45%"} {
			if !deepHasText(tt, want) && !strings.Contains(strings.Join(tt.Texts(), "|"), want) {
				h.t.Errorf("donut-chart default missing %q; texts=%q", want, tt.Texts())
			}
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Acquisition Channels"); !ok {
			h.t.Errorf("donut-chart group role missing; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-slice", func(ins *mygotsx.Instance, tt *ui.Tester) {
		hoverSlice(ins, tt)
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Sessions") && deepHasText(tt, "Direct") }, "donut hover center readout Direct")
	})
	w.run("", "selected-slice", func(ins *mygotsx.Instance, tt *ui.Tester) {
		hoverSlice(ins, tt)
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "Sessions") && deepHasText(tt, "Direct") }, "donut hover Direct for pin")
		ring := w12RoleNameInfo(h.t, tt, ui.RoleImage, "Acquisition Channels")
		if ring.Bounds.W > 0 {
			tt.ClickAt(ui.Point{X: ring.Bounds.X + ring.Bounds.W*0.9, Y: ring.Bounds.Center().Y})
			tt.Frame()
		}
		tt.MoveTo(ui.Point{X: 2, Y: 2})
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "Direct") }, "donut pinned slice readout")
	})
	w.run("", "hover-legend-social", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Social")
	})
	w.run("", "pressed-legend-social", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Social")
	})
	w.run("", "legend-hidden-social", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Social")
		deepWait(h.t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Social")
			return ok && !info.Checked
		}, "donut Social hidden")
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "9,650") }, "donut total after hiding Social")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("donut-chart Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("empty", "empty", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "No segments") {
			h.t.Errorf("donut-chart empty state missing No segments; texts=%q", tt.Texts())
		}
	})
	w.motion("", "legend", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Social")
	})
	return w.out
}

func (h *acceptHarness) deepSparkline(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "sparkline")
	// Reference harness focuses the sparkline by clicking its labelled plot
	// ("Requests trend"), which drives native TooltipBase's click-open path.
	focusRequest := func(tt *ui.Tester) {
		if err := tt.Click("Requests trend"); err != nil {
			h.t.Errorf("sparkline click Requests trend: %v", err)
		}
		tt.Frame()
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Requests / min", "12,480", "+14.2%", "Error rate", "0.14%", "-0.08%"} {
			if !deepHasText(tt, want) && !strings.Contains(strings.Join(tt.Texts(), "|"), want) {
				h.t.Errorf("sparkline default missing %q; texts=%q", want, tt.Texts())
			}
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Requests trend"); !ok {
			h.t.Errorf("sparkline group role missing; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-requests", func(ins *mygotsx.Instance, tt *ui.Tester) {
		rect := w12FindRect(h.t, tt, "Requests trend")
		if rect.W > 0 {
			tt.MoveTo(ui.Point{X: rect.X + rect.W - 1, Y: rect.Center().Y})
			tt.Frame()
			deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "52") }, "sparkline hover end point 52")
		}
	})
	w.run("", "hover-error", func(ins *mygotsx.Instance, tt *ui.Tester) {
		rect := w12FindRect(h.t, tt, "Error rate trend")
		if rect.W > 0 {
			tt.MoveTo(ui.Point{X: rect.X + rect.W - 1, Y: rect.Center().Y})
			tt.Frame()
			deepWait(h.t, tt, ins, func() bool {
				joined := strings.Join(tt.Texts(), "|")
				return strings.Contains(joined, "0.14") || strings.Contains(joined, "|0.1")
			}, "sparkline hover error end point tooltip")
		}
	})
	w.run("", "focus-requests", func(_ *mygotsx.Instance, tt *ui.Tester) {
		focusRequest(tt)
	})
	w.run("", "keyboard-next", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusRequest(tt)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "24") }, "sparkline keyboard next point 24")
	})
	w.run("", "keyboard-next2", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusRequest(tt)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "21") }, "sparkline keyboard second point 21")
	})
	w.run("", "keyboard-end", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusRequest(tt)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "52") }, "sparkline keyboard End 52")
	})
	w.run("", "keyboard-escape", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusRequest(tt)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return deepHasText(tt, "52") }, "sparkline End before Escape")
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool { return !deepHasText(tt, "52") }, "sparkline Escape clears scrub")
	})
	w.motion("", "scrub", func(ins *mygotsx.Instance, tt *ui.Tester) {
		rect := w12FindRect(h.t, tt, "Requests trend")
		if rect.W > 0 {
			tt.MoveTo(ui.Point{X: rect.X + rect.W - 1, Y: rect.Center().Y})
			tt.Frame()
		}
	})
	return w.out
}

func (h *acceptHarness) deepGauge(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "gauge")
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Cluster Load", "16 cores allocated", "Memory Quota", "Semicircle mode", "Healthy", "64", "84"} {
			if !deepHasText(tt, want) && !strings.Contains(strings.Join(tt.Texts(), "|"), want) {
				h.t.Errorf("gauge default missing %q; texts=%q", want, tt.Texts())
			}
		}
		// Reference gauge progressbar has no explicit label and is named from its
		// centered text children ("64 % Healthy").
		if _, ok := tt.AccessByRole(ui.RoleProgress, "64 % Healthy"); !ok {
			h.t.Errorf("gauge progressbar 64 %% Healthy missing; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "hover-38", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "38%")
	})
	w.run("", "pressed-38", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "38%")
	})
	w.run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !w12HasFocused(tt) {
			h.t.Errorf("gauge Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	w.run("", "value-38", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "38%")
		deepWait(h.t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleProgress, "38 % Healthy")
			return ok
		}, "gauge value 38")
		if info, ok := tt.AccessByRole(ui.RoleProgress, "38 % Healthy"); !ok || info.Now < 30 || info.Now > 46 {
			h.t.Errorf("gauge value 38 progressbar ARIA = ok=%v %+v", ok, info)
		}
	})
	w.run("", "value-76", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "76%")
		deepWait(h.t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleProgress, "76 % Elevated")
			return ok
		}, "gauge value 76 Elevated")
	})
	w.run("", "value-94", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "94%")
		deepWait(h.t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleProgress, "94 % Critical")
			return ok
		}, "gauge value 94 Critical")
	})
	w.run("", "keyboard-select", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleProgress, "38 % Healthy")
			return ok
		}, "gauge keyboard select 38")
		if info, ok := tt.AccessByRole(ui.RoleProgress, "38 % Healthy"); !ok || info.Now < 30 || info.Now > 46 {
			h.t.Errorf("gauge keyboard progressbar ARIA = ok=%v %+v", ok, info)
		}
	})
	w.motion("", "sweep", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "76%")
	})
	return w.out
}

func (h *acceptHarness) deepActivityHeatmap(theme string, dark bool) []deepCapture {
	w := newWave12Runner(h, theme, dark, "activity-heatmap")
	hoverCell := func(ins *mygotsx.Instance, tt *ui.Tester) bool {
		grid := w12GridInfo(h.t, tt)
		if grid.Bounds.W <= 0 || grid.Bounds.H <= 0 {
			return false
		}
		tt.MoveTo(ui.Point{X: grid.Bounds.X + 6, Y: grid.Bounds.Y + 6})
		tt.Frame()
		deepWait(h.t, tt, ins, func() bool {
			return strings.Contains(strings.Join(tt.Texts(), "|"), "Jan 5, 2025")
		}, "heatmap hover first cell tooltip")
		return true
	}
	w.run("", "default", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Workspace Activity") {
			h.t.Errorf("activity-heatmap default title missing; texts=%q", tt.Texts())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Workspace Activity"); !ok {
			h.t.Errorf("activity-heatmap group role missing; all=%+v", tt.AccessAll())
		}
		_ = w12GridInfo(h.t, tt)
	})
	w.run("", "hover-cell", func(ins *mygotsx.Instance, tt *ui.Tester) {
		hoverCell(ins, tt)
	})
	w.run("", "hover-legend-level4", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12HoverName(h.t, tt, "Activity level 4")
	})
	w.run("", "pressed-legend-level4", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12PressName(h.t, tt, "Activity level 4")
	})
	w.run("", "pinned-level4", func(ins *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Activity level 4")
		deepWait(h.t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleButton, "Activity level 4")
			return ok && info.Checked
		}, "heatmap legend level 4 pinned")
	})
	w.run("", "keyboard-right", func(ins *mygotsx.Instance, tt *ui.Tester) {
		grid := w12GridInfo(h.t, tt)
		if grid.Bounds.W > 0 {
			if err := tt.Focus(grid.Name); err != nil {
				h.t.Errorf("heatmap focus grid %q: %v", grid.Name, err)
			}
			tt.Frame()
			tt.Key(0, ui.KeyRight)
			tt.Frame()
			deepWait(h.t, tt, ins, func() bool { return strings.Contains(strings.Join(tt.Texts(), "|"), "Jun 21, 2025") }, "heatmap keyboard right last cell")
		}
	})
	w.run("selected-cell", "selected-cell", func(_ *mygotsx.Instance, tt *ui.Tester) {
		_ = w12GridInfo(h.t, tt)
	})
	w.run("", "keyboard-escape", func(ins *mygotsx.Instance, tt *ui.Tester) {
		grid := w12GridInfo(h.t, tt)
		if grid.Bounds.W > 0 {
			if err := tt.Focus(grid.Name); err != nil {
				h.t.Errorf("heatmap focus grid %q: %v", grid.Name, err)
			}
			tt.Frame()
			tt.Key(0, ui.KeyRight)
			tt.Frame()
			tt.Key(0, ui.KeyEscape)
			tt.Frame()
			deepWait(h.t, tt, ins, func() bool { return !strings.Contains(strings.Join(tt.Texts(), "|"), "Jun 21, 2025") }, "heatmap Escape clears hover")
		}
	})
	w.run("empty", "empty", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "No activity data") {
			h.t.Errorf("activity-heatmap empty state missing No activity data; texts=%q", tt.Texts())
		}
	})
	w.motion("", "select", func(_ *mygotsx.Instance, tt *ui.Tester) {
		w12ClickName(h.t, tt, "Activity level 4")
	})
	return w.out
}
