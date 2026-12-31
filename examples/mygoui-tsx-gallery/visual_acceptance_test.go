package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/visualaccept"
)

// Tier L3 (deep) acceptance: opt-in via MYGO_TSX_ACCEPT_DEEP=switch,slider
// (or "all"). It captures only key states (default + hover/focus/active as
// relevant) plus one mid motion frame and the final frame, composes them into
// one contact sheet per component, compares against the external deep
// reference baseline when MYGO_TSX_ACCEPT_BASELINE is set, and writes
// side-by-side images only for failures. Tier L1 (batch) is the default and
// Tier L2 structural assertions run without screenshots.

const acceptSettle = 1200 * time.Millisecond

type acceptHarness struct {
	t        *testing.T
	uiPath   string
	outRoot  string
	baseline string
	th       visualaccept.Thresholds
	report   *visualaccept.Report
}

func newAcceptHarness(t *testing.T) *acceptHarness {
	t.Helper()
	uiPath := buildExampleUI(t, "accept.tsx", "accept.js", "MYGO_TSX_ACCEPT_UI")
	outRoot := os.Getenv("MYGO_TSX_ACCEPT_OUT")
	if outRoot == "" {
		outRoot = t.TempDir()
	}
	baseline := os.Getenv("MYGO_TSX_ACCEPT_BASELINE")
	return &acceptHarness{
		t:        t,
		uiPath:   uiPath,
		outRoot:  outRoot,
		baseline: baseline,
		th:       visualaccept.StrictThresholds(),
		report: &visualaccept.Report{
			Schema: visualaccept.Schema, Mode: "deep",
			Baseline: baseline, Out: outRoot, Thresholds: visualaccept.StrictThresholds(),
		},
	}
}

func (h *acceptHarness) mount(props map[string]any) (*mygotsx.Instance, *ui.Tester) {
	h.t.Helper()
	src, err := mygotsx.FromFile(h.uiPath)
	if err != nil {
		h.t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "accept-deep", Props: props})
	if err != nil {
		h.t.Fatalf("Load accept fixture: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 420, 160)
	h.t.Cleanup(func() { tt.Close() })
	component := fmt.Sprint(props["component"])
	waitGallery(h.t, tt, ins, func() bool {
		switch component {
		case "switch":
			_, ok := tt.AccessByRole(ui.RoleSwitch, "Accept switch")
			return ok
		case "button":
			_, ok := tt.AccessByRole(ui.RoleButton, "Accept button")
			return ok
		case "checkbox":
			_, ok := tt.AccessByRole(ui.RoleCheckBox, "Accept checkbox")
			return ok
		case "toggle":
			_, ok := tt.AccessByRole(ui.RoleToggleButton, "Accept toggle")
			return ok
		case "radiogroup":
			_, ok := tt.AccessByRole(ui.RoleRadioGroup, "Accept radio group")
			return ok
		default:
			_, ok := tt.AccessByRole(ui.RoleSlider, "Accept slider")
			return ok
		}
	}, "accept "+component+" mount")
	tt.Frame()
	tt.Frame()
	return ins, tt
}

func settleAccept(tt *ui.Tester) {
	tt.Frame()
	tt.Advance(acceptSettle)
	tt.Frame()
	tt.Frame()
}

func waitAcceptText(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, want string) {
	t.Helper()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText(want) }, "accept text "+want)
}

func requireAccess(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("missing access role=%v name=%q; all=%+v", role, name, tt.AccessAll())
	}
	return info
}

func (h *acceptHarness) capture(tt *ui.Tester, component, theme, state string) visualaccept.Snapshot {
	h.t.Helper()
	tt.Frame()
	// Deep mode keeps captures in memory and writes only the per-component
	// contact sheet plus side-by-side images for failed baseline comparisons.
	return visualaccept.Capture(tt, component, theme, state)
}

func (h *acceptHarness) close(ins *mygotsx.Instance, tt *ui.Tester) {
	h.t.Helper()
	closeLabPage(h.t, ins, tt)
}

func runAcceptMotion(tt *ui.Tester, prefix string, trigger func(), add func(state string)) {
	trigger()
	tt.Frame()
	for i, tick := range visualaccept.MotionTicks {
		if i > 0 {
			visualaccept.Step(tt, tick.After-visualaccept.MotionTicks[i-1].After)
		}
		add(visualaccept.MotionState(prefix, tick.Label))
	}
}

type deepCapture struct {
	Theme string
	State string
	Snap  visualaccept.Snapshot
}

