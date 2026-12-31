package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/visualaccept"
)

// Headless state + motion acceptance example: Switch and Slider are driven
// through the deterministic Tester clock for both themes and compared against
// an external mygoui v0.6.0 reference baseline when MYGO_TSX_ACCEPT_BASELINE
// is set. Evidence is written to MYGO_TSX_ACCEPT_OUT (or a temp dir).

const acceptSettle = 1200 * time.Millisecond

type acceptHarness struct {
	t        *testing.T
	uiPath   string
	outRoot  string
	baseline string
	th       visualaccept.Thresholds
	snaps    map[string]visualaccept.Snapshot
	report   *visualaccept.Report
}

func newAcceptHarness(t *testing.T) *acceptHarness {
	t.Helper()
	uiPath := buildExampleUI(t, "accept.tsx", "accept.js", "MYGO_TSX_ACCEPT_UI")
	outRoot := os.Getenv("MYGO_TSX_ACCEPT_OUT")
	if outRoot == "" {
		outRoot = t.TempDir()
	}
	return &acceptHarness{
		t:        t,
		uiPath:   uiPath,
		outRoot:  outRoot,
		baseline: os.Getenv("MYGO_TSX_ACCEPT_BASELINE"),
		th:       visualaccept.StrictThresholds(),
		snaps:    map[string]visualaccept.Snapshot{},
		report:   &visualaccept.Report{Schema: visualaccept.Schema, Baseline: os.Getenv("MYGO_TSX_ACCEPT_BASELINE"), Out: outRoot, Thresholds: visualaccept.StrictThresholds()},
	}
}

func (h *acceptHarness) mount(props map[string]any) (*mygotsx.Instance, *ui.Tester) {
	h.t.Helper()
	src, err := mygotsx.FromFile(h.uiPath)
	if err != nil {
		h.t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "accept", Props: props})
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

func (h *acceptHarness) close(ins *mygotsx.Instance, tt *ui.Tester) {
	h.t.Helper()
	closeLabPage(h.t, ins, tt)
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

func (h *acceptHarness) capture(ins *mygotsx.Instance, tt *ui.Tester, component, theme, state string) visualaccept.Snapshot {
	h.t.Helper()
	_ = ins
	tt.Frame()
	snap := visualaccept.Capture(tt, component, theme, state)
	if _, err := visualaccept.Save(h.outRoot, "ours", snap); err != nil {
		h.t.Fatalf("save ours %s/%s/%s: %v", component, theme, state, err)
	}
	h.snaps[acceptKey(component, theme, state)] = snap
	return snap
}

func acceptKey(component, theme, state string) string {
	return component + "|" + theme + "|" + state
}

func (h *acceptHarness) gate(g visualaccept.GateResult) {
	h.t.Helper()
	h.report.Gates = append(h.report.Gates, g)
	if !g.Pass {
		h.t.Errorf("acceptance gate %s failed: %s", g.Name, g.Detail)
	}
}

func (h *acceptHarness) motion(component, theme, prefix string, frames map[string]visualaccept.Snapshot, requireAnimated bool) {
	h.t.Helper()
	g, m := visualaccept.MotionGate(component, theme, prefix, frames, requireAnimated)
	h.report.Motions = append(h.report.Motions, m)
	h.gate(g)
}

func requireAccess(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("missing access role=%v name=%q; all=%+v", role, name, tt.AccessAll())
	}
	return info
}

func captureMotion(h *acceptHarness, ins *mygotsx.Instance, tt *ui.Tester, component, theme, prefix string, trigger func()) map[string]visualaccept.Snapshot {
	h.t.Helper()
	trigger()
	tt.Frame()
	frames := map[string]visualaccept.Snapshot{}
	for i, tick := range visualaccept.MotionTicks {
		if i > 0 {
			visualaccept.Step(tt, tick.After-visualaccept.MotionTicks[i-1].After)
		}
		state := visualaccept.MotionState(prefix, tick.Label)
		frames[state] = h.capture(ins, tt, component, theme, state)
	}
	return frames
}

