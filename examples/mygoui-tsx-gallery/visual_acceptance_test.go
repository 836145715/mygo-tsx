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
	// one mid motion frame + final frame for the toggle spring.
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		center := info.Bounds.Center()
		tt.ClickAt(center)
		tt.Frame()
		waitAcceptText(t, tt, ins, "switch: off")
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		tt.Frame()
		visualaccept.Step(tt, 100*time.Millisecond)
		add(tt, "toggle-100ms")
		visualaccept.Step(tt, 1100*time.Millisecond)
		if tt.Animating() {
			t.Errorf("switch toggle still animating at 1200ms")
		}
		add(tt, "toggle-end")
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSlider(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "slider", "dark": dark, "value": 50}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		snap := h.capture(tt, "slider", theme, state)
		out = append(out, deepCapture{Theme: theme, State: state, Snap: snap})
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
	// one mid motion frame + final frame for the hover lift spring.
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		visualaccept.Step(tt, 100*time.Millisecond)
		add(tt, "hover-lift-100ms")
		visualaccept.Step(tt, 1100*time.Millisecond)
		if tt.Animating() {
			t.Errorf("slider hover-lift still animating at 1200ms")
		}
		add(tt, "hover-lift-end")
		h.close(ins, tt)
	}
	return out
}

func deepComponents(t *testing.T) []string {
	t.Helper()
	raw := strings.TrimSpace(os.Getenv("MYGO_TSX_ACCEPT_DEEP"))
	if raw == "" {
		t.Skip("set MYGO_TSX_ACCEPT_DEEP=switch,slider (or all) to run Tier L3 deep contact-sheet acceptance")
	}
	if raw == "1" || strings.EqualFold(raw, "all") {
		return []string{"switch", "slider"}
	}
	var out []string
	for _, c := range strings.Split(raw, ",") {
		c = strings.ToLower(strings.TrimSpace(c))
		if c == "" {
			continue
		}
		switch c {
		case "switch", "slider":
			out = append(out, c)
		default:
			t.Fatalf("unknown deep acceptance component %q (supported: switch, slider)", c)
		}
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
		// Cheap self gates: pressed/focus/hover states must differ from default.
		byState := map[string]visualaccept.Snapshot{}
		for _, c := range captures {
			byState[c.Theme+"/"+c.State] = c.Snap
		}
		for _, theme := range []string{"light", "dark"} {
			base := byState[theme+"/default"]
			for _, state := range []string{"hover", "pressed", "focus-visible"} {
				g := visualaccept.StateDistinctGate(
					fmt.Sprintf("deep:state:%s:%s:%s!=default", component, theme, state), base, byState[theme+"/"+state])
				h.report.Gates = append(h.report.Gates, g)
				if !g.Pass {
					t.Errorf("deep state gate failed: %s (%s)", g.Name, g.Detail)
				}
			}
			midState := "toggle-100ms"
			if component == "slider" {
				midState = "hover-lift-100ms"
			}
			mid := byState[theme+"/"+midState]
			end := byState[theme+"/"+midState[:len(midState)-len("100ms")]+"end"]
			g := visualaccept.StateDistinctGate(
				fmt.Sprintf("deep:motion:%s:%s:mid!=end", component, theme), mid, end)
			h.report.Gates = append(h.report.Gates, g)
			if !g.Pass {
				t.Errorf("deep motion gate failed: %s", g.Detail)
			}
		}
	}
	h.finishDeep()
}