func (h *acceptHarness) compareDeep(component string, captures []deepCapture) {
	h.t.Helper()
	var failures []visualaccept.Comparison
	for _, c := range captures {
		if h.baseline == "" {
			continue
		}
		if !visualaccept.Exists(h.baseline, "ref", component, c.Theme, c.State) {
			cmp := visualaccept.Comparison{
				Component: component, Theme: c.Theme, State: c.State,
				ARIAEqual: false, Reasons: []string{"missing reference deep baseline snapshot"},
			}
			h.report.Comparisons = append(h.report.Comparisons, cmp)
			failures = append(failures, cmp)
			continue
		}
		ref, err := visualaccept.Load(h.baseline, "ref", component, c.Theme, c.State)
		if err != nil {
			h.t.Fatalf("load deep reference %s/%s/%s: %v", component, c.Theme, c.State, err)
		}
		cmp := visualaccept.Compare(ref, c.Snap, h.th)
		cmp.RefFile = filepath.Join("ref", c.Theme, ref.Meta.File)
		cmp.OursFile = filepath.Join("sheets", component+"-contact.png")
		if !cmp.Pass {
			rel := filepath.Join("failures", "deep", c.Theme, fmt.Sprintf("%s-%s-%s-compare.png", component, c.Theme, c.State))
			if err := visualaccept.WriteSideBySide(filepath.Join(h.outRoot, rel), ref.Image, c.Snap.Image); err != nil {
				h.t.Fatalf("write failure compare %s/%s/%s: %v", component, c.Theme, c.State, err)
			}
			cmp.CompareFile = rel
			failures = append(failures, cmp)
			h.t.Logf("deep mismatch %s/%s/%s: %v", component, c.Theme, c.State, cmp.Reasons)
		}
		h.report.Comparisons = append(h.report.Comparisons, cmp)
	}
	for _, f := range failures {
		h.t.Errorf("deep acceptance mismatch %s/%s/%s: %v", f.Component, f.Theme, f.State, f.Reasons)
	}
}

func (h *acceptHarness) finishDeep() {
	h.t.Helper()
	rep := *h.report
	sort.Slice(rep.Comparisons, func(i, j int) bool {
		a, b := rep.Comparisons[i], rep.Comparisons[j]
		if a.Component != b.Component {
			return a.Component < b.Component
		}
		if a.Theme != b.Theme {
			return a.Theme < b.Theme
		}
		return a.State < b.State
	})
	rep.Summary.Total = len(rep.Comparisons)
	for _, c := range rep.Comparisons {
		if c.Pass {
			rep.Summary.Passed++
		} else {
			rep.Summary.Failed++
		}
	}
	if err := visualaccept.WriteReport(h.outRoot, rep); err != nil {
		h.t.Fatalf("write deep report: %v", err)
	}
	h.t.Logf("deep acceptance evidence: %s (comparisons=%d passed=%d failed=%d; sheets=sheets/<component>-contact.png)",
		h.outRoot, rep.Summary.Total, rep.Summary.Passed, rep.Summary.Failed)
}