func (h *acceptHarness) switchScenarios(theme string, dark bool) {
	t := h.t
	base := func(extra map[string]any) map[string]any {
		props := map[string]any{"component": "switch", "dark": dark}
		for k, v := range extra {
			props[k] = v
		}
		return props
	}
	mount := func(extra map[string]any) (*mygotsx.Instance, *ui.Tester) {
		ins, tt := h.mount(base(extra))
		return ins, tt
	}

	t.Run("switch/"+theme+"/default", func(t *testing.T) {
		ins, tt := mount(nil)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		if !info.Checked || info.Disabled || info.Focused || !info.Focusable {
			t.Errorf("default switch ARIA = %+v", info)
		}
		h.capture(ins, tt, "switch", theme, "default")
		h.close(ins, tt)
	})
	t.Run("switch/"+theme+"/hover", func(t *testing.T) {
		// Reference/mygo-tsx switches only change the track on hover while off;
		// checked uses Control.On for both resting and hover.
		ins, tt := mount(map[string]any{"initial": "off"})
		waitAcceptText(t, tt, ins, "switch: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		tt.MoveTo(ui.Point{X: info.Bounds.X + 21, Y: info.Bounds.Center().Y})
		settleAccept(tt)
		h.capture(ins, tt, "switch", theme, "hover")
		h.close(ins, tt)
	})
	t.Run("switch/"+theme+"/pressed", func(t *testing.T) {
		ins, tt := mount(nil)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		h.capture(ins, tt, "switch", theme, "pressed")
		h.close(ins, tt)
	})
	t.Run("switch/"+theme+"/focus-visible", func(t *testing.T) {
		ins, tt := mount(nil)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		if !info.Focused {
			t.Errorf("Tab did not focus switch: %+v", info)
		}
		settleAccept(tt)
		h.capture(ins, tt, "switch", theme, "focus-visible")
		h.close(ins, tt)
	})
	t.Run("switch/"+theme+"/disabled", func(t *testing.T) {
		ins, tt := mount(map[string]any{"disabled": true})
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		if !info.Disabled {
			t.Errorf("disabled switch ARIA = %+v", info)
		}
		h.capture(ins, tt, "switch", theme, "disabled")
		h.close(ins, tt)
	})
	t.Run("switch/"+theme+"/checked-off", func(t *testing.T) {
		ins, tt := mount(map[string]any{"initial": "off"})
		waitAcceptText(t, tt, ins, "switch: off")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		if info.Checked {
			t.Errorf("checked-off switch ARIA = %+v", info)
		}
		h.capture(ins, tt, "switch", theme, "checked-off")
		h.close(ins, tt)
	})
	for _, k := range []struct {
		state string
		key   ui.Key
	}{{"keyboard-space", ui.KeySpace}, {"keyboard-enter", ui.KeyEnter}} {
		k := k
		t.Run("switch/"+theme+"/"+k.state, func(t *testing.T) {
			ins, tt := mount(nil)
			waitAcceptText(t, tt, ins, "switch: on")
			settleAccept(tt)
			tt.Key(0, ui.KeyTab)
			tt.Frame()
			if info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); !info.Focused {
				t.Errorf("Tab did not focus switch: %+v", info)
			}
			tt.Key(0, k.key)
			tt.Frame()
			waitAcceptText(t, tt, ins, "switch: off")
			info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
			if info.Checked {
				t.Errorf("%v did not toggle switch off: %+v", k.key, info)
			}
			settleAccept(tt)
			h.capture(ins, tt, "switch", theme, k.state)
			h.close(ins, tt)
		})
	}
	t.Run("switch/"+theme+"/motion-toggle", func(t *testing.T) {
		ins, tt := mount(nil)
		waitAcceptText(t, tt, ins, "switch: on")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSwitch, "Accept switch")
		center := info.Bounds.Center()
		frames := captureMotion(h, ins, tt, "switch", theme, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "switch: off")
			if after := requireAccess(t, tt, ui.RoleSwitch, "Accept switch"); after.Checked {
				t.Errorf("click did not toggle switch off: %+v", after)
			}
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		})
		h.motion("switch", theme, "toggle", frames, true)
		h.close(ins, tt)
	})

	// State-distinctness gates across the captured state matrix.
	for _, pair := range [][2]string{
		{"checked-off", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
		{"default", "disabled"}, {"default", "checked-off"}, {"hover", "pressed"},
	} {
		baseSnap := h.snaps[acceptKey("switch", theme, pair[0])]
		varSnap := h.snaps[acceptKey("switch", theme, pair[1])]
		h.gate(visualaccept.StateDistinctGate("state:switch:"+theme+":"+pair[1]+"!="+pair[0], baseSnap, varSnap))
	}
}

func (h *acceptHarness) sliderScenarios(theme string, dark bool) {
	t := h.t
	base := func(extra map[string]any) map[string]any {
		props := map[string]any{"component": "slider", "dark": dark, "value": 50}
		for k, v := range extra {
			props[k] = v
		}
		return props
	}

	t.Run("slider/"+theme+"/default", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		if info.Min != 0 || info.Max != 100 || info.Now != 50 || info.Step != 1 || info.Disabled || !info.Focusable {
			t.Errorf("default slider ARIA = %+v", info)
		}
		h.capture(ins, tt, "slider", theme, "default")
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/hover", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		h.capture(ins, tt, "slider", theme, "hover")
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/pressed", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		after := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		if after.Now < 48 || after.Now > 52 {
			t.Errorf("pointer press at track center changed value unexpectedly: %+v", after)
		}
		h.capture(ins, tt, "slider", theme, "pressed")
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/focus-visible", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		if !info.Focused {
			t.Errorf("Tab did not focus slider: %+v", info)
		}
		settleAccept(tt)
		h.capture(ins, tt, "slider", theme, "focus-visible")
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/disabled", func(t *testing.T) {
		ins, tt := h.mount(base(map[string]any{"disabled": true}))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		if !info.Disabled {
			t.Errorf("disabled slider ARIA = %+v", info)
		}
		h.capture(ins, tt, "slider", theme, "disabled")
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/keyboard-end", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); !info.Focused {
			t.Errorf("Tab did not focus slider: %+v", info)
		}
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 100")
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 100 {
			t.Errorf("End did not move slider to max: %+v", info)
		}
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 0")
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 0 {
			t.Errorf("Home did not move slider to min: %+v", info)
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 1")
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 1 {
			t.Errorf("Right did not step slider by 1: %+v", info)
		}
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 100")
		settleAccept(tt)
		h.capture(ins, tt, "slider", theme, "keyboard-end")
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/motion-hover-lift", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		info := requireAccess(t, tt, ui.RoleSlider, "Accept slider")
		center := info.Bounds.Center()
		frames := captureMotion(h, ins, tt, "slider", theme, "hover-lift", func() {
			tt.MoveTo(center)
		})
		h.motion("slider", theme, "hover-lift", frames, true)
		h.close(ins, tt)
	})
	t.Run("slider/"+theme+"/motion-value-jump", func(t *testing.T) {
		ins, tt := h.mount(base(nil))
		waitAcceptText(t, tt, ins, "value: 50")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		frames := captureMotion(h, ins, tt, "slider", theme, "value-jump", func() {
			tt.Key(0, ui.KeyEnd)
			tt.Frame()
			waitAcceptText(t, tt, ins, "value: 100")
		})
		if info := requireAccess(t, tt, ui.RoleSlider, "Accept slider"); info.Now != 100 {
			t.Errorf("End did not jump slider to 100: %+v", info)
		}
		// Reference Slider snaps thumb position on value change; require frames
		// but do not require intermediate motion.
		h.motion("slider", theme, "value-jump", frames, false)
		h.close(ins, tt)
	})

	for _, pair := range [][2]string{
		{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
		{"default", "disabled"}, {"hover", "pressed"},
	} {
		baseSnap := h.snaps[acceptKey("slider", theme, pair[0])]
		varSnap := h.snaps[acceptKey("slider", theme, pair[1])]
		h.gate(visualaccept.StateDistinctGate("state:slider:"+theme+":"+pair[1]+"!="+pair[0], baseSnap, varSnap))
	}
}