func (h *acceptHarness) deepSwitch(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "switch", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "switch", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		snap := h.capture(tt, "switch", theme, state)
		out = append(out, deepCapture{Theme: theme, State: state, Snap: snap})
	}
	motion := func(tt *ui.Tester, prefix string, trigger func()) {
		trigger()
		tt.Frame()
		for i, tick := range visualaccept.MotionTicks {
			if i > 0 {
				visualaccept.Step(tt, tick.After-visualaccept.MotionTicks[i-1].After)
			}
			add(tt, visualaccept.MotionState(prefix, tick.Label))
		}
	}

	// default (checked on)
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		if !info.Checked || info.Disabled || !info.Focusable {
			t.Errorf("switch default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	// hover (off; reference only changes track on hover while off)
	{
		ins, tt := h.mount(extra("initial", "off"))
		waitAcceptText(t, tt, ins, "switch: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		tt.MoveTo(ui.Point{X: info.Bounds.X + 21, Y: info.Bounds.Center().Y})
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	// active/pressed
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	// focus-visible
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); !info.Focused {
			t.Errorf("switch Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	// disabled
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); !info.Disabled {
			t.Errorf("switch disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	// checked-off
	{
		ins, tt := h.mount(extra("initial", "off"))
		waitAcceptText(t, tt, ins, "switch: off")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); info.Checked {
			t.Errorf("checked-off switch ARIA = %+v", info)
		}
		add(tt, "checked-off")
		h.close(ins, tt)
	}
	// keyboard Enter/Space toggle
	for _, k := range []struct {
		state string
		key   ui.Key
	}{{"keyboard-space", ui.KeySpace}, {"keyboard-enter", ui.KeyEnter}} {
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); !info.Focused {
			t.Errorf("switch Tab focus failed before %s: %+v", k.state, info)
		}
		tt.Key(0, k.key)
		tt.Frame()
		waitAcceptText(t, tt, ins, "switch: off")
		if info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); info.Checked {
			t.Errorf("switch %s did not toggle off: %+v", k.state, info)
		}
		settleAccept(tt)
		add(tt, k.state)
		h.close(ins, tt)
	}
	// toggle spring: 0/50/100/200/300ms + settled end frame.
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		center := info.Bounds.Center()
		motion(tt, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "switch: off")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		})
		if tt.Animating() {
			t.Errorf("switch toggle still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSlider(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "slider", "dark": dark, "value": 50}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "slider", "dark": dark, "value": 50}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		snap := h.capture(tt, "slider", theme, state)
		out = append(out, deepCapture{Theme: theme, State: state, Snap: snap})
	}
	motion := func(tt *ui.Tester, prefix string, trigger func()) {
		trigger()
		tt.Frame()
		for i, tick := range visualaccept.MotionTicks {
			if i > 0 {
				visualaccept.Step(tt, tick.After-visualaccept.MotionTicks[i-1].After)
			}
			add(tt, visualaccept.MotionState(prefix, tick.Label))
		}
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		if info.Min != 0 || info.Max != 100 || info.Now != 50 || info.Step != 1 || info.Disabled || !info.Focusable {
			t.Errorf("slider default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); after.Now < 48 || after.Now > 52 {
			t.Errorf("slider press at center changed value: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); !info.Focused {
			t.Errorf("slider Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	// disabled
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); !info.Disabled {
			t.Errorf("slider disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	// keyboard path: Tab -> End -> Home -> Right -> End, then settle.
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); !info.Focused {
			t.Errorf("slider Tab focus failed: %+v", info)
		}
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 100")
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 100 {
			t.Errorf("slider End = %+v", info)
		}
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 0")
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 0 {
			t.Errorf("slider Home = %+v", info)
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 1")
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 1 {
			t.Errorf("slider Right = %+v", info)
		}
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 100")
		settleAccept(tt)
		add(tt, "keyboard-end")
		h.close(ins, tt)
	}
	// hover lift spring: 0/50/100/200/300ms + settled end frame.
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		motion(tt, "hover-lift", func() {
			tt.MoveTo(info.Bounds.Center())
		})
		if tt.Animating() {
			t.Errorf("slider hover-lift still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	// value jump: reference snaps the thumb immediately (no position tween),
	// while the fixed sample frames still record the settled state.
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		motion(tt, "value-jump", func() {
			tt.Key(0, ui.KeyEnd)
			tt.Frame()
			waitAcceptText(t, tt, ins, "value: 100")
		})
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 100 {
			t.Errorf("slider End did not jump to 100: %+v", info)
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepButton(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "button", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "button", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "button", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleButton, "Accept button")
		if info.Disabled || !info.Focusable {
			t.Errorf("button default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleButton, "Accept button")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleButton, "Accept button")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleButton, "Accept button"); !info.Focused {
			t.Errorf("button Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleButton, "Accept button"); !info.Disabled {
			t.Errorf("button disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	// Press and release springs: 0/50/100/200/300ms + settled end frame each.
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleButton, "Accept button")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		runAcceptMotion(tt, "press", func() { tt.Press(center, 0) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("button press still animating at 1200ms")
		}
		runAcceptMotion(tt, "release", func() { tt.Release(center) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("button release still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCheckbox(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "checkbox", "dark": dark, "initial": "off"}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "checkbox", "dark": dark, "initial": "off"}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "checkbox", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox")
		if info.Checked || info.Disabled || !info.Focusable {
			t.Errorf("checkbox default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox"); !info.Focused {
			t.Errorf("checkbox Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox"); !info.Disabled {
			t.Errorf("checkbox disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(map[string]any{"component": "checkbox", "dark": dark})
		waitAcceptText(t, tt, ins, "checkbox: on")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox"); !info.Checked {
			t.Errorf("checkbox checked ARIA = %+v", info)
		}
		add(tt, "checked")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox"); !info.Focused {
			t.Errorf("checkbox Tab focus failed before Space: %+v", info)
		}
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitAcceptText(t, tt, ins, "checkbox: on")
		if info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox"); !info.Checked {
			t.Errorf("checkbox Space did not check: %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-space")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "checkbox: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleCheckBox, "Accept checkbox")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "checkbox: on")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("checkbox toggle still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepToggle(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "toggle", "dark": dark, "initial": "off"}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "toggle", "dark": dark, "initial": "off"}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "toggle", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle")
		if info.Checked || info.Disabled || !info.Focusable {
			t.Errorf("toggle default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle"); !info.Focused {
			t.Errorf("toggle Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle"); !info.Disabled {
			t.Errorf("toggle disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(map[string]any{"component": "toggle", "dark": dark})
		waitAcceptText(t, tt, ins, "toggle: on")
		settleAccept(tt)
		if info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle"); !info.Checked {
			t.Errorf("toggle checked ARIA = %+v", info)
		}
		add(tt, "checked")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle"); !info.Focused {
			t.Errorf("toggle Tab focus failed before Space: %+v", info)
		}
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitAcceptText(t, tt, ins, "toggle: on")
		if info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle"); !info.Checked {
			t.Errorf("toggle Space did not check: %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-space")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "toggle: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleToggleButton, "Accept toggle")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "toggle: on")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("toggle toggle still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepRadioGroup(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "radiogroup", "dark": dark, "selected": "alpha"}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "radiogroup", "dark": dark, "selected": "alpha"}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "radiogroup", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		alpha := requireAccess(t, tt, ui.RoleRadio, "Alpha")
		beta := requireAccess(t, tt, ui.RoleRadio, "Beta")
		if !alpha.Checked || beta.Checked || !alpha.Focusable || alpha.Disabled {
			t.Errorf("radio default ARIA alpha=%+v beta=%+v", alpha, beta)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		beta := requireAccess(t, tt, ui.RoleRadio, "Beta")
		tt.MoveTo(beta.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		beta := requireAccess(t, tt, ui.RoleRadio, "Beta")
		center := beta.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := requireAccess(t, tt, ui.RoleRadio, "Alpha"); !after.Checked {
			t.Errorf("radio press should keep Alpha checked: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleRadio, "Alpha"); !info.Focused {
			t.Errorf("radio Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		alpha := requireAccess(t, tt, ui.RoleRadio, "Alpha")
		beta := requireAccess(t, tt, ui.RoleRadio, "Beta")
		if !alpha.Disabled && !beta.Disabled {
			t.Errorf("radio disabled ARIA alpha=%+v beta=%+v", alpha, beta)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(map[string]any{"component": "radiogroup", "dark": dark, "selected": "beta"})
		waitAcceptText(t, tt, ins, "radio: beta")
		settleAccept(tt)
		beta := requireAccess(t, tt, ui.RoleRadio, "Beta")
		if !beta.Checked || !beta.Focusable {
			t.Errorf("radio selected-beta ARIA = %+v", beta)
		}
		add(tt, "selected-beta")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleRadio, "Alpha"); !info.Focused {
			t.Errorf("radio Tab focus failed before Right: %+v", info)
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		waitAcceptText(t, tt, ins, "radio: beta")
		if info := requireAccess(t, tt, ui.RoleRadio, "Beta"); !info.Checked {
			t.Errorf("radio Right did not select Beta: %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-right")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "radio: alpha")
		settleAccept(tt)
		beta := requireAccess(t, tt, ui.RoleRadio, "Beta")
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(beta.Bounds.Center())
			// waitAcceptText supplies the trigger frame (matching the reference's
			// single tt.Frame after ClickAt) while waiting for the JS change event.
			waitAcceptText(t, tt, ins, "radio: beta")
			if info := requireAccess(t, tt, ui.RoleRadio, "Beta"); !info.Checked {
				t.Errorf("radio click did not select Beta: %+v", info)
			}
			tt.Frame()
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("radio select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

var deepSupportedComponents = []string{"switch", "slider", "button", "checkbox", "radiogroup", "toggle"}

func deepComponents(t *testing.T) []string {
	t.Helper()
	raw := strings.TrimSpace(os.Getenv("MYGO_TSX_ACCEPT_DEEP"))
	if raw == "" {
		t.Skip("set MYGO_TSX_ACCEPT_DEEP=switch,slider,button,checkbox,radiogroup,toggle (or all) to run Tier L3 deep contact-sheet acceptance")
	}
	if raw == "1" || strings.EqualFold(raw, "all") {
		return append([]string(nil), deepSupportedComponents...)
	}
	supported := map[string]bool{}
	for _, c := range deepSupportedComponents {
		supported[c] = true
	}
	var out []string
	for _, c := range strings.Split(raw, ",") {
		c = strings.ToLower(strings.TrimSpace(c))
		if c == "" {
			continue
		}
		if !supported[c] {
			t.Fatalf("unknown deep acceptance component %q (supported: %s)", c, strings.Join(deepSupportedComponents, ", "))
		}
		out = append(out, c)
	}
	if len(out) == 0 {
		t.Skip("MYGO_TSX_ACCEPT_DEEP selected no components")
	}
	return out
}

func TestVisualAcceptanceDeep(t *testing.T) {
	components := deepComponents(t)
	h := newAcceptHarness(t)
	for _, component := range components {
		var tiles []visualaccept.ContactTile
		var captures []deepCapture
		for _, theme := range []string{"light", "dark"} {
			dark := theme == "dark"
			var themeCaptures []deepCapture
			switch component {
			case "switch":
				themeCaptures = h.deepSwitch(theme, dark)
			case "slider":
				themeCaptures = h.deepSlider(theme, dark)
			case "button":
				themeCaptures = h.deepButton(theme, dark)
			case "checkbox":
				themeCaptures = h.deepCheckbox(theme, dark)
			case "toggle":
				themeCaptures = h.deepToggle(theme, dark)
			case "radiogroup":
				themeCaptures = h.deepRadioGroup(theme, dark)
			}
			for _, c := range themeCaptures {
				captures = append(captures, c)
				tiles = append(tiles, visualaccept.ContactTile{Label: c.Theme + "/" + c.State, Image: c.Snap.Image})
			}
		}
		sheet, err := visualaccept.ComposeContactSheet(component, tiles, 4)
		if err != nil {
			t.Fatalf("compose contact sheet %s: %v", component, err)
		}
		sheetPath, err := visualaccept.SaveContactSheet(h.outRoot, sheet)
		if err != nil {
			t.Fatalf("save contact sheet %s: %v", component, err)
		}
		t.Logf("contact sheet %s: %s", component, sheetPath)
		h.compareDeep(component, captures)
		// State-distinctness and motion gates across the full captured matrix.
		byState := map[string]visualaccept.Snapshot{}
		for _, c := range captures {
			byState[c.Theme+"/"+c.State] = c.Snap
		}
		statePairs := map[string][][2]string{
			"switch": {
				{"checked-off", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "checked-off"}, {"hover", "pressed"},
			},
			"slider": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"hover", "pressed"},
			},
			"button": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"hover", "pressed"},
			},
			"checkbox": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "checked"}, {"hover", "pressed"},
			},
			"toggle": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "checked"}, {"hover", "pressed"},
			},
			"radiogroup": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected-beta"}, {"hover", "pressed"},
			},
		}
		motions := map[string][]struct {
			prefix  string
			animate bool
		}{
			"switch":     {{prefix: "toggle", animate: true}},
			"slider":     {{prefix: "hover-lift", animate: true}, {prefix: "value-jump", animate: false}},
			"button":     {{prefix: "press", animate: true}, {prefix: "release", animate: true}},
			"checkbox":   {{prefix: "toggle", animate: true}},
			"toggle":     {{prefix: "toggle", animate: true}},
			"radiogroup": {{prefix: "select", animate: true}},
		}
		for _, theme := range []string{"light", "dark"} {
			for _, pair := range statePairs[component] {
				g := visualaccept.StateDistinctGate(
					fmt.Sprintf("state:%s:%s:%s!=%s", component, theme, pair[1], pair[0]),
					byState[theme+"/"+pair[0]], byState[theme+"/"+pair[1]])
				h.report.Gates = append(h.report.Gates, g)
				if !g.Pass {
					t.Errorf("deep state gate failed: %s (%s)", g.Name, g.Detail)
				}
			}
			for _, m := range motions[component] {
				frames := map[string]visualaccept.Snapshot{}
				for _, tick := range visualaccept.MotionTicks {
					state := visualaccept.MotionState(m.prefix, tick.Label)
					frames[state] = byState[theme+"/"+state]
				}
				g, res := visualaccept.MotionGate(component, theme, m.prefix, frames, m.animate)
				h.report.Motions = append(h.report.Motions, res)
				h.report.Gates = append(h.report.Gates, g)
				if !g.Pass {
					t.Errorf("deep motion gate failed: %s (%s)", g.Name, g.Detail)
				}
			}
		}
	}
	h.finishDeep()
}