func (h *acceptHarness) compareBaseline() {
	t := h.t
	keys := make([]string, 0, len(h.snaps))
	for k := range h.snaps {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	if h.baseline == "" {
		t.Logf("baseline comparison skipped (set MYGO_TSX_ACCEPT_BASELINE to a reference snapshot root)")
		return
	}
	for _, key := range keys {
		ours := h.snaps[key]
		m := ours.Meta
		if !visualaccept.Exists(h.baseline, "ref", m.Component, m.Theme, m.State) {
			c := visualaccept.Comparison{
				Component: m.Component, Theme: m.Theme, State: m.State,
				OursFile: m.File, ARIAEqual: false,
				Reasons: []string{"missing reference baseline snapshot"},
			}
			h.report.Comparisons = append(h.report.Comparisons, c)
			continue
		}
		ref, err := visualaccept.Load(h.baseline, "ref", m.Component, m.Theme, m.State)
		if err != nil {
			t.Fatalf("load reference %s: %v", key, err)
		}
		c := visualaccept.Compare(ref, ours, h.th)
		rel := filepath.Join("compare", m.Theme, m.Component+"-"+m.Theme+"-"+m.State+".png")
		c.RefFile = filepath.Join("ref", m.Theme, ref.Meta.File)
		c.OursFile = filepath.Join("ours", m.Theme, ours.Meta.File)
		c.CompareFile = rel
		if err := visualaccept.WriteSideBySide(filepath.Join(h.outRoot, rel), ref.Image, ours.Image); err != nil {
			t.Fatalf("write side-by-side %s: %v", key, err)
		}
		h.report.Comparisons = append(h.report.Comparisons, c)
		if !c.Pass {
			t.Logf("mismatch %s: %v", key, c.Reasons)
		}
	}
}

func (h *acceptHarness) finish() {
	h.t.Helper()
	if h.baseline != "" {
		h.compareBaseline()
	}
	rep := *h.report
	rep.Summary.Total = len(rep.Comparisons)
	for _, c := range rep.Comparisons {
		if c.Pass {
			rep.Summary.Passed++
		} else {
			rep.Summary.Failed++
			if len(c.Reasons) > 0 && c.Reasons[0] == "missing reference baseline snapshot" {
				rep.Summary.Missing++
			}
		}
	}
	h.report = &rep
	if err := visualaccept.WriteReport(h.outRoot, rep); err != nil {
		h.t.Fatalf("write acceptance report: %v", err)
	}
	h.t.Logf("acceptance evidence: %s (comparisons=%d passed=%d failed=%d missing=%d; gates=%d)",
		h.outRoot, rep.Summary.Total, rep.Summary.Passed, rep.Summary.Failed, rep.Summary.Missing, len(rep.Gates))
	if h.baseline != "" && rep.Summary.Failed > 0 {
		h.t.Errorf("strict acceptance failed: %d/%d baseline comparisons failed (report: %s)", rep.Summary.Failed, rep.Summary.Total, filepath.Join(h.outRoot, "report.md"))
	}
}

func TestVisualAcceptanceSwitchAndSlider(t *testing.T) {
	h := newAcceptHarness(t)
	for _, theme := range []string{"light", "dark"} {
		dark := theme == "dark"
		h.switchScenarios(theme, dark)
		h.sliderScenarios(theme, dark)
	}
	h.finish()
}
