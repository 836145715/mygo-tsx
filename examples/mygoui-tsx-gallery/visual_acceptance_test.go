package main

import (
	"context"
	"errors"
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

// Tier L3 (deep) acceptance: opt-in via MYGO_TSX_ACCEPT_DEEP=<component,...>
// (or "all"). It captures light/dark key states plus motion frames, composes
// them into one contact sheet per component, compares against the external
// deep reference baseline when MYGO_TSX_ACCEPT_BASELINE is set, and writes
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
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true, EnableHostActions: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "accept-deep", Props: props})
	if err != nil {
		h.t.Fatalf("Load accept fixture: %v", err)
	}
	component := fmt.Sprint(props["component"])
	height := acceptStageHeight(component)
	tt := ui.NewTester(func() { ins.Render() }, 420, height)
	h.t.Cleanup(func() { tt.Close() })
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
		case "text-input":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Accept text input")
			return ok
		case "search-input":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Accept search input")
			return ok
		case "password-input":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Accept password input")
			return ok
		case "text-area":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Accept text area")
			return ok
		case "number-input":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Accept number input")
			return ok
		case "decimal-input":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Accept decimal input")
			return ok
		case "copy-button":
			_, ok := tt.AccessByRole(ui.RoleButton, "Copy install command")
			return ok
		case "checkbox-group":
			_, ok := tt.AccessByRole(ui.RoleGroup, "Offline access")
			return ok
		case "radio-cards":
			_, ok := tt.AccessByRole(ui.RoleRadioGroup, "Compute tier")
			return ok
		case "segmented-control":
			_, ok := tt.AccessByRole(ui.RoleRadioGroup, "View mode")
			return ok
		case "toggle-group":
			_, ok := tt.AccessByRole(ui.RoleGroup, "Text formatting")
			return ok
		case "chip-group":
			_, ok := tt.AccessByRole(ui.RoleGroup, "Capabilities")
			return ok
		case "tabs":
			_, ok := tt.AccessByRole(ui.RoleTabList, "Settings tabs")
			return ok
		case "link":
			_, ok := tt.AccessByRole(ui.RoleLink, "Read architecture guide")
			return ok
		case "button-group":
			_, ok := tt.AccessByRole(ui.RoleGroup, "Range selector")
			return ok
		case "action-button":
			if _, ok := tt.AccessByRole(ui.RoleButton, "Publish release"); ok {
				return true
			}
			for _, name := range []string{"Publishing...", "Published", "Retry failed"} {
				if _, ok := tt.AccessByRole(ui.RoleButton, name); ok {
					return true
				}
			}
			return false
		case "confirm-morph":
			_, ok := tt.AccessByRole(ui.RoleGroup, "Delete workspace")
			return ok
		case "scrub-input":
			// Reference uiarc.ScrubInput exposes the editor as the named
			// textfield control and the grip as an unnamed-role group.
			_, ok := tt.AccessByRole(ui.RoleTextField, "Opacity")
			return ok
		case "rating":
			if _, ok := tt.AccessByRole(ui.RoleSlider, "Product rating"); ok {
				return true
			}
			_, ok := tt.AccessByRole(ui.RoleGroup, "Product rating")
			return ok
		case "form-and-field":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Slug")
			return ok
		case "bound-form":
			_, ok := tt.AccessByRole(ui.RoleTextField, "Email")
			return ok
		case "file-dropzone":
			if _, ok := tt.AccessByRole(ui.RoleButton, "Drop files or click to browse"); ok {
				return true
			}
			return tt.HasExactText("No files selected yet")
		case "file-upload":
			return tt.HasExactText("Release assets")
		case "inline-edit":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "value: ") {
					return true
				}
			}
			return false
		case "otp-input":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "code: ") {
					return true
				}
			}
			return false
		case "shortcut-recorder":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "Accelerator: ") || strings.HasPrefix(s, "Listening for shortcut") || s == "No shortcut bound" {
					return true
				}
			}
			return false
		case "select":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "Active: ") {
					return true
				}
			}
			return false
		case "multi-select":
			for _, s := range tt.Texts() {
				if s == "No reviewers assigned" || strings.HasPrefix(s, "Assigned: ") {
					return true
				}
			}
			return false
		case "listbox":
			for _, s := range tt.Texts() {
				if s == "Export format" {
					return true
				}
			}
			return false
		case "combobox":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "owner: ") {
					return true
				}
			}
			return false
		case "autocomplete":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "action: ") {
					return true
				}
			}
			return false
		case "tag-input":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "tags: ") {
					return true
				}
			}
			return false
		case "calendar":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "Selected: ") {
					return true
				}
			}
			return false
		case "range-calendar":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "Range: ") {
					return true
				}
			}
			return false
		case "date-picker":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "Committed: ") {
					return true
				}
			}
			return false
		case "date-range-picker":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "range: ") {
					return true
				}
			}
			return false
		case "time-picker":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "clock: ") {
					return true
				}
			}
			return false
		case "color-picker":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "color-picker: ") {
					return true
				}
			}
			return false
		case "color-well":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "color-well: ") {
					return true
				}
			}
			return false
		case "tree-table":
			return deepHasText(tt, "Service spend")
		case "data-table":
			return deepHasText(tt, "Records")
		case "virtual-list":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "selected: ") {
					return true
				}
			}
			return false
		case "tree-view":
			return deepHasText(tt, "Repository tree")
		case "reorderable-list":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "order: ") {
					return true
				}
			}
			return false
		case "filter-toolbar":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "filter-toolbar: ") {
					return true
				}
			}
			return false
		case "filterable-collection":
			for _, s := range tt.Texts() {
				if strings.HasPrefix(s, "filterable: ") {
					return true
				}
			}
			return false
		case "dialog":
			return deepOvrHasName(tt, "Open Dialog")
		case "alert-dialog":
			return deepOvrHasName(tt, "Trigger AlertDialog")
		case "sheet":
			return deepOvrHasName(tt, "Open Sheet")
		case "drawer":
			return deepOvrHasName(tt, "Right drawer")
		case "popover":
			return deepOvrHasName(tt, "Open Popover")
		case "popconfirm":
			return deepOvrHasName(tt, "Revoke token") || deepOvrHasName(tt, "Revoke token?")
		case "hover-card":
			return deepOvrHasName(tt, "Hover for profile card")
		case "tooltip":
			// The reference TooltipWith FollowsPointer mode uses a different
			// trigger label; the default mode keeps "Hover me".
			if fmt.Sprint(props["selected"]) == "follow" {
				return deepOvrHasName(tt, "Follow pointer")
			}
			return deepOvrHasName(tt, "Hover me")
		case "menu":
			return deepOvrHasName(tt, "Draft")
		case "menubar":
			return deepOvrHasName(tt, "Edit")
		case "dropdown-menu":
			return deepOvrHasName(tt, "View options")
		case "context-menu":
			return deepOvrHasName(tt, "Brief.pdf")
		case "split-button":
			return deepOvrHasName(tt, "Deploy")
		case "command-palette":
			return deepOvrHasName(tt, "Open local CommandPalette")
		case "card-and-surface", "badge", "badge-anchor", "tag", "avatar", "kbd", "status-dot",
			"alert", "callout", "banner", "toast-stack", "separator", "progress-and-meter",
			"progress-circle-and-spinner", "skeleton-and-loading", "empty-state-and-result",
			"code-block-and-snippet", "timeline":
			return len(tt.AccessAll()) > 1
		case "breadcrumb":
			_, ok := tt.AccessByRole(ui.RoleNavigation, "Navigation path")
			return ok
		case "pagination":
			return deepHasText(tt, "Showing items 1–20 of 240 (page 1 of 12)") || deepHasText(tt, "1 / 10")
		case "navigation-menu":
			_, ok := tt.AccessByRole(ui.RoleNavigation, "Workspace")
			return ok
		case "accordion":
			return deepHasText(tt, "What makes Neutral the default accent?")
		case "collapsible":
			return deepHasText(tt, "Environment diagnostics")
		case "steps":
			return deepHasText(tt, "Setup progress") || deepHasText(tt, "Build pipeline")
		case "document-tabs":
			return deepHasText(tt, "Active document: actions.go") || deepHasText(tt, "Editor tabs")
		case "json-viewer":
			return deepOvrHasName(tt, "Cluster status JSON") || deepHasText(tt, "Invalid JSON")
		case "markdown-view":
			// The reference MarkdownView root is an unnamed selectable group
			// (only the rendered content exposes text/roles), so wait for any
			// rendered content text rather than a "Markdown view" label.
			for _, s := range tt.Texts() {
				if s != "" && s != "accept-root" {
					return true
				}
			}
			return false
		case "diff-viewer":
			return deepOvrHasName(tt, "Config diff") || deepOvrHasName(tt, "Fold diff")
		case "log-viewer":
			return deepOvrHasName(tt, "Runtime logs")
		case "chat-thread":
			return deepHasText(tt, "Session linked to workspace main")
		case "comment-thread":
			return deepHasText(tt, "Component Review")
		case "notification-center":
			return deepOvrHasName(tt, "Notifications")
		case "carousel":
			return deepHasText(tt, "Oklab Tokens")
		case "image-compare":
			return deepHasText(tt, "Daylight Surface")
		case "expandable-card":
			return deepHasText(tt, "Edge Cluster Diagnostics")
		case "animated-counter":
			return deepHasText(tt, "Monthly recurring")
		case "text-shimmer":
			return deepHasText(tt, "Synthesizing execution plan...")
		case "text-reveal":
			return deepHasText(tt, "Crafted")
		case "text-morph":
			return len(tt.Texts()) > 1
		case "slot-text":
			return deepHasText(tt, "Workers")
		case "line-chart":
			return deepHasText(tt, "Gateway Throughput")
		case "bar-chart":
			return deepHasText(tt, "Focus Minutes")
		case "donut-chart":
			return deepHasText(tt, "Acquisition Channels")
		case "sparkline":
			return deepHasText(tt, "Requests / min")
		case "gauge":
			return deepHasText(tt, "Cluster Load")
		case "activity-heatmap":
			return deepHasText(tt, "Workspace Activity")
		case "title-bar":
			return deepHasText(tt, "Workspace \u00b7 Preview")
		case "scaffold":
			return deepTextPrefix(tt, "Active pane: ")
		case "sidebar":
			return deepTextPrefix(tt, "Selected folder: ")
		case "split-pane":
			return deepTextPrefix(tt, "Leading pane: ")
		case "scroll-area":
			return deepHasText(tt, "Solid surface") && deepHasText(tt, "Review requested")
		case "toolbar-and-status-bar":
			return deepHasText(tt, "ZStack base layer")
		case "flyout":
			return deepHasText(tt, "Open flyout")
		case "theme-and-utilities":
			return deepHasText(tt, "Scoped dark ThemeScope")
		case "blocks-and-chrome":
			return deepHasText(tt, "Weekly deploys") || deepHasText(tt, "ConfirmFlow guard")
		case "headless-toolbar":
			_, ok := tt.AccessByRole(ui.RoleToolbar, "Text formatting")
			return ok && deepHasText(tt, "Field notes")
		case "headless-accordion":
			return deepHasText(tt, "Shipping") && deepHasText(tt, "Returns")
		case "headless-collapsible":
			return deepHasText(tt, "Flight details")
		case "headless-navigation-menu":
			_, ok := tt.AccessByRole(ui.RoleNavigation, "Workspace")
			return ok && deepHasText(tt, "Inbox")
		case "headless-dialog":
			return deepHasText(tt, "Rename project")
		case "headless-alert-dialog":
			return deepHasText(tt, "Archive project") || deepHasText(tt, "Restore project")
		case "headless-drawer":
			return deepHasText(tt, "Notifications")
		default:
			_, ok := tt.AccessByRole(ui.RoleSlider, "Accept slider")
			return ok
		}
	}, "accept "+component+" mount")
	tt.Frame()
	tt.Frame()
	return ins, tt
}

func acceptStageHeight(component string) float32 {
	switch component {
	case "text-input", "search-input", "password-input", "text-area", "number-input", "decimal-input", "tabs":
		return 200
	case "checkbox-group":
		return 240
	case "radio-cards":
		return 300
	case "form-and-field", "bound-form":
		return 240
	case "file-dropzone":
		return 220
	case "file-upload":
		return 460
	case "inline-edit", "otp-input":
		return 200
	case "select":
		return 320
	case "multi-select", "tag-input":
		return 360
	case "listbox":
		return 260
	case "combobox", "autocomplete":
		return 340
	case "calendar", "range-calendar":
		return 440
	case "date-picker":
		return 520
	case "date-range-picker":
		return 840
	case "time-picker":
		return 180
	case "color-picker":
		return 500
	case "color-well":
		return 520
	case "tree-table":
		return 480
	case "data-table":
		return 340
	case "virtual-list":
		return 340
	case "tree-view":
		return 280
	case "reorderable-list":
		return 360
	case "filter-toolbar":
		return 320
	case "filterable-collection":
		return 320
	case "dialog", "sheet", "drawer":
		return 420
	case "alert-dialog", "menubar":
		return 360
	case "popover":
		return 360
	case "popconfirm", "context-menu":
		return 320
	case "hover-card", "menu":
		return 300
	case "tooltip":
		return 220
	case "dropdown-menu":
		return 380
	case "split-button":
		return 340
	case "command-palette":
		return 480
	case "card-and-surface":
		return 320
	case "badge", "tag", "avatar":
		return 200
	case "badge-anchor":
		return 160
	case "kbd":
		return 140
	case "status-dot", "progress-circle-and-spinner", "separator":
		return 180
	case "alert", "callout", "progress-and-meter":
		return 260
	case "banner":
		return 240
	case "toast-stack":
		return 400
	case "skeleton-and-loading":
		return 260
	case "empty-state-and-result":
		return 560
	case "code-block-and-snippet":
		return 620
	case "timeline":
		return 360
	case "breadcrumb", "pagination":
		return 160
	case "navigation-menu":
		return 320
	case "accordion":
		return 360
	case "collapsible", "steps":
		return 320
	case "document-tabs":
		return 200
	case "json-viewer":
		return 480
	case "markdown-view":
		return 560
	case "diff-viewer", "log-viewer":
		return 420
	case "chat-thread":
		return 460
	case "comment-thread":
		return 480
	case "notification-center":
		return 560
	case "carousel":
		return 320
	case "image-compare":
		return 300
	case "expandable-card":
		return 320
	case "animated-counter":
		return 340
	case "text-shimmer":
		return 260
	case "text-reveal":
		return 320
	case "text-morph":
		return 300
	case "slot-text":
		return 220
	case "line-chart":
		return 420
	case "bar-chart":
		return 480
	case "donut-chart":
		return 560
	case "sparkline":
		return 420
	case "gauge":
		return 340
	case "activity-heatmap":
		return 380
	case "title-bar":
		return 200
	case "scaffold":
		return 348
	case "sidebar":
		return 330
	case "split-pane":
		return 260
	case "scroll-area":
		return 560
	case "toolbar-and-status-bar":
		return 260
	case "flyout":
		return 360
	case "theme-and-utilities":
		return 360
	case "blocks-and-chrome":
		return 420
	case "headless-toolbar":
		return 160
	case "headless-accordion":
		return 300
	case "headless-collapsible":
		return 200
	case "headless-navigation-menu":
		return 320
	case "headless-dialog":
		return 280
	case "headless-alert-dialog":
		return 240
	case "headless-drawer":
		return 360
	}
	return 160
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

func (h *acceptHarness) deepTextInput(theme string, dark bool) []deepCapture {
	t := h.t
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "text-input", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "text-input", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Accept text input")
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable || info.Value != "" {
			t.Errorf("text-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		info := field(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("text-input Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("text-input disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("invalid", true))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		if info := field(tt); !info.Invalid {
			t.Errorf("text-input invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "hello"))
		waitAcceptText(t, tt, ins, "value: hello")
		settleAccept(tt)
		if info := field(tt); info.Value != "hello" {
			t.Errorf("text-input filled ARIA = %+v", info)
		}
		add(tt, "filled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("text-input Tab focus failed before typing: %+v", info)
		}
		tt.Type("abc")
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: abc")
		if info := field(tt); info.Value != "abc" {
			t.Errorf("text-input typed ARIA = %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "value: ")
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("text-input focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSearchInput(theme string, dark bool) []deepCapture {
	t := h.t
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "search-input", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "search-input", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Accept search input")
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("search-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		info := field(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("search-input Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("search-input disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("invalid", true))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		if info := field(tt); !info.Invalid {
			t.Errorf("search-input invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "tree"))
		waitAcceptText(t, tt, ins, "search: tree")
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); !ok {
			t.Errorf("search-input filled missing Clear button")
		}
		add(tt, "filled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "tree"))
		waitAcceptText(t, tt, ins, "search: tree")
		settleAccept(tt)
		if err := tt.Click("Clear"); err != nil {
			t.Fatalf("search-input Clear: %v", err)
		}
		tt.Frame()
		waitAcceptText(t, tt, ins, "search: ")
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); ok {
			t.Errorf("search-input Clear button still present after clear")
		}
		if info := field(tt); info.Value != "" {
			t.Errorf("search-input cleared ARIA = %+v", info)
		}
		settleAccept(tt)
		add(tt, "cleared")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("tree")
		tt.Frame()
		waitAcceptText(t, tt, ins, "search: tree")
		if info := field(tt); info.Value != "tree" {
			t.Errorf("search-input typed ARIA = %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "search: ")
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("search-input focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepPasswordInput(theme string, dark bool) []deepCapture {
	t := h.t
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "password-input", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "password-input", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Accept password input")
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable || !info.Password {
			t.Errorf("password-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		info := field(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("password-input Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("password-input disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("invalid", true))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		if info := field(tt); !info.Invalid {
			t.Errorf("password-input invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "secret"))
		waitAcceptText(t, tt, ins, "password: 6")
		settleAccept(tt)
		add(tt, "filled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("abc")
		tt.Frame()
		waitAcceptText(t, tt, ins, "password: 3")
		settleAccept(tt)
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "password: 0")
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("password-input focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "secret"))
		waitAcceptText(t, tt, ins, "password: 6")
		settleAccept(tt)
		runAcceptMotion(tt, "reveal", func() {
			if err := tt.Click("Show password"); err != nil {
				t.Fatalf("password reveal click: %v", err)
			}
			tt.Frame()
			waitGallery(t, tt, ins, func() bool {
				info, ok := tt.AccessByRole(ui.RoleToggleButton, "Show password")
				if !ok {
					info, ok = tt.AccessByRole(ui.RoleButton, "Show password")
				}
				return ok && info.Checked
			}, "password revealed")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("password-input reveal still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTextArea(theme string, dark bool) []deepCapture {
	t := h.t
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "text-area", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "text-area", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Accept text area")
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable || !info.Multiline {
			t.Errorf("text-area default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		info := field(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("text-area Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("text-area disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("invalid", true))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		if info := field(tt); !info.Invalid {
			t.Errorf("text-area invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "Draft notes"))
		waitAcceptText(t, tt, ins, "text: Draft notes")
		settleAccept(tt)
		add(tt, "filled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("Draft")
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		tt.Type("notes")
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleTextField, "Accept text area")
			return ok && info.Value == "Draft\nnotes"
		}, "text-area multiline value")
		settleAccept(tt)
		if info := field(tt); info.Value != "Draft\nnotes" {
			t.Errorf("text-area multiline ARIA = %+v", info)
		}
		add(tt, "keyboard-multiline")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "text: ")
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("text-area focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepNumberInput(theme string, dark bool) []deepCapture {
	t := h.t
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "number-input", "dark": dark, "value": 20}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "number-input", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Accept number input")
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable || info.Value != "20" {
			t.Errorf("number-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		info := field(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		info := field(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("number-input disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("invalid", true))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		if info := field(tt); !info.Invalid {
			t.Errorf("number-input invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		info := field(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		tt.Key(ui.Cmd, ui.KeyA)
		tt.Type("42")
		tt.Frame()
		waitAcceptText(t, tt, ins, "number: 42")
		if info := field(tt); info.Value != "42" {
			t.Errorf("number-input typed ARIA = %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "number: 20")
		settleAccept(tt)
		info := field(tt)
		runAcceptMotion(tt, "focus", func() { tt.ClickAt(info.Bounds.Center()) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("number-input focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDecimalInput(theme string, dark bool) []deepCapture {
	t := h.t
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "decimal-input", "dark": dark, "text": "49.50"}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "decimal-input", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Accept decimal input")
	}
	{
		ins, tt := h.mount(extra("text", "49.50"))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable || info.Value != "49.50" {
			t.Errorf("decimal-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "49.50"))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		info := field(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "49.50"))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		info := field(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("decimal-input disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("invalid", true))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		if info := field(tt); !info.Invalid {
			t.Errorf("decimal-input invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", ""))
		waitAcceptText(t, tt, ins, "amount: ")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "49.50"))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		info := field(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		tt.Key(ui.Cmd, ui.KeyA)
		tt.Type("75.50")
		tt.Frame()
		waitAcceptText(t, tt, ins, "amount: 75.50")
		if info := field(tt); info.Value != "75.50" {
			t.Errorf("decimal-input typed ARIA = %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "49.50"))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		info := field(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		tt.Key(0, ui.KeyUp)
		tt.Frame()
		settleAccept(tt)
		if info := field(tt); info.Value != "50.50" {
			t.Errorf("decimal-input Up step did not reach 50.50: %+v", info)
		}
		add(tt, "keyboard-step")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("text", "49.50"))
		waitAcceptText(t, tt, ins, "amount: 49.50")
		settleAccept(tt)
		info := field(tt)
		runAcceptMotion(tt, "focus", func() { tt.ClickAt(info.Bounds.Center()) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("decimal-input focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCopyButton(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "copy-button", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "copy-button", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "copy-button", theme, state)})
	}
	btn := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Copy install command")
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := btn(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("copy-button default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := btn(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := btn(tt)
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
		if info := btn(tt); !info.Focused {
			t.Errorf("copy-button Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		settleAccept(tt)
		if info := btn(tt); !info.Disabled {
			t.Errorf("copy-button disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := btn(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "Copied")
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		settleAccept(tt)
		waitAcceptText(t, tt, ins, "copy: copied")
		add(tt, "success")
		if got := tt.Clipboard(); got != "go get github.com/Cyenoch/mygoui" {
			t.Errorf("copy-button clipboard = %q", got)
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		tt.FailClipboard(errors.New("denied"))
		info := btn(tt)
		tt.ClickAt(info.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "Copy failed")
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		settleAccept(tt)
		waitAcceptText(t, tt, ins, "copy: failed")
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := btn(tt)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "copy", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "Copied")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("copy-button copy still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCheckboxGroup(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "checkbox-group", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "checkbox-group", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "checkbox-group", theme, state)})
	}
	parent := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleCheckBox, "All folders")
	}
	item := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleCheckBox, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		p := parent(tt)
		if p.Checked || !p.Mixed {
			t.Errorf("checkbox-group default parent ARIA = %+v", p)
		}
		if !item(tt, "Photos").Checked || item(tt, "Videos").Checked {
			t.Errorf("checkbox-group default items = %+v / %+v", item(tt, "Photos"), item(tt, "Videos"))
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		p := parent(tt)
		tt.MoveTo(p.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		v := item(tt, "Videos")
		center := v.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		waitAcceptText(t, tt, ins, "selected: 1")
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if p := parent(tt); !p.Focused {
			t.Errorf("checkbox-group Tab focus failed: %+v", p)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		if it := item(tt, "Photos"); !it.Disabled {
			t.Errorf("checkbox-group disabled item ARIA = %+v", it)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "all"))
		waitAcceptText(t, tt, ins, "selected: 3")
		settleAccept(tt)
		if p := parent(tt); !p.Checked || p.Mixed {
			t.Errorf("checkbox-group all parent ARIA = %+v", p)
		}
		add(tt, "all-selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "none"))
		waitAcceptText(t, tt, ins, "selected: 0")
		settleAccept(tt)
		if p := parent(tt); p.Checked || p.Mixed {
			t.Errorf("checkbox-group none parent ARIA = %+v", p)
		}
		add(tt, "none-selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if p := parent(tt); !p.Focused {
			t.Errorf("checkbox-group Tab focus failed before Space: %+v", p)
		}
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitAcceptText(t, tt, ins, "selected: 3")
		if p := parent(tt); !p.Checked {
			t.Errorf("checkbox-group Space did not select all: %+v", p)
		}
		settleAccept(tt)
		add(tt, "keyboard-space")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 1")
		settleAccept(tt)
		v := item(tt, "Videos")
		center := v.Bounds.Center()
		runAcceptMotion(tt, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "selected: 2")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("checkbox-group toggle still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepRadioCards(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "radio-cards", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "radio-cards", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "radio-cards", theme, state)})
	}
	card := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleRadio, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		if info := card(tt, "Performance"); !info.Checked || info.Disabled || !info.Focusable {
			t.Errorf("radio-cards default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		info := card(tt, "Standard")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		info := card(tt, "Standard")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := card(tt, "Performance"); !after.Checked {
			t.Errorf("radio-cards press should keep Performance selected: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := card(tt, "Performance"); !info.Focused {
			t.Errorf("radio-cards Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		if info := card(tt, "Standard"); !info.Disabled {
			t.Errorf("radio-cards disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "cluster"))
		waitAcceptText(t, tt, ins, "plan: cluster")
		settleAccept(tt)
		if info := card(tt, "Cluster"); !info.Checked {
			t.Errorf("radio-cards selected-cluster ARIA = %+v", info)
		}
		add(tt, "selected-cluster")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := card(tt, "Performance"); !info.Focused {
			t.Errorf("radio-cards Tab focus failed before Right: %+v", info)
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		waitAcceptText(t, tt, ins, "plan: cluster")
		if info := card(tt, "Cluster"); !info.Checked {
			t.Errorf("radio-cards Right did not select Cluster: %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-right")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "plan: performance")
		settleAccept(tt)
		info := card(tt, "Standard")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "plan: standard")
			if after := card(tt, "Standard"); !after.Checked {
				t.Errorf("radio-cards click did not select Standard: %+v", after)
			}
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("radio-cards select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSegmentedControl(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "segmented-control", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "segmented-control", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "segmented-control", theme, state)})
	}
	seg := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleRadio, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		if info := seg(tt, "Metrics"); !info.Checked || info.Disabled {
			t.Errorf("segmented-control default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		info := seg(tt, "Overview")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		info := seg(tt, "Overview")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := seg(tt, "Metrics"); !after.Checked {
			t.Errorf("segmented-control press should keep Metrics selected: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		focused := false
		for _, name := range []string{"Overview", "Metrics", "Logs"} {
			if info := seg(tt, name); info.Focused {
				focused = true
			}
		}
		if !focused {
			t.Errorf("segmented-control Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		if info := seg(tt, "Overview"); !info.Disabled {
			t.Errorf("segmented-control disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "logs"))
		waitAcceptText(t, tt, ins, "mode: logs")
		settleAccept(tt)
		if info := seg(tt, "Logs"); !info.Checked {
			t.Errorf("segmented-control selected-logs ARIA = %+v", info)
		}
		add(tt, "selected-logs")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		for _, name := range []string{"Overview", "Metrics", "Logs"} {
			if info, ok := tt.AccessByRole(ui.RoleRadio, name); ok && info.Focused {
				break
			}
			if name == "Logs" {
				t.Errorf("segmented-control Tab focus failed before keyboard select: %+v", tt.AccessAll())
			}
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitAcceptText(t, tt, ins, "mode: logs")
		if info := seg(tt, "Logs"); !info.Checked {
			t.Errorf("segmented-control keyboard did not select Logs: %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-select")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "mode: metrics")
		settleAccept(tt)
		info := seg(tt, "Logs")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "mode: logs")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("segmented-control select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepToggleGroup(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "toggle-group", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "toggle-group", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "toggle-group", theme, state)})
	}
	item := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleToggleButton, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		if info := item(tt, "Bold"); !info.Checked || info.Disabled {
			t.Errorf("toggle-group default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		info := item(tt, "Underline")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		info := item(tt, "Underline")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := item(tt, "Underline"); after.Checked {
			t.Errorf("toggle-group press should not check Underline: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		focused := false
		for _, name := range []string{"Bold", "Italic", "Underline"} {
			if info := item(tt, name); info.Focused {
				focused = true
			}
		}
		if !focused {
			t.Errorf("toggle-group Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		if info := item(tt, "Bold"); !info.Disabled {
			t.Errorf("toggle-group disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "all"))
		waitAcceptText(t, tt, ins, "format: Bold,Italic,Underline")
		settleAccept(tt)
		if info := item(tt, "Underline"); !info.Checked {
			t.Errorf("toggle-group all ARIA = %+v", info)
		}
		add(tt, "all-selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := item(tt, "Bold"); !info.Focused {
			if info := item(tt, "Italic"); !info.Focused {
				t.Errorf("toggle-group Tab focus failed before Space: %+v", tt.AccessAll())
			}
		}
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("format: Italic") || tt.HasExactText("format: Bold")
		}, "toggle-group keyboard toggle")
		settleAccept(tt)
		add(tt, "keyboard-toggle")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "format: Bold,Italic")
		settleAccept(tt)
		info := item(tt, "Underline")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "format: Bold,Italic,Underline")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("toggle-group toggle still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepChipGroup(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "chip-group", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "chip-group", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "chip-group", theme, state)})
	}
	chip := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleToggleButton, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		if info := chip(tt, "Keyboard nav"); !info.Checked || info.Disabled {
			t.Errorf("chip-group default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		info := chip(tt, "Virtual scroll")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		info := chip(tt, "Virtual scroll")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := chip(tt, "Virtual scroll"); after.Checked {
			t.Errorf("chip-group press should not check Virtual scroll: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		focused := false
		for _, name := range []string{"Keyboard nav", "Virtual scroll", "Oklab tokens", "Native flyout"} {
			if info := chip(tt, name); info.Focused {
				focused = true
			}
		}
		if !focused {
			t.Errorf("chip-group Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		if info := chip(tt, "Keyboard nav"); !info.Disabled {
			t.Errorf("chip-group disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "all"))
		waitAcceptText(t, tt, ins, "selected: 4")
		settleAccept(tt)
		if info := chip(tt, "Native flyout"); !info.Checked {
			t.Errorf("chip-group all ARIA = %+v", info)
		}
		add(tt, "all-selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		focused := false
		for _, name := range []string{"Keyboard nav", "Virtual scroll", "Oklab tokens", "Native flyout"} {
			if info := chip(tt, name); info.Focused {
				focused = true
			}
		}
		if !focused {
			t.Errorf("chip-group Tab focus failed before Space: %+v", tt.AccessAll())
		}
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("selected: 1") || tt.HasExactText("selected: 3")
		}, "chip-group keyboard toggle")
		settleAccept(tt)
		add(tt, "keyboard-toggle")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "selected: 2")
		settleAccept(tt)
		info := chip(tt, "Virtual scroll")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "toggle", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "selected: 3")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("chip-group toggle still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTabs(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "tabs", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "tabs", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "tabs", theme, state)})
	}
	tab := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTab, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		if info := tab(tt, "General"); !info.Selected || info.Disabled {
			t.Errorf("tabs default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		info := tab(tt, "Security")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		info := tab(tt, "Security")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		if after := tab(tt, "General"); !after.Selected {
			t.Errorf("tabs press should keep General selected: %+v", after)
		}
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := tab(tt, "General"); !info.Focused {
			t.Errorf("tabs Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		if info := tab(tt, "General"); !info.Disabled {
			t.Errorf("tabs disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "billing"))
		waitAcceptText(t, tt, ins, "tab: billing")
		settleAccept(tt)
		if info := tab(tt, "Billing"); !info.Selected {
			t.Errorf("tabs selected-billing ARIA = %+v", info)
		}
		add(tt, "selected-billing")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := tab(tt, "General"); !info.Focused {
			t.Errorf("tabs Tab focus failed before Right: %+v", info)
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		waitAcceptText(t, tt, ins, "tab: security")
		if info := tab(tt, "Security"); !info.Selected {
			t.Errorf("tabs Space did not select Security: %+v", info)
		}
		settleAccept(tt)
		add(tt, "keyboard-select")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "tab: general")
		settleAccept(tt)
		info := tab(tt, "Security")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "tab: security")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tabs select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepLink(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "link", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "link", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "link", theme, state)})
	}
	link := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleLink, "Read architecture guide")
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		if info := link(tt); info.Disabled || !info.Focusable {
			t.Errorf("link default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := link(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := link(tt)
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
		if info := link(tt); !info.Focused {
			t.Errorf("link Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "sky"))
		settleAccept(tt)
		add(tt, "tone-sky")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := link(tt)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "hover", func() {
			tt.MoveTo(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("link hover still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepButtonGroup(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "button-group", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "button-group", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "button-group", theme, state)})
	}
	btn := func(tt *ui.Tester, name string) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, name)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		if info := btn(tt, "Day"); info.Disabled || !info.Focusable {
			t.Errorf("button-group default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		info := btn(tt, "Week")
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		info := btn(tt, "Week")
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
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := btn(tt, "Day"); !info.Focused {
			t.Errorf("button-group Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		if info := btn(tt, "Day"); !info.Disabled {
			t.Errorf("button-group disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "solid"))
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		add(tt, "solid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := btn(tt, "Day"); !info.Focused {
			t.Errorf("button-group Tab focus failed before Enter: %+v", info)
		}
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		waitAcceptText(t, tt, ins, "range: day")
		settleAccept(tt)
		add(tt, "keyboard-enter")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "range: none")
		settleAccept(tt)
		info := btn(tt, "Week")
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		runAcceptMotion(tt, "press", func() { tt.Press(center, 0) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("button-group press still animating at 1200ms")
		}
		runAcceptMotion(tt, "release", func() {
			tt.Release(center)
			tt.Frame()
			waitAcceptText(t, tt, ins, "range: week")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("button-group release still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepActionButton(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "action-button", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "action-button", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "action-button", theme, state)})
	}
	button := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Publish release")
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "phase: idle")
		settleAccept(tt)
		info := button(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("action-button default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "phase: idle")
		settleAccept(tt)
		info := button(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "phase: idle")
		settleAccept(tt)
		info := button(tt)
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
		waitAcceptText(t, tt, ins, "phase: idle")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := button(tt); !info.Focused {
			t.Errorf("action-button Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "phase: idle")
		settleAccept(tt)
		if info := button(tt); !info.Disabled {
			t.Errorf("action-button disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	for _, phase := range []string{"loading", "success", "error"} {
		state := map[string]any{"component": "action-button", "dark": dark, "phase": phase}
		ins, tt := h.mount(state)
		waitAcceptText(t, tt, ins, "phase: "+phase)
		want := map[string]string{"loading": "Publishing...", "success": "Published", "error": "Retry failed"}[phase]
		waitAcceptText(t, tt, ins, want)
		settleAccept(tt)
		add(tt, phase)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "phase: idle")
		settleAccept(tt)
		info := button(tt)
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		runAcceptMotion(tt, "press", func() { tt.Press(center, 0) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("action-button press still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepConfirmMorph(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "confirm-morph", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "confirm-morph", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "confirm-morph", theme, state)})
	}
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Delete workspace")
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("confirm-morph default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := trigger(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := trigger(tt)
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
		if info := trigger(tt); !info.Focused {
			t.Errorf("confirm-morph Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("confirm-morph disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "confirming"))
		settleAccept(tt)
		requireAccess(t, tt, ui.RoleButton, "Delete")
		requireAccess(t, tt, ui.RoleButton, "Cancel")
		add(tt, "confirming")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := trigger(tt)
		tt.ClickAt(info.Bounds.Center())
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Delete")
			return ok
		}, "confirm-morph armed")
		confirm := requireAccess(t, tt, ui.RoleButton, "Delete")
		tt.ClickAt(confirm.Bounds.Center())
		waitAcceptText(t, tt, ins, "Deleted")
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		settleAccept(tt)
		add(tt, "done")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("failConfirm", true))
		settleAccept(tt)
		info := trigger(tt)
		tt.ClickAt(info.Bounds.Center())
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleButton, "Delete")
			return ok
		}, "confirm-morph error armed")
		confirm := requireAccess(t, tt, ui.RoleButton, "Delete")
		tt.ClickAt(confirm.Bounds.Center())
		waitAcceptText(t, tt, ins, "Failed")
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		settleAccept(tt)
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := trigger(tt)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "arm", func() {
			tt.ClickAt(center)
			waitGallery(t, tt, ins, func() bool {
				_, ok := tt.AccessByRole(ui.RoleButton, "Delete")
				return ok
			}, "confirm-morph arm motion armed")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("confirm-morph arm still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func deepHasFocus(tt *ui.Tester) bool {
	for _, a := range tt.AccessAll() {
		if a.Focused {
			return true
		}
	}
	return false
}

func deepStarPoint(root ui.Rect, index int) ui.Point {
	return ui.Point{X: root.X + float32(index-1)*34 + 16, Y: root.Y + root.H/2}
}

func deepRatingRoot(t *testing.T, tt *ui.Tester) ui.AccessInfo {
	t.Helper()
	if info, ok := tt.AccessByRole(ui.RoleSlider, "Product rating"); ok {
		return info
	}
	return requireAccess(t, tt, ui.RoleGroup, "Product rating")
}

func (h *acceptHarness) deepScrubInput(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "scrub-input", "dark": dark, "value": 75}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "scrub-input", "dark": dark, "value": 75}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "scrub-input", theme, state)})
	}
	// Reference scrub-input (uiarc/numeric.go + headless/input_number.go)
	// labels the non-focusable grip group "Adjust Opacity" and the focusable
	// role=textfield editor "Opacity"; the editor owns keyboard stepping.
	grip := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleGroup, "Adjust Opacity")
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Opacity")
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("scrub-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		root := field(tt)
		tt.MoveTo(root.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		info := grip(tt)
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		add(tt, "scrubbing")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("scrub-input Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("scrub-input Tab focus failed before step: %+v", info)
		}
		tt.Key(0, ui.KeyUp)
		tt.Frame()
		waitAcceptText(t, tt, ins, "value: 76")
		settleAccept(tt)
		add(tt, "keyboard-step")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		center := grip(tt).Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		runAcceptMotion(tt, "drag", func() {
			tt.Press(center, 0)
			tt.Frame()
			tt.MoveTo(ui.Point{X: center.X + 30, Y: center.Y})
			tt.Frame()
			// Pointer moves reach JS asynchronously; wait for the 30 DIP drag
			// (15 steps at native 2 DIPs/step) before sampling motion frames.
			waitAcceptText(t, tt, ins, "value: 90")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("scrub-input drag still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: 75")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		runAcceptMotion(tt, "step", func() {
			tt.Key(0, ui.KeyUp)
			tt.Frame()
			waitAcceptText(t, tt, ins, "value: 76")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("scrub-input step still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepRating(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "rating", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "rating", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "rating", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		root := deepRatingRoot(t, tt)
		tt.MoveTo(deepStarPoint(root.Bounds, 3))
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		root := deepRatingRoot(t, tt)
		center := deepStarPoint(root.Bounds, 3)
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("rating Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected-2"))
		waitAcceptText(t, tt, ins, "rating: 2 / 5")
		settleAccept(tt)
		add(tt, "selected-2")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnd)
		tt.Frame()
		waitAcceptText(t, tt, ins, "rating: 5 / 5")
		settleAccept(tt)
		add(tt, "keyboard-end")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		root := deepRatingRoot(t, tt)
		point := deepStarPoint(root.Bounds, 3)
		runAcceptMotion(tt, "hover", func() { tt.MoveTo(point) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("rating hover still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "rating: 4 / 5")
		settleAccept(tt)
		root := deepRatingRoot(t, tt)
		point := deepStarPoint(root.Bounds, 2)
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(point)
			tt.Frame()
			waitAcceptText(t, tt, ins, "rating: 2 / 5")
			tt.MoveTo(ui.Point{X: 4, Y: 4})
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("rating select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepFormAndField(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "form-and-field", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "form-and-field", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "form-and-field", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Slug")
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		info := field(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("form-and-field default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("form-and-field Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "invalid"))
		waitAcceptText(t, tt, ins, "Enter at least 3 characters")
		settleAccept(tt)
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		waitAcceptText(t, tt, ins, "demo is already taken")
		settleAccept(tt)
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "filled"))
		settleAccept(tt)
		if info := field(tt); info.Value != "acme-studio" {
			t.Errorf("form-and-field filled ARIA = %+v", info)
		}
		add(tt, "filled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("form-and-field disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("form-and-field focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

// deepBoundForm compares UIArcForm(label="Email check") against the reference
// bound-form fixture, which uses the public labeled kit.BoundForm API (named
// RoleForm "Email check"); the external ref-harness follows the same public
// API rather than the unlabeled kit.Form helper used by form-and-field.
func (h *acceptHarness) deepBoundForm(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "bound-form", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "bound-form", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "bound-form", theme, state)})
	}
	field := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleTextField, "Email")
	}
	submit := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Check email")
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "form:  / idle")
		settleAccept(tt)
		if info := field(tt); info.Disabled || !info.Focusable {
			t.Errorf("bound-form default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := field(tt); !info.Focused {
			t.Errorf("bound-form Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		settleAccept(tt)
		if info := field(tt); !info.Disabled {
			t.Errorf("bound-form disabled field ARIA = %+v", info)
		}
		if info := submit(tt); !info.Disabled {
			t.Errorf("bound-form disabled submit ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "invalid"))
		waitAcceptText(t, tt, ins, "Check the email format.")
		settleAccept(tt)
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		button := submit(tt)
		tt.ClickAt(button.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "form:  / enter a valid email address")
		waitAcceptText(t, tt, ins, "Enter an email address.")
		settleAccept(tt)
		add(tt, "submit-invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "success-submit"))
		waitAcceptText(t, tt, ins, "form: alex@example.com / idle")
		settleAccept(tt)
		button := submit(tt)
		tt.ClickAt(button.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "form: alex@example.com / valid email format")
		settleAccept(tt)
		add(tt, "submit-success")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("bound-form focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepFileDropzone(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "file-dropzone", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "file-dropzone", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "file-dropzone", theme, state)})
	}
	// Reference FileDropzone uses headless.Button(label) so the zone's
	// accessible button name is the visible label "Drop files or click to
	// browse"; match that reference baseline semantics in deep assertions.
	zone := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Drop files or click to browse")
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		info := zone(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("file-dropzone default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		tt.MoveTo(zone(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := zone(tt); !info.Focused {
			t.Errorf("file-dropzone Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		if info := zone(tt); !info.Disabled {
			t.Errorf("file-dropzone disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		center := zone(tt).Bounds.Center()
		if !tt.DragFiles(center) {
			t.Errorf("file-dropzone DragFiles did not reach target")
		}
		settleAccept(tt)
		add(tt, "dragover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		center := zone(tt).Bounds.Center()
		tt.DragFiles(center)
		tt.Frame()
		if !tt.DropFiles(center, "/tmp/a", "/tmp/b") {
			t.Errorf("file-dropzone DropFiles did not reach target")
		}
		waitAcceptText(t, tt, ins, "2 file(s): /tmp/a, /tmp/b")
		settleAccept(tt)
		add(tt, "dropped")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		center := zone(tt).Bounds.Center()
		tt.DragFiles(center)
		tt.Frame()
		tt.DragFilesOut()
		settleAccept(tt)
		add(tt, "drag-leave")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "No files selected yet")
		settleAccept(tt)
		center := zone(tt).Bounds.Center()
		runAcceptMotion(tt, "drag-enter", func() {
			tt.DragFiles(center)
			tt.Frame()
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("file-dropzone drag-enter still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepFileUpload(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "file-upload", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "file-upload", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "file-upload", theme, state)})
	}
	removeUploading := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Remove bundle-darwin-arm64.tar.gz")
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "design-tokens.json")
		waitAcceptText(t, tt, ins, "bundle-darwin-arm64.tar.gz")
		waitAcceptText(t, tt, ins, "Exceeds 50 MB limit.")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		waitAcceptText(t, tt, ins, "Release assets")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "uploading"))
		waitAcceptText(t, tt, ins, "Uploading 62%")
		settleAccept(tt)
		add(tt, "uploading")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "success"))
		waitAcceptText(t, tt, ins, "Uploaded")
		settleAccept(tt)
		add(tt, "success")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		waitAcceptText(t, tt, ins, "Exceeds 50 MB limit.")
		settleAccept(tt)
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "bundle-darwin-arm64.tar.gz")
		settleAccept(tt)
		tt.MoveTo(removeUploading(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover-remove")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "design-tokens.json")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("file-upload Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "bundle-darwin-arm64.tar.gz")
		settleAccept(tt)
		center := removeUploading(tt).Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		runAcceptMotion(tt, "press", func() { tt.Press(center, 0) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("file-upload press still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepInlineEdit(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "inline-edit", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "inline-edit", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "inline-edit", theme, state)})
	}
	// Reference inline-edit labels its trigger button with the field label
	// ("Service title" in the stage fixture), not a generic Edit label.
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return requireAccess(t, tt, ui.RoleButton, "Service title")
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: Edge Gateway v2")
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable {
			t.Errorf("inline-edit default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		waitAcceptText(t, tt, ins, "value: (empty)")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: Edge Gateway v2")
		settleAccept(tt)
		tt.MoveTo(trigger(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: Edge Gateway v2")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := trigger(tt); !info.Focused {
			t.Errorf("inline-edit Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "editing"))
		waitAcceptText(t, tt, ins, "value: Edge Gateway v2")
		requireAccess(t, tt, ui.RoleTextField, "Service title")
		settleAccept(tt)
		add(tt, "editing")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		waitAcceptText(t, tt, ins, "value: (empty)")
		requireAccess(t, tt, ui.RoleTextField, "Service title")
		save := requireAccess(t, tt, ui.RoleButton, "Save")
		tt.ClickAt(save.Bounds.Center())
		tt.Frame()
		waitAcceptText(t, tt, ins, "Service title cannot be empty.")
		settleAccept(tt)
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "value: Edge Gateway v2")
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("inline-edit disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "value: Edge Gateway v2")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		runAcceptMotion(tt, "edit", func() {
			tt.ClickAt(center)
			tt.Frame()
			waitGallery(t, tt, ins, func() bool {
				_, ok := tt.AccessByRole(ui.RoleTextField, "Service title")
				return ok
			}, "inline-edit editing")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("inline-edit edit still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepOTPInput(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "otp-input", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "otp-input", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "otp-input", theme, state)})
	}
	// Reference OTPInput uses MyGo's native OneTimeCodeInput: one
	// RoleTextField named "Two-factor code" whose Value is the whole code
	// (bounds 24,24,268,42), with no per-digit accessible nodes. Keep the
	// deep fixture assertions on that reference semantics; the native
	// OneTimeCodeInput capability is tracked separately (item 181), so ours
	// is expected to fail this deep comparison until it lands.
	otpField := func(tt *ui.Tester) ui.AccessInfo {
		info := requireAccess(t, tt, ui.RoleTextField, "Two-factor code")
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Digit 1"); ok {
			t.Errorf("otp-input unexpectedly exposes per-digit slot node: %+v", tt.AccessAll())
		}
		return info
	}
	expectValue := func(tt *ui.Tester, what, want string) ui.AccessInfo {
		info := otpField(tt)
		if info.Value != want {
			t.Errorf("otp-input %s ARIA = %+v, want value %q", what, info, want)
		}
		return info
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "code: 482")
		settleAccept(tt)
		if info := expectValue(tt, "default", "482"); info.Disabled || !info.Focusable {
			t.Errorf("otp-input default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		waitAcceptText(t, tt, ins, "code: (empty)")
		settleAccept(tt)
		if info := expectValue(tt, "empty", ""); info.Disabled || !info.Focusable {
			t.Errorf("otp-input empty ARIA = %+v", info)
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "filled"))
		waitAcceptText(t, tt, ins, "code: 482910")
		settleAccept(tt)
		if info := expectValue(tt, "filled", "482910"); info.Disabled || !info.Focusable {
			t.Errorf("otp-input filled ARIA = %+v", info)
		}
		add(tt, "filled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "invalid"))
		waitAcceptText(t, tt, ins, "code: 12")
		waitAcceptText(t, tt, ins, "Verification code expired.")
		settleAccept(tt)
		if info := expectValue(tt, "invalid", "12"); !info.Invalid || info.Disabled || !info.Focusable {
			t.Errorf("otp-input invalid ARIA = %+v", info)
		}
		add(tt, "invalid")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(map[string]any{"component": "otp-input", "dark": dark, "selected": "disabled", "disabled": true})
		waitAcceptText(t, tt, ins, "code: 482910")
		settleAccept(tt)
		if info := expectValue(tt, "disabled", "482910"); !info.Disabled || info.Focusable {
			t.Errorf("otp-input disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "code: 482")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := expectValue(tt, "focus-visible", "482"); !info.Focused {
			t.Errorf("otp-input Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		waitAcceptText(t, tt, ins, "code: (empty)")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("4")
		tt.Frame()
		waitAcceptText(t, tt, ins, "code: 4")
		settleAccept(tt)
		if info := expectValue(tt, "keyboard-type", "4"); !info.Focused {
			t.Errorf("otp-input keyboard-type focus ARIA = %+v", info)
		}
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "code: 482")
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() { tt.Key(0, ui.KeyTab) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("otp-input focus still animating at 1200ms")
		}
		if info := expectValue(tt, "focus-motion", "482"); !info.Focused {
			t.Errorf("otp-input focus-motion ARIA = %+v", info)
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepShortcutRecorder(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "shortcut-recorder", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "shortcut-recorder", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "shortcut-recorder", theme, state)})
	}
	center := ui.Point{X: 210, Y: 46}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "Accelerator: Ctrl+Shift+P")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		waitAcceptText(t, tt, ins, "No shortcut bound")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "Accelerator: Ctrl+Shift+P")
		settleAccept(tt)
		tt.MoveTo(center)
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "Accelerator: Ctrl+Shift+P")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("shortcut-recorder Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "Accelerator: Ctrl+Shift+P")
		settleAccept(tt)
		tt.ClickAt(center)
		tt.Frame()
		waitAcceptText(t, tt, ins, "Listening for shortcut (Esc to cancel)...")
		settleAccept(tt)
		add(tt, "recording")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		waitAcceptText(t, tt, ins, "Accelerator: Ctrl+Shift+P")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		waitAcceptText(t, tt, ins, "Accelerator: Ctrl+Shift+P")
		settleAccept(tt)
		runAcceptMotion(tt, "record", func() {
			tt.ClickAt(center)
			tt.Frame()
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("shortcut-recorder record still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

// --- Wave 4 pickers (Select/MultiSelect/Listbox/Combobox/Autocomplete/TagInput) ---

// deepA11y finds a control by the first role that matches, reporting a
// non-fatal error when none does so the rest of the frame matrix still runs.
func deepA11y(t *testing.T, tt *ui.Tester, roles []ui.AccessRole, name string) ui.AccessInfo {
	t.Helper()
	for _, role := range roles {
		if info, ok := tt.AccessByRole(role, name); ok {
			return info
		}
	}
	t.Errorf("missing accessible control roles=%v name=%q; all=%+v", roles, name, tt.AccessAll())
	return ui.AccessInfo{}
}

func deepTryA11y(tt *ui.Tester, roles []ui.AccessRole, name string) (ui.AccessInfo, bool) {
	for _, role := range roles {
		if info, ok := tt.AccessByRole(role, name); ok {
			return info, true
		}
	}
	return ui.AccessInfo{}, false
}

func deepPickerPanel(tt *ui.Tester) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleList {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func deepClickInfo(t *testing.T, tt *ui.Tester, info ui.AccessInfo, what string) bool {
	t.Helper()
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		t.Errorf("click %s: empty bounds", what)
		return false
	}
	tt.MoveTo(info.Bounds.Center())
	tt.Frame()
	tt.ClickAt(info.Bounds.Center())
	return true
}

func deepClickLabel(t *testing.T, tt *ui.Tester, name string) bool {
	t.Helper()
	if err := tt.Click(name); err != nil {
		t.Errorf("click %q: %v (texts=%q)", name, err, tt.Texts())
		return false
	}
	tt.Frame()
	return true
}

// deepWait polls frames for an expected state without aborting the capture
// matrix when a component differs from the reference behavior.
func deepWait(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) bool {
	t.Helper()
	deadline := time.Now().Add(800 * time.Millisecond)
	for {
		tt.Frame()
		if cond() {
			return true
		}
		if ins != nil {
			if err := ins.Err(); err != nil {
				t.Errorf("waiting for %s: instance error: %v", what, err)
				return false
			}
		}
		if time.Now().After(deadline) {
			t.Errorf("timeout waiting for %s; texts=%q", what, tt.Texts())
			return false
		}
		time.Sleep(3 * time.Millisecond)
	}
}

func deepHasText(tt *ui.Tester, want string) bool {
	return tt.HasExactText(want)
}

func deepTextPrefix(tt *ui.Tester, prefix string) bool {
	for _, s := range tt.Texts() {
		if strings.HasPrefix(s, prefix) {
			return true
		}
	}
	return false
}

func (h *acceptHarness) deepSelect(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "select", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "select", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "select", theme, state)})
	}
	// Reference Select trigger is RolePopUpButton (ui.SelectBase); our UIArcSelect
	// currently exposes RoleComboBox. Accept both for interaction, while the
	// reference baseline compare reports the role difference.
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RolePopUpButton, ui.RoleComboBox}, "Region")
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select default")
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable || info.Expanded {
			t.Errorf("select default ARIA = %+v", info)
		}
		if info.Value != "us-east-1 (N. Virginia)" {
			t.Errorf("select default Value = %q, want current option", info.Value)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select hover")
		settleAccept(tt)
		info := trigger(tt)
		tt.MoveTo(info.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select pressed")
		settleAccept(tt)
		info := trigger(tt)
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
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := trigger(tt); !info.Focused {
			t.Errorf("select Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select disabled")
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("select disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-west-2 (Oregon)") }, "select selected")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "us-west-2 (Oregon)" {
			t.Errorf("select selected Value = %q", info.Value)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: ") }, "select empty")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "Select region" {
			t.Errorf("select empty Value = %q, want placeholder", info.Value)
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: ") }, "select error")
		settleAccept(tt)
		if !deepHasText(tt, "Select a region.") {
			t.Errorf("select error missing field error text: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select open")
		settleAccept(tt)
		info := trigger(tt)
		center := info.Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		tt.Release(center)
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "select open panel")
		settleAccept(tt)
		if after := trigger(tt); !after.Expanded {
			t.Errorf("select open trigger not expanded: %+v", after)
		}
		if sel, ok := tt.AccessByRole(ui.RoleListItem, "us-east-1 (N. Virginia)"); !ok || !sel.Selected {
			t.Errorf("select open selected option = %+v ok=%v", sel, ok)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select typeahead")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "select typeahead open")
		tt.Key(0, ui.KeyE)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "eu-west-1 (Ireland)")
			return ok && opt.Focused
		}, "select typeahead focus eu-west")
		settleAccept(tt)
		opt, ok := tt.AccessByRole(ui.RoleListItem, "eu-west-1 (Ireland)")
		if !ok || !opt.Selected || !opt.Focused {
			t.Errorf("select typeahead option = %+v ok=%v", opt, ok)
		}
		add(tt, "typeahead")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select keyboard-enter")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "select enter open")
		tt.Key(0, ui.KeyE)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: eu-west-1 (Ireland)") }, "select enter value")
		settleAccept(tt)
		info := trigger(tt)
		if info.Expanded {
			t.Errorf("select enter should close panel: %+v", info)
		}
		if info.Value != "eu-west-1 (Ireland)" {
			t.Errorf("select enter Value = %q", info.Value)
		}
		if _, ok := deepPickerPanel(tt); ok {
			t.Errorf("select enter panel still present")
		}
		add(tt, "keyboard-enter")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select open motion")
		settleAccept(tt)
		info := trigger(tt)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Release(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("select open still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); !ok {
			t.Errorf("select open motion panel missing at end")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active: us-east-1 (N. Virginia)") }, "select select motion")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "select motion open")
		tt.Key(0, ui.KeyE)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "eu-west-1 (Ireland)")
			return ok && opt.Focused
		}, "select motion eu-west")
		settleAccept(tt)
		runAcceptMotion(tt, "select", func() {
			tt.Key(0, ui.KeyEnter)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("select select motion still animating at 1200ms")
		}
		if !deepHasText(tt, "Active: eu-west-1 (Ireland)") {
			t.Errorf("select select motion final texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepMultiSelect(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "multi-select", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "multi-select", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "multi-select", theme, state)})
	}
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RolePopUpButton, ui.RoleComboBox}, "Reviewers")
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi default")
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable || info.Expanded || info.Value != "Nathan, Olivia" {
			t.Errorf("multi default ARIA = %+v", info)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear selection"); ok {
			t.Errorf("multi default popupbutton children should be presentational; Clear selection must not be a separate accessible button")
		}
		if !tt.HasExactText("Clear selection") {
			t.Errorf("multi default missing visible Clear selection text")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No reviewers assigned") }, "multi empty")
		settleAccept(tt)
		info := trigger(tt)
		if info.Value != "Choose reviewers..." {
			t.Errorf("multi empty Value = %q, want placeholder", info.Value)
		}
		if tt.HasExactText("Clear selection") {
			t.Errorf("multi empty should hide Clear selection")
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "many"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Daniel, Olivia") }, "multi many")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "Nathan, Daniel, Olivia" {
			t.Errorf("multi many Value = %q", info.Value)
		}
		if !deepHasText(tt, "+1") {
			t.Errorf("multi many missing +1 overflow pill; texts=%q", tt.Texts())
		}
		add(tt, "many")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi hover")
		settleAccept(tt)
		tt.MoveTo(trigger(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi pressed")
		settleAccept(tt)
		info := trigger(tt)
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
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := trigger(tt); !info.Focused {
			t.Errorf("multi Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi disabled")
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("multi disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No reviewers assigned") }, "multi error")
		settleAccept(tt)
		if !deepHasText(tt, "Choose at least one reviewer.") {
			t.Errorf("multi error missing field error text: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi open")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		tt.Release(center)
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "multi open panel")
		settleAccept(tt)
		if info := trigger(tt); !info.Expanded {
			t.Errorf("multi open trigger not expanded: %+v", info)
		}
		for _, name := range []string{"Nathan", "Daniel", "Olivia", "Marcus", "Chloe", "Ava"} {
			if _, ok := tt.AccessByRole(ui.RoleListItem, name); !ok {
				t.Errorf("multi open missing option %q", name)
			}
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi keyboard-toggle")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "multi down open")
		tt.Key(0, ui.KeyDown)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "Daniel")
			return ok && opt.Focused
		}, "multi down focus Daniel")
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "Daniel")
			return ok && opt.Selected
		}, "multi keyboard toggle")
		settleAccept(tt)
		if opt, ok := tt.AccessByRole(ui.RoleListItem, "Daniel"); !ok || !opt.Selected {
			t.Errorf("multi keyboard toggle option Daniel = %+v ok=%v", opt, ok)
		}
		if !deepHasText(tt, "Assigned: Nathan, Daniel, Olivia") {
			t.Errorf("multi keyboard-toggle value order texts = %q", tt.Texts())
		}
		add(tt, "keyboard-toggle")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi removed")
		settleAccept(tt)
		deepClickLabel(t, tt, "Remove Olivia")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan") }, "multi removed text")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "Nathan" {
			t.Errorf("multi removed Value = %q", info.Value)
		}
		if deepHasText(tt, "Remove Olivia") {
			t.Errorf("multi removed still shows Olivia chip")
		}
		add(tt, "removed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi cleared")
		settleAccept(tt)
		deepClickLabel(t, tt, "Clear selection")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No reviewers assigned") }, "multi cleared text")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "Choose reviewers..." {
			t.Errorf("multi cleared Value = %q", info.Value)
		}
		add(tt, "cleared")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi open motion")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Release(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("multi open still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); !ok {
			t.Errorf("multi open motion panel missing at end")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Assigned: Nathan, Olivia") }, "multi toggle motion")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		tt.Release(center)
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "multi toggle open")
		settleAccept(tt)
		opt, ok := tt.AccessByRole(ui.RoleListItem, "Daniel")
		var optCenter ui.Point
		if ok {
			optCenter = opt.Bounds.Center()
		} else {
			t.Errorf("multi toggle missing Daniel option")
		}
		runAcceptMotion(tt, "toggle", func() {
			if ok {
				tt.MoveTo(optCenter)
				tt.Frame()
				tt.ClickAt(optCenter)
			}
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("multi toggle still animating at 1200ms")
		}
		if !deepHasText(tt, "Assigned: Nathan, Daniel, Olivia") {
			t.Errorf("multi toggle final texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepListbox(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "listbox", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "listbox", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "listbox", theme, state)})
	}
	list := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleList}, "Export format")
	}
	option := func(tt *ui.Tester, name string) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, name)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox default")
		settleAccept(tt)
		if info := list(tt); !info.Focusable || info.Role != ui.RoleList {
			t.Errorf("listbox default ARIA = %+v", info)
		}
		if opt := option(tt, "PNG"); !opt.Selected || opt.Focusable {
			t.Errorf("listbox default PNG = %+v", opt)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox hover")
		settleAccept(tt)
		tt.MoveTo(option(tt, "JPEG").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox pressed")
		settleAccept(tt)
		center := option(tt, "JPEG").Bounds.Center()
		tt.MoveTo(center)
		tt.Frame()
		tt.Press(center, 0)
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("listbox Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox disabled")
		settleAccept(tt)
		if opt := option(tt, "JPEG"); !opt.Disabled {
			t.Errorf("listbox disabled option JPEG = %+v", opt)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox selected")
		settleAccept(tt)
		if opt := option(tt, "WebP"); !opt.Selected {
			t.Errorf("listbox selected WebP = %+v", opt)
		}
		if opt := option(tt, "PNG"); opt.Selected {
			t.Errorf("listbox selected PNG still selected = %+v", opt)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox empty")
		settleAccept(tt)
		if info := list(tt); info.Bounds.H <= 0 {
			t.Errorf("listbox empty container collapsed: %+v", info)
		}
		if _, ok := tt.AccessByRole(ui.RoleListItem, "PNG"); ok {
			t.Errorf("listbox empty still has PNG option")
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox keyboard-enter")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "JPEG")
			return ok && opt.Focused
		}, "listbox down focus JPEG")
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "JPEG")
			return ok && opt.Selected
		}, "listbox enter select JPEG")
		settleAccept(tt)
		if opt := option(tt, "JPEG"); !opt.Selected {
			t.Errorf("listbox keyboard-enter JPEG = %+v", opt)
		}
		add(tt, "keyboard-enter")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox typeahead")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyS)
		deepWait(t, tt, ins, func() bool {
			opt, ok := tt.AccessByRole(ui.RoleListItem, "SVG")
			return ok && opt.Focused
		}, "listbox typeahead SVG")
		settleAccept(tt)
		if opt := option(tt, "SVG"); !opt.Focused {
			t.Errorf("listbox typeahead SVG = %+v", opt)
		}
		add(tt, "keyboard-typeahead")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Export format") }, "listbox select motion")
		settleAccept(tt)
		jp := option(tt, "JPEG")
		center := jp.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("listbox select still animating at 1200ms")
		}
		if opt := option(tt, "JPEG"); !opt.Selected {
			t.Errorf("listbox select motion JPEG = %+v", opt)
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCombobox(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "combobox", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "combobox", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "combobox", theme, state)})
	}
	editor := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleComboBox, ui.RoleTextField}, "Owner")
	}
	shellHover := ui.Point{X: 29, Y: 46}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox default")
		settleAccept(tt)
		info := editor(tt)
		if info.Disabled || !info.Focusable || info.Value != "Daniel" || info.Expanded {
			t.Errorf("combobox default ARIA = %+v", info)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); !ok {
			t.Errorf("combobox default missing Clear")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox hover")
		settleAccept(tt)
		tt.MoveTo(shellHover)
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := editor(tt); !info.Focused {
			t.Errorf("combobox Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		if info := editor(tt); info.Expanded {
			t.Errorf("combobox Tab focus opens panel; reference stays closed: %+v", info)
		}
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox disabled")
		settleAccept(tt)
		if info := editor(tt); !info.Disabled {
			t.Errorf("combobox disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: ") }, "combobox empty")
		settleAccept(tt)
		if info := editor(tt); info.Value != "" {
			t.Errorf("combobox empty Value = %q", info.Value)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); ok {
			t.Errorf("combobox empty should hide Clear")
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Olivia") }, "combobox selected")
		settleAccept(tt)
		if info := editor(tt); info.Value != "Olivia" {
			t.Errorf("combobox selected Value = %q", info.Value)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: ") }, "combobox error")
		settleAccept(tt)
		if !deepHasText(tt, "Owner is required.") {
			t.Errorf("combobox error missing field error text: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox open")
		settleAccept(tt)
		deepClickLabel(t, tt, "Toggle options")
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "combobox open panel")
		settleAccept(tt)
		for _, name := range []string{"Nathan", "Daniel", "Olivia", "Marcus", "Chloe", "Ava"} {
			if _, ok := tt.AccessByRole(ui.RoleListItem, name); !ok {
				t.Errorf("combobox open missing option %q", name)
			}
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox filtered")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("ol")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "ol" {
				return false
			}
			if _, ok := tt.AccessByRole(ui.RoleListItem, "Olivia"); ok {
				return true
			}
			return tt.HasExactText("No matches")
		}, "combobox typed ol")
		settleAccept(tt)
		if info := editor(tt); info.Value != "ol" {
			t.Errorf("combobox filtered Value = %q", info.Value)
		}
		if _, ok := tt.AccessByRole(ui.RoleListItem, "Olivia"); !ok {
			t.Errorf("combobox filtered missing Olivia option; texts=%q", tt.Texts())
		}
		if !deepHasText(tt, "owner: Daniel") {
			t.Errorf("combobox filtered changed committed value; texts=%q", tt.Texts())
		}
		add(tt, "filtered")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox enter")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("ol")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "ol" {
				return false
			}
			if _, ok := tt.AccessByRole(ui.RoleListItem, "Olivia"); ok {
				return true
			}
			return tt.HasExactText("No matches")
		}, "combobox enter typed ol")
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Olivia") }, "combobox enter value")
		settleAccept(tt)
		info := editor(tt)
		if info.Value != "Olivia" || info.Expanded {
			t.Errorf("combobox keyboard-enter ARIA = %+v", info)
		}
		if _, ok := deepPickerPanel(tt); ok {
			t.Errorf("combobox keyboard-enter panel still present")
		}
		add(tt, "keyboard-enter")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox open motion")
		settleAccept(tt)
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Toggle options")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("combobox open still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); !ok {
			t.Errorf("combobox open motion panel missing at end")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "owner: Daniel") }, "combobox close motion")
		settleAccept(tt)
		deepClickLabel(t, tt, "Toggle options")
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "combobox close open")
		settleAccept(tt)
		runAcceptMotion(tt, "close", func() {
			tt.Key(0, ui.KeyEscape)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("combobox close still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); ok {
			t.Errorf("combobox close panel still present; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepAutocomplete(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "autocomplete", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "autocomplete", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "autocomplete", theme, state)})
	}
	editor := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleComboBox, ui.RoleTextField}, "Action")
	}
	shellHover := ui.Point{X: 29, Y: 46}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy") }, "autocomplete default")
		settleAccept(tt)
		info := editor(tt)
		if info.Disabled || !info.Focusable || info.Value != "deploy" || info.Expanded {
			t.Errorf("autocomplete default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: ") }, "autocomplete empty")
		settleAccept(tt)
		if info := editor(tt); info.Value != "" {
			t.Errorf("autocomplete empty Value = %q", info.Value)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Clear"); ok {
			t.Errorf("autocomplete empty should hide Clear")
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: rollback-release") }, "autocomplete selected")
		settleAccept(tt)
		if info := editor(tt); info.Value != "rollback-release" {
			t.Errorf("autocomplete selected Value = %q", info.Value)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy") }, "autocomplete hover")
		settleAccept(tt)
		tt.MoveTo(shellHover)
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy") }, "autocomplete focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := editor(tt); !info.Focused {
			t.Errorf("autocomplete Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		if info := editor(tt); info.Expanded {
			t.Errorf("autocomplete Tab focus opens panel; reference stays closed: %+v", info)
		}
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy") }, "autocomplete disabled")
		settleAccept(tt)
		if info := editor(tt); !info.Disabled {
			t.Errorf("autocomplete disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: ") }, "autocomplete error")
		settleAccept(tt)
		if !deepHasText(tt, "Enter an action.") {
			t.Errorf("autocomplete error missing field error text: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: ") }, "autocomplete open")
		settleAccept(tt)
		deepClickLabel(t, tt, "Toggle options")
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "autocomplete open panel")
		settleAccept(tt)
		for _, name := range []string{"deploy-prod", "deploy-staging", "rollback-release", "scale-workers", "tail-logs"} {
			if _, ok := tt.AccessByRole(ui.RoleListItem, name); !ok {
				t.Errorf("autocomplete open missing option %q", name)
			}
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy") }, "autocomplete filtered")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("-p")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "-p" {
				return false
			}
			if _, ok := tt.AccessByRole(ui.RoleListItem, "deploy-prod"); ok {
				return true
			}
			return tt.HasExactText("No matches")
		}, "autocomplete typed -p")
		settleAccept(tt)
		if info := editor(tt); info.Value != "-p" {
			t.Errorf("autocomplete filtered Value = %q", info.Value)
		}
		if opt, ok := tt.AccessByRole(ui.RoleListItem, "deploy-prod"); !ok || !opt.Selected {
			t.Errorf("autocomplete filtered deploy-prod = %+v ok=%v", opt, ok)
		}
		add(tt, "filtered")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy") }, "autocomplete enter")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Type("-p")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "-p" {
				return false
			}
			if _, ok := tt.AccessByRole(ui.RoleListItem, "deploy-prod"); ok {
				return true
			}
			return tt.HasExactText("No matches")
		}, "autocomplete enter typed -p")
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: deploy-prod") }, "autocomplete enter value")
		settleAccept(tt)
		info := editor(tt)
		if info.Value != "deploy-prod" || info.Expanded {
			t.Errorf("autocomplete keyboard-enter ARIA = %+v", info)
		}
		if _, ok := deepPickerPanel(tt); ok {
			t.Errorf("autocomplete keyboard-enter panel still present")
		}
		add(tt, "keyboard-enter")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: ") }, "autocomplete open motion")
		settleAccept(tt)
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Toggle options")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("autocomplete open still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); !ok {
			t.Errorf("autocomplete open motion panel missing at end")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "action: ") }, "autocomplete close motion")
		settleAccept(tt)
		deepClickLabel(t, tt, "Toggle options")
		deepWait(t, tt, ins, func() bool {
			_, ok := deepPickerPanel(tt)
			return ok
		}, "autocomplete close open")
		settleAccept(tt)
		runAcceptMotion(tt, "close", func() {
			tt.Key(0, ui.KeyEscape)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("autocomplete close still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); ok {
			t.Errorf("autocomplete close panel still present; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTagInput(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "tag-input", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "tag-input", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "tag-input", theme, state)})
	}
	editor := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleComboBox, ui.RoleTextField}, "Labels")
	}
	shellHover := ui.Point{X: 324, Y: 45}
	focusEditor := func(tt *ui.Tester) ui.Point {
		center := editor(tt).Bounds.Center()
		if center.X != 0 || center.Y != 0 {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			tt.Frame()
		}
		return center
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag default")
		settleAccept(tt)
		info := editor(tt)
		if info.Disabled || !info.Focusable || info.Role != ui.RoleComboBox || info.Value != "" {
			t.Errorf("tag-input default editor ARIA = %+v (reference RoleComboBox with suggestions)", info)
		}
		for _, name := range []string{"Remove Design", "Remove Platform"} {
			if btn, ok := tt.AccessByRole(ui.RoleButton, name); !ok || btn.Focusable {
				t.Errorf("tag-input remove %q = %+v ok=%v (reference KeepFocus non-tabbable)", name, btn, ok)
			}
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: ") }, "tag empty")
		settleAccept(tt)
		if info := editor(tt); info.Value != "" {
			t.Errorf("tag-input empty editor = %+v", info)
		}
		if _, ok := tt.AccessByRole(ui.RoleButton, "Remove Design"); ok {
			t.Errorf("tag-input empty still shows Remove Design")
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "many"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform, Security, Performance") }, "tag many")
		settleAccept(tt)
		add(tt, "many")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag hover")
		settleAccept(tt)
		tt.MoveTo(shellHover)
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := editor(tt); !info.Focused {
			t.Errorf("tag-input Tab focus did not reach editor: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag disabled")
		settleAccept(tt)
		if info := editor(tt); !info.Disabled {
			t.Errorf("tag-input disabled editor = %+v", info)
		}
		if btn, ok := tt.AccessByRole(ui.RoleButton, "Remove Design"); !ok || !btn.Disabled {
			t.Errorf("tag-input disabled remove = %+v ok=%v", btn, ok)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: ") }, "tag error")
		settleAccept(tt)
		if !deepHasText(tt, "Add at least one label.") {
			t.Errorf("tag-input error missing field error text: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag suggestions")
		settleAccept(tt)
		focusEditor(tt)
		tt.Type("S")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "S" {
				return false
			}
			_, ok := tt.AccessByRole(ui.RoleListItem, "Security")
			return ok
		}, "tag typed S")
		settleAccept(tt)
		info := editor(tt)
		if info.Value != "S" || !info.Expanded {
			t.Errorf("tag-input suggestions editor = %+v", info)
		}
		if opt, ok := tt.AccessByRole(ui.RoleListItem, "Security"); !ok || !opt.Focused {
			t.Errorf("tag-input suggestions Security = %+v ok=%v", opt, ok)
		}
		add(tt, "suggestions")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag keyboard-add")
		settleAccept(tt)
		focusEditor(tt)
		tt.Type("S")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "S" {
				return false
			}
			_, ok := tt.AccessByRole(ui.RoleListItem, "Security")
			return ok
		}, "tag add typed S")
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform, Security") }, "tag add Security")
		settleAccept(tt)
		info := editor(tt)
		if info.Value != "" || info.Expanded {
			t.Errorf("tag-input keyboard-add editor = %+v", info)
		}
		if _, ok := deepPickerPanel(tt); ok {
			t.Errorf("tag-input keyboard-add panel still present")
		}
		add(tt, "keyboard-add")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag backspace")
		settleAccept(tt)
		focusEditor(tt)
		tt.Key(0, ui.KeyBackspace)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design") }, "tag backspace removed Platform")
		settleAccept(tt)
		if !deepHasText(tt, "tags: Design") {
			t.Errorf("tag-input keyboard-backspace texts = %q", tt.Texts())
		}
		add(tt, "keyboard-backspace")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag removed")
		settleAccept(tt)
		deepClickLabel(t, tt, "Remove Design")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Platform") }, "tag removed Design")
		settleAccept(tt)
		if !deepHasText(tt, "tags: Platform") {
			t.Errorf("tag-input removed texts = %q", tt.Texts())
		}
		add(tt, "removed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag open motion")
		settleAccept(tt)
		center := editor(tt).Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			if center.X != 0 || center.Y != 0 {
				tt.MoveTo(center)
				tt.Frame()
				tt.ClickAt(center)
				tt.Frame()
			}
			tt.Type("S")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tag-input open still animating at 1200ms")
		}
		if _, ok := deepPickerPanel(tt); !ok {
			t.Errorf("tag-input open motion panel missing at end")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag add motion")
		settleAccept(tt)
		focusEditor(tt)
		tt.Type("S")
		deepWait(t, tt, ins, func() bool {
			if editor(tt).Value != "S" {
				return false
			}
			_, ok := tt.AccessByRole(ui.RoleListItem, "Security")
			return ok
		}, "tag add motion typed S")
		settleAccept(tt)
		runAcceptMotion(tt, "add", func() {
			tt.Key(0, ui.KeyEnter)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tag-input add still animating at 1200ms")
		}
		if !deepHasText(tt, "tags: Design, Platform, Security") {
			t.Errorf("tag-input add motion final texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "tags: Design, Platform") }, "tag remove motion")
		settleAccept(tt)
		rm := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Remove Design")
		center := rm.Bounds.Center()
		runAcceptMotion(tt, "remove", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tag-input remove still animating at 1200ms")
		}
		if !deepHasText(tt, "tags: Platform") {
			t.Errorf("tag-input remove motion final texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

// --- Wave 4 UIArc Dates & Color deep fixtures ---

func deepDatesDay(tt *ui.Tester, name string) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if a.Bounds.W <= 0 || a.Bounds.H <= 0 {
			continue
		}
		if a.Role != ui.RoleButton && a.Role != ui.RoleCell && a.Role != ui.RoleOption && a.Role != ui.RoleListItem {
			continue
		}
		if a.Name == name || strings.HasSuffix(a.Name, name) {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func deepDatesRequireDay(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	if info, ok := deepDatesDay(tt, name); ok {
		return info
	}
	t.Errorf("missing calendar day %q; all=%+v", name, tt.AccessAll())
	return ui.AccessInfo{}
}

func deepDatesPress(t *testing.T, tt *ui.Tester, info ui.AccessInfo, what string) {
	t.Helper()
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		t.Errorf("press %s: empty bounds", what)
		return
	}
	center := info.Bounds.Center()
	tt.MoveTo(center)
	tt.Frame()
	tt.Press(center, 0)
}

func deepDatesOpenTrigger(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, info ui.AccessInfo, wait func() bool, what string) {
	t.Helper()
	if info.Bounds.W <= 0 || info.Bounds.H <= 0 {
		t.Errorf("open %s: empty bounds", what)
		return
	}
	center := info.Bounds.Center()
	tt.MoveTo(center)
	tt.Frame()
	tt.Press(center, 0)
	tt.Release(center)
	deepWait(t, tt, ins, wait, what)
}

func (h *acceptHarness) deepCalendar(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "calendar", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "calendar", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "calendar", theme, state)})
	}
	root := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleTable, ui.RoleGroup}, "Release calendar")
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar default")
		settleAccept(tt)
		info := root(tt)
		if !info.Focusable || info.Disabled {
			t.Errorf("calendar default ARIA = %+v", info)
		}
		if day, ok := deepDatesDay(tt, "May 14, 2026"); !ok || !day.Checked {
			t.Errorf("calendar default selected day = %+v ok=%v", day, ok)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar hover")
		settleAccept(tt)
		day := deepDatesRequireDay(t, tt, "May 15, 2026")
		tt.MoveTo(day.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar pressed")
		settleAccept(tt)
		day := deepDatesRequireDay(t, tt, "May 15, 2026")
		deepDatesPress(t, tt, day, "calendar day")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := root(tt); !info.Focused {
			t.Errorf("calendar Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar disabled")
		settleAccept(tt)
		if info := root(tt); !info.Disabled {
			t.Errorf("calendar disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Selected: Wed, May 20, 2026") }, "calendar selected")
		settleAccept(tt)
		if day, ok := deepDatesDay(tt, "May 20, 2026"); !ok || !day.Checked {
			t.Errorf("calendar selected day = %+v ok=%v", day, ok)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar month-next")
		settleAccept(tt)
		next := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Next month")
		deepClickInfo(t, tt, next, "calendar Next month")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Selected: Sun, Jun 14, 2026") }, "calendar next month select")
		settleAccept(tt)
		add(tt, "month-next")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar keyboard-next")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Selected: Fri, May 15, 2026") }, "calendar keyboard next")
		settleAccept(tt)
		add(tt, "keyboard-next")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepTextPrefix(tt, "Selected: ") }, "calendar select motion")
		settleAccept(tt)
		day := deepDatesRequireDay(t, tt, "May 15, 2026")
		center := day.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("calendar select still animating at 1200ms")
		}
		if !deepHasText(tt, "Selected: Fri, May 15, 2026") {
			t.Errorf("calendar select final texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepRangeCalendar(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "range-calendar", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "range-calendar", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "range-calendar", theme, state)})
	}
	root := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleGroup, ui.RoleTable}, "Sprint window")
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range default")
		settleAccept(tt)
		info := root(tt)
		if !info.Focusable || info.Disabled {
			t.Errorf("range-calendar default ARIA = %+v", info)
		}
		for _, name := range []string{"May 14, 2026", "May 20, 2026"} {
			if day, ok := deepDatesDay(tt, name); !ok || !day.Checked {
				t.Errorf("range-calendar default endpoint %s = %+v ok=%v", name, day, ok)
			}
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range hover")
		settleAccept(tt)
		day := deepDatesRequireDay(t, tt, "May 17, 2026")
		tt.MoveTo(day.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range pressed")
		settleAccept(tt)
		day := deepDatesRequireDay(t, tt, "May 17, 2026")
		deepDatesPress(t, tt, day, "range day")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := root(tt); !info.Focused {
			t.Errorf("range-calendar Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range disabled")
		settleAccept(tt)
		if info := root(tt); !info.Disabled {
			t.Errorf("range-calendar disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 10 \u2013 May 16, 2026") }, "range selected")
		settleAccept(tt)
		if day, ok := deepDatesDay(tt, "May 10, 2026"); !ok || !day.Checked {
			t.Errorf("range-calendar selected day = %+v ok=%v", day, ok)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range preview")
		settleAccept(tt)
		day22 := deepDatesRequireDay(t, tt, "May 22, 2026")
		deepClickInfo(t, tt, day22, "range day22")
		tt.Frame()
		day26 := deepDatesRequireDay(t, tt, "May 26, 2026")
		tt.MoveTo(day26.Bounds.Center())
		deepWait(t, tt, ins, func() bool {
			d, ok := deepDatesDay(tt, "May 26, 2026")
			return ok && (d.Checked || d.Selected)
		}, "range preview 22..26")
		settleAccept(tt)
		if day, ok := deepDatesDay(tt, "May 26, 2026"); !ok || !day.Checked {
			t.Errorf("range-calendar preview endpoint = %+v ok=%v", day, ok)
		}
		add(tt, "range-preview")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range select")
		settleAccept(tt)
		day22 := deepDatesRequireDay(t, tt, "May 22, 2026")
		deepClickInfo(t, tt, day22, "range select 22")
		tt.Frame()
		day26 := deepDatesRequireDay(t, tt, "May 26, 2026")
		deepClickInfo(t, tt, day26, "range select 26")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 22 \u2013 May 26, 2026") }, "range select 22..26")
		settleAccept(tt)
		if !deepHasText(tt, "Range: May 22 \u2013 May 26, 2026") {
			t.Errorf("range-calendar select texts = %q", tt.Texts())
		}
		add(tt, "range-select")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range keyboard")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 15 \u2013 May 16, 2026") }, "range keyboard select")
		settleAccept(tt)
		if !deepHasText(tt, "Range: May 15 \u2013 May 16, 2026") {
			t.Errorf("range-calendar keyboard texts = %q", tt.Texts())
		}
		add(tt, "keyboard-select")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Range: May 14 \u2013 May 20, 2026") }, "range select motion")
		settleAccept(tt)
		day22 := deepDatesRequireDay(t, tt, "May 22, 2026")
		deepClickInfo(t, tt, day22, "range motion 22")
		tt.Frame()
		day26 := deepDatesRequireDay(t, tt, "May 26, 2026")
		center := day26.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("range-calendar select still animating at 1200ms")
		}
		if !deepHasText(tt, "Range: May 22 \u2013 May 26, 2026") {
			t.Errorf("range-calendar select motion texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDatePicker(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "date-picker", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "date-picker", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "date-picker", theme, state)})
	}
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RolePopUpButton, ui.RoleComboBox}, "Target date")
	}
	openWait := func(tt *ui.Tester) bool { return tt.HasExactText("May 2026") }
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker default")
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable || info.Expanded || info.Value != "5/14/2026" {
			t.Errorf("date-picker default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker hover")
		settleAccept(tt)
		tt.MoveTo(trigger(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, trigger(tt), "date-picker trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := trigger(tt); !info.Focused {
			t.Errorf("date-picker Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker disabled")
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("date-picker disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: (none)") }, "date-picker empty")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "Pick a date" {
			t.Errorf("date-picker empty Value = %q", info.Value)
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: (none)") }, "date-picker error")
		settleAccept(tt)
		if !deepHasText(tt, "Choose a date.") {
			t.Errorf("date-picker error missing field message: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-20") }, "date-picker selected")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "5/20/2026" {
			t.Errorf("date-picker selected Value = %q", info.Value)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker open")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-picker open")
		settleAccept(tt)
		info := trigger(tt)
		if !info.Expanded {
			t.Errorf("date-picker open trigger ARIA = %+v", info)
		}
		if cal := deepA11y(t, tt, []ui.AccessRole{ui.RoleTable, ui.RoleGroup}, "May 2026"); !cal.Focusable && cal.Bounds.W <= 0 {
			t.Errorf("date-picker open calendar = %+v", cal)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker select-day")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-picker select open")
		settleAccept(tt)
		day := deepDatesRequireDay(t, tt, "May 15, 2026")
		deepClickInfo(t, tt, day, "date-picker day15")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-15") }, "date-picker select day15")
		settleAccept(tt)
		if info := trigger(tt); info.Expanded || info.Value != "5/15/2026" {
			t.Errorf("date-picker select-day trigger = %+v", info)
		}
		add(tt, "select-day")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker keyboard-open")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return openWait(tt) }, "date-picker keyboard open")
		settleAccept(tt)
		add(tt, "keyboard-open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker keyboard-enter")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return openWait(tt) }, "date-picker enter open")
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-15") }, "date-picker keyboard enter")
		settleAccept(tt)
		add(tt, "keyboard-enter")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker cleared")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-picker clear open")
		settleAccept(tt)
		clear := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Clear")
		deepClickInfo(t, tt, clear, "date-picker Clear")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: (none)") }, "date-picker cleared")
		settleAccept(tt)
		if info := trigger(tt); info.Expanded || info.Value != "Pick a date" {
			t.Errorf("date-picker cleared trigger = %+v", info)
		}
		add(tt, "cleared")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker open motion")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Release(center)
			deepWait(t, tt, ins, func() bool { return openWait(tt) }, "date-picker open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("date-picker open still animating at 1200ms")
		}
		if !openWait(tt) {
			t.Errorf("date-picker open motion calendar missing; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Committed: 2026-05-14") }, "date-picker close motion")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-picker close open")
		settleAccept(tt)
		runAcceptMotion(tt, "close", func() {
			tt.Key(0, ui.KeyEscape)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("date-picker close still animating at 1200ms")
		}
		if openWait(tt) {
			t.Errorf("date-picker close panel still open; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDateRangePicker(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "date-range-picker", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "date-range-picker", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "date-range-picker", theme, state)})
	}
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RolePopUpButton, ui.RoleComboBox}, "Reporting window")
	}
	openWait := func(tt *ui.Tester) bool { return tt.HasExactText("Last 7 days") }
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range default")
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable || info.Expanded || info.Value != "5/14/2026\u2009\u2013\u20095/28/2026" {
			t.Errorf("date-range-picker default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range hover")
		settleAccept(tt)
		tt.MoveTo(trigger(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, trigger(tt), "date-range trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := trigger(tt); !info.Focused {
			t.Errorf("date-range-picker Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range disabled")
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("date-range-picker disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: (none)..(none)") }, "date-range empty")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "Choose dates" {
			t.Errorf("date-range-picker empty Value = %q", info.Value)
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: (none)..(none)") }, "date-range error")
		settleAccept(tt)
		if !deepHasText(tt, "Choose a date range.") {
			t.Errorf("date-range-picker error missing field message: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-10..2026-05-16") }, "date-range selected")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "5/10/2026\u2009\u2013\u20095/16/2026" {
			t.Errorf("date-range-picker selected Value = %q", info.Value)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range open")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-range open")
		settleAccept(tt)
		if info := trigger(tt); !info.Expanded {
			t.Errorf("date-range-picker open trigger ARIA = %+v", info)
		}
		for _, name := range []string{"Last 7 days", "Last 30 days", "This month"} {
			if _, ok := tt.AccessByRole(ui.RoleButton, name); !ok {
				t.Errorf("date-range-picker open missing preset %q", name)
			}
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range preview")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-range preview open")
		settleAccept(tt)
		day18 := deepDatesRequireDay(t, tt, "May 18, 2026")
		deepClickInfo(t, tt, day18, "date-range day18")
		tt.Frame()
		day22 := deepDatesRequireDay(t, tt, "May 22, 2026")
		tt.MoveTo(day22.Bounds.Center())
		deepWait(t, tt, ins, func() bool {
			d, ok := deepDatesDay(tt, "May 22, 2026")
			return ok && (d.Checked || d.Selected)
		}, "date-range preview 18..22")
		settleAccept(tt)
		if day, ok := deepDatesDay(tt, "May 22, 2026"); !ok || !day.Checked {
			t.Errorf("date-range-picker preview endpoint = %+v ok=%v", day, ok)
		}
		add(tt, "preview")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range select")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-range select open")
		settleAccept(tt)
		day18 := deepDatesRequireDay(t, tt, "May 18, 2026")
		deepClickInfo(t, tt, day18, "date-range select 18")
		tt.Frame()
		day22 := deepDatesRequireDay(t, tt, "May 22, 2026")
		deepClickInfo(t, tt, day22, "date-range select 22")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-18..2026-05-22") }, "date-range select 18..22")
		settleAccept(tt)
		if !deepHasText(tt, "range: 2026-05-18..2026-05-22") {
			t.Errorf("date-range-picker select texts = %q", tt.Texts())
		}
		add(tt, "range-select")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range keyboard-open")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		deepWait(t, tt, ins, func() bool { return openWait(tt) }, "date-range keyboard open")
		settleAccept(tt)
		add(tt, "keyboard-open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range cleared")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-range clear open")
		settleAccept(tt)
		clear := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Clear")
		deepClickInfo(t, tt, clear, "date-range Clear")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: (none)..(none)") }, "date-range cleared")
		settleAccept(tt)
		if info := trigger(tt); info.Expanded || info.Value != "Choose dates" {
			t.Errorf("date-range-picker cleared trigger = %+v", info)
		}
		add(tt, "cleared")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range open motion")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Release(center)
			deepWait(t, tt, ins, func() bool { return openWait(tt) }, "date-range open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("date-range open still animating at 1200ms")
		}
		if !openWait(tt) {
			t.Errorf("date-range open motion panel missing; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "range: 2026-05-14..2026-05-28") }, "date-range close motion")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "date-range close open")
		settleAccept(tt)
		runAcceptMotion(tt, "close", func() {
			tt.Key(0, ui.KeyEscape)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("date-range close still animating at 1200ms")
		}
		if openWait(tt) {
			t.Errorf("date-range close panel still open; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTimePicker(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "time-picker", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "time-picker", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "time-picker", theme, state)})
	}
	root := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleGroup}, "Publish time")
	}
	hours := func(tt *ui.Tester) ui.AccessInfo {
		if info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleStepper, ui.RoleSlider}, "Publish time hours"); ok {
			return info
		}
		if info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleGroup, ui.RoleButton}, "Hours"); ok {
			return info
		}
		t.Errorf("missing time-picker hours segment; all=%+v", tt.AccessAll())
		return ui.AccessInfo{}
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker default")
		settleAccept(tt)
		seg := hours(tt)
		if seg.Role != ui.RoleStepper || seg.Name != "Publish time hours" || !seg.Focusable || seg.Disabled {
			t.Errorf("time-picker default hours ARIA = %+v", seg)
		}
		if !deepHasText(tt, "AM") {
			t.Errorf("time-picker default missing AM period; texts=%q", tt.Texts())
		}
		_ = root
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker hover")
		settleAccept(tt)
		tt.MoveTo(root(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, hours(tt), "time-picker hours")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if seg := hours(tt); !seg.Focused {
			t.Errorf("time-picker Tab focus failed: %+v", seg)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker disabled")
		settleAccept(tt)
		if seg := hours(tt); !seg.Disabled {
			t.Errorf("time-picker disabled hours = %+v", seg)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker step")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyUp)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 11:30") }, "time-picker keyboard step")
		settleAccept(tt)
		if !deepHasText(tt, "clock: 11:30") {
			t.Errorf("time-picker keyboard-step texts = %q", tt.Texts())
		}
		add(tt, "keyboard-step")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker period")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		tt.Key(0, ui.KeyUp)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 22:30") }, "time-picker keyboard period")
		settleAccept(tt)
		if !deepHasText(tt, "clock: 22:30") {
			t.Errorf("time-picker keyboard-period texts = %q", tt.Texts())
		}
		add(tt, "keyboard-period")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker type")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.Key9)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 09:30") }, "time-picker keyboard type")
		settleAccept(tt)
		if !deepHasText(tt, "clock: 09:30") {
			t.Errorf("time-picker keyboard-type texts = %q", tt.Texts())
		}
		add(tt, "keyboard-type")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "error"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker error")
		settleAccept(tt)
		if !deepHasText(tt, "Time is unavailable.") {
			t.Errorf("time-picker error missing field message: %q", tt.Texts())
		}
		add(tt, "error")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "clock: 10:30") }, "time-picker focus motion")
		settleAccept(tt)
		runAcceptMotion(tt, "focus", func() {
			tt.Key(0, ui.KeyTab)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("time-picker focus still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepColorPicker(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "color-picker", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "color-picker", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "color-picker", theme, state)})
	}
	root := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleGroup}, "Brand accent")
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker default")
		settleAccept(tt)
		if info := root(tt); info.Disabled || info.Focusable {
			t.Errorf("color-picker default root ARIA = %+v", info)
		}
		sat := deepA11y(t, tt, []ui.AccessRole{ui.RoleSlider}, "Saturation")
		if sat.Role != ui.RoleSlider || sat.Min != 0 || sat.Max != 100 || sat.Step != 1 {
			t.Errorf("color-picker default Saturation = %+v", sat)
		}
		for _, name := range []string{"Hue", "Opacity"} {
			if info := deepA11y(t, tt, []ui.AccessRole{ui.RoleSlider}, name); info.Role != ui.RoleSlider {
				t.Errorf("color-picker default slider %s = %+v", name, info)
			}
		}
		if hex := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField, ui.RoleComboBox}, "Hex"); hex.Value != "#3b82f6" {
			t.Errorf("color-picker default Hex = %+v", hex)
		}
		if blue := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Blue"); !blue.Checked || blue.Description != "Blue" {
			t.Errorf("color-picker default Blue swatch = %+v", blue)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker hover")
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Violet")
		tt.MoveTo(sw.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker pressed")
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Blue")
		deepDatesPress(t, tt, sw, "color-picker Blue swatch")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if sat := deepA11y(t, tt, []ui.AccessRole{ui.RoleSlider}, "Saturation"); !sat.Focused {
			t.Errorf("color-picker Tab focus failed: %+v", sat)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker disabled")
		settleAccept(tt)
		if info := root(tt); !info.Disabled {
			t.Errorf("color-picker disabled root = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #7747ff") }, "color-picker selected")
		settleAccept(tt)
		if violet := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Violet"); !violet.Checked {
			t.Errorf("color-picker selected Violet swatch = %+v", violet)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker hex-focus")
		settleAccept(tt)
		hex := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField, ui.RoleComboBox}, "Hex")
		deepClickInfo(t, tt, hex, "color-picker Hex")
		settleAccept(tt)
		if after := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField, ui.RoleComboBox}, "Hex"); !after.Focused {
			t.Errorf("color-picker hex focus failed: %+v", after)
		}
		add(tt, "hex-focus")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker keyboard-step")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3980f6") }, "color-picker keyboard step")
		settleAccept(tt)
		if !deepHasText(tt, "color-picker: #3980f6") {
			t.Errorf("color-picker keyboard-step texts = %q", tt.Texts())
		}
		add(tt, "keyboard-step")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-picker: #3b82f6") }, "color-picker select motion")
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Violet")
		center := sw.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("color-picker select still animating at 1200ms")
		}
		if !deepHasText(tt, "color-picker: #7747ff") {
			t.Errorf("color-picker select final texts = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepColorWell(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "color-well", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "color-well", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "color-well", theme, state)})
	}
	trigger := func(tt *ui.Tester) ui.AccessInfo {
		return deepA11y(t, tt, []ui.AccessRole{ui.RoleColorWell, ui.RoleComboBox}, "Status tint")
	}
	openWait := func(tt *ui.Tester) bool { return tt.HasExactText("Saturation") }
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well default")
		settleAccept(tt)
		info := trigger(tt)
		if info.Disabled || !info.Focusable || info.Expanded || info.Value != "#10b981" {
			t.Errorf("color-well default ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well hover")
		settleAccept(tt)
		tt.MoveTo(trigger(tt).Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, trigger(tt), "color-well trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := trigger(tt); !info.Focused {
			t.Errorf("color-well Tab focus failed: %+v", info)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well disabled")
		settleAccept(tt)
		if info := trigger(tt); !info.Disabled {
			t.Errorf("color-well disabled ARIA = %+v", info)
		}
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #7747ff / #7747ff") }, "color-well selected")
		settleAccept(tt)
		if info := trigger(tt); info.Value != "#7747ff" {
			t.Errorf("color-well selected ARIA = %+v", info)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well open")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "color-well open")
		settleAccept(tt)
		if info := trigger(tt); !info.Expanded {
			t.Errorf("color-well open trigger ARIA = %+v", info)
		}
		if picker := deepA11y(t, tt, []ui.AccessRole{ui.RoleGroup}, "Status tint"); picker.Bounds.W <= 0 {
			t.Errorf("color-well open picker = %+v", picker)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well open-swatch")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "color-well swatch open")
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Violet")
		deepClickInfo(t, tt, sw, "color-well Violet swatch")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #7747ff / #7747ff") }, "color-well swatch select")
		settleAccept(tt)
		if violet := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Violet"); !violet.Checked {
			t.Errorf("color-well open-swatch Violet = %+v", violet)
		}
		add(tt, "open-swatch")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well closed")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "color-well escape open")
		settleAccept(tt)
		tt.Key(0, ui.KeyEscape)
		deepWait(t, tt, ins, func() bool { return !openWait(tt) }, "color-well closed")
		settleAccept(tt)
		if info := trigger(tt); info.Expanded {
			t.Errorf("color-well closed trigger still expanded: %+v", info)
		}
		add(tt, "closed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well open motion")
		settleAccept(tt)
		center := trigger(tt).Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
			tt.Release(center)
			deepWait(t, tt, ins, func() bool { return openWait(tt) }, "color-well open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("color-well open still animating at 1200ms")
		}
		if !openWait(tt) {
			t.Errorf("color-well open motion picker missing; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "color-well: #10b981 / #7747ff") }, "color-well close motion")
		settleAccept(tt)
		deepDatesOpenTrigger(t, tt, ins, trigger(tt), func() bool { return openWait(tt) }, "color-well close open")
		settleAccept(tt)
		runAcceptMotion(tt, "close", func() {
			tt.Key(0, ui.KeyEscape)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("color-well close still animating at 1200ms")
		}
		if openWait(tt) {
			t.Errorf("color-well close picker still open; texts=%q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

// --- Wave 4 UIArc Tables & Lists deep fixtures ---

func deepTLFocus(t *testing.T, tt *ui.Tester, name string) bool {
	t.Helper()
	if err := tt.Focus(name); err != nil {
		t.Errorf("focus %q failed: %v", name, err)
		return false
	}
	tt.Frame()
	return true
}

func deepTLPoint(tt *ui.Tester, role ui.AccessRole, name string) (ui.Point, bool) {
	if info, ok := deepTryA11y(tt, []ui.AccessRole{role}, name); ok && info.Bounds.W > 0 && info.Bounds.H > 0 {
		return info.Bounds.Center(), true
	}
	return ui.Point{}, false
}

func deepTLStatus(tt *ui.Tester, want string, prefix bool) bool {
	for _, s := range tt.Texts() {
		if (prefix && strings.HasPrefix(s, want)) || (!prefix && s == want) {
			return true
		}
	}
	return false
}

func deepTLRowOrderTop(tt *ui.Tester, top string, other string) bool {
	a, okA := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, top)
	b, okB := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, other)
	return okA && okB && a.Bounds.W > 0 && b.Bounds.W > 0 && a.Bounds.Y < b.Bounds.Y
}

func (h *acceptHarness) deepTreeTable(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "tree-table", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "tree-table", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "tree-table", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table default")
		settleAccept(tt)
		// Reference tree-table exposes the named panel as a generic role and
		// the focusable body list as an unnamed RoleTreeGrid.
		if info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleGroup}, "Service spend"); !ok || info.Bounds.W <= 0 {
			t.Errorf("tree-table default panel = %+v ok=%v", info, ok)
		}
		if info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTreeGrid}, ""); !ok || info.Bounds.W <= 0 || !info.Focusable {
			t.Errorf("tree-table default treegrid = %+v ok=%v", info, ok)
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, "Platform"); !ok {
			t.Errorf("tree-table default missing Platform row")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table hover")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "Auth service")
		tt.MoveTo(row.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table pressed")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "Auth service")
		deepDatesPress(t, tt, row, "tree-table row")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("tree-table Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table selected")
		settleAccept(tt)
		// Reference selection is visual (row wash plus tri-state check marks)
		// and exposes no row-level aria-selected; the footer summary carries it.
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, "api-prod"); !ok {
			t.Errorf("tree-table selected missing row api-prod")
		}
		deepWait(t, tt, ins, func() bool { return deepTLStatus(tt, "1 selected", false) }, "tree-table selected summary")
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No services") }, "tree-table empty")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table sorted")
		settleAccept(tt)
		hdr := deepA11y(t, tt, []ui.AccessRole{ui.RoleColumnHeader}, "Monthly")
		deepClickInfo(t, tt, hdr, "tree-table Monthly header")
		deepWait(t, tt, ins, func() bool { return deepTLRowOrderTop(tt, "Data", "Platform") }, "tree-table sort")
		settleAccept(tt)
		add(tt, "sorted")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table keyboard-select")
		settleAccept(tt)
		// Mirror the reference harness: press the unnamed treegrid body near
		// the first row, then Home and Space on the focused list.
		grid := deepA11y(t, tt, []ui.AccessRole{ui.RoleTreeGrid}, "")
		p := ui.Point{X: grid.Bounds.X + 80, Y: grid.Bounds.Y + 20}
		tt.MoveTo(p)
		tt.Frame()
		tt.ClickAt(p)
		tt.Key(0, ui.KeyHome)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		deepWait(t, tt, ins, func() bool { return deepTLStatus(tt, "6 selected", false) }, "tree-table keyboard select")
		settleAccept(tt)
		add(tt, "keyboard-select")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table select motion")
		settleAccept(tt)
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Select api-prod")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tree-table select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Service spend") }, "tree-table expand motion")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "Data")
		center := row.Bounds.Center()
		runAcceptMotion(tt, "expand", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "warehouse-pg") }, "tree-table expand")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tree-table expand still animating at 1200ms")
		}
		if !deepHasText(tt, "warehouse-pg") {
			t.Errorf("tree-table expand missing child: %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDataTable(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "data-table", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "data-table", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "data-table", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table default")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, "2"); !ok {
			t.Errorf("data-table default missing row 2")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table hover")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "2")
		tt.MoveTo(row.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table pressed")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "2")
		deepDatesPress(t, tt, row, "data-table row")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("data-table Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table selected")
		settleAccept(tt)
		row, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, "1")
		selected := ok && (row.Selected || row.Checked)
		if !selected {
			for _, a := range tt.AccessAll() {
				if a.Role == ui.RoleCell && a.Selected {
					selected = true
					break
				}
			}
		}
		if !selected {
			t.Errorf("data-table selected row/cell = %+v ok=%v", row, ok)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table sorted")
		settleAccept(tt)
		hdr := deepA11y(t, tt, []ui.AccessRole{ui.RoleColumnHeader}, "Name")
		deepClickInfo(t, tt, hdr, "data-table Name header")
		deepWait(t, tt, ins, func() bool { return deepTLRowOrderTop(tt, "3", "2") }, "data-table sort")
		settleAccept(tt)
		add(tt, "sorted")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table keyboard-nav")
		settleAccept(tt)
		// Reference native table cells are unnamed and non-focusable; click the
		// row body near its first cell and step the active row with KeyDown.
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "1")
		p := ui.Point{X: row.Bounds.X + 60, Y: row.Bounds.Center().Y}
		tt.MoveTo(p)
		tt.Frame()
		tt.ClickAt(p)
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("data-table keyboard nav focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "keyboard-nav")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "filtered"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table filtered")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, "2"); !ok {
			t.Errorf("data-table filtered missing row 2")
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRow}, "1"); ok {
			t.Errorf("data-table filtered still has row 1")
		}
		add(tt, "filtered")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No matching records") }, "data-table empty")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table select motion")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleRow}, "2")
		center := row.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("data-table select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Records") }, "data-table sort motion")
		settleAccept(tt)
		hdr := deepA11y(t, tt, []ui.AccessRole{ui.RoleColumnHeader}, "Name")
		center := hdr.Bounds.Center()
		runAcceptMotion(tt, "sort", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("data-table sort still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepVirtualList(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "virtual-list", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "virtual-list", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "virtual-list", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list default")
		settleAccept(tt)
		if info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleList}, "Virtual rows"); !ok || info.Bounds.W <= 0 {
			t.Errorf("virtual-list default root = %+v ok=%v", info, ok)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list hover")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "Deployment #00002")
		tt.MoveTo(row.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list pressed")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "Deployment #00002")
		deepDatesPress(t, tt, row, "virtual-list row")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("virtual-list Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00003") }, "virtual-list selected")
		settleAccept(tt)
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list scrolled")
		settleAccept(tt)
		list := deepA11y(t, tt, []ui.AccessRole{ui.RoleList}, "Virtual rows")
		tt.Scroll(list.Bounds.Center(), 0, 120)
		tt.Frame()
		settleAccept(tt)
		add(tt, "scrolled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list keyboard-down")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		add(tt, "keyboard-down")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "selected: Deployment #00001") }, "virtual-list select motion")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "Deployment #00002")
		center := row.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("virtual-list select still animating at 1200ms")
		}
		if !deepHasText(tt, "selected: Deployment #00002") {
			t.Errorf("virtual-list select status = %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTreeView(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "tree-view", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "tree-view", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "tree-view", theme, state)})
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view default")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTree}, "Repository tree"); !ok {
			t.Errorf("tree-view default root missing")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view hover")
		settleAccept(tt)
		item := deepA11y(t, tt, []ui.AccessRole{ui.RoleTreeItem}, "main.go")
		tt.MoveTo(item.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view pressed")
		settleAccept(tt)
		item := deepA11y(t, tt, []ui.AccessRole{ui.RoleTreeItem}, "main.go")
		deepDatesPress(t, tt, item, "tree-view item")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("tree-view Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view selected")
		settleAccept(tt)
		if row, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTreeItem}, "components"); !ok || !row.Selected {
			t.Errorf("tree-view selected components = %+v ok=%v", row, ok)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "collapsed"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view collapsed")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTreeItem}, "table.go"); ok {
			t.Errorf("tree-view collapsed still shows table.go")
		}
		add(tt, "collapsed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view keyboard-collapse")
		settleAccept(tt)
		deepTLFocus(t, tt, "src")
		tt.Key(0, ui.KeyLeft)
		deepWait(t, tt, ins, func() bool {
			_, table := deepTryA11y(tt, []ui.AccessRole{ui.RoleTreeItem}, "table.go")
			_, comps := deepTryA11y(tt, []ui.AccessRole{ui.RoleTreeItem}, "components")
			return !table && !comps
		}, "tree-view keyboard collapse")
		settleAccept(tt)
		add(tt, "keyboard-collapse")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "collapsed"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view expand motion")
		settleAccept(tt)
		runAcceptMotion(tt, "expand", func() {
			deepTLFocus(t, tt, "components")
			tt.Key(0, ui.KeyRight)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "table.go") }, "tree-view expand")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tree-view expand still animating at 1200ms")
		}
		if !deepHasText(tt, "table.go") {
			t.Errorf("tree-view expand missing table.go: %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Repository tree") }, "tree-view select motion")
		settleAccept(tt)
		item := deepA11y(t, tt, []ui.AccessRole{ui.RoleTreeItem}, "main.go")
		center := item.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tree-view select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepReorderableList(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "reorderable-list", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "reorderable-list", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "reorderable-list", theme, state)})
	}
	const defaultStatus = "order: Draft specification > Review tokens > Ship release; selected: Review tokens"
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable hover")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "Ship release")
		tt.MoveTo(row.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable pressed")
		settleAccept(tt)
		row := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "Ship release")
		deepDatesPress(t, tt, row, "reorderable row")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepHasFocus(tt) {
			t.Errorf("reorderable Tab focus failed: %+v", tt.AccessAll())
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool {
			return deepHasText(tt, "order: Draft specification > Review tokens > Ship release; selected: Ship release")
		}, "reorderable selected")
		settleAccept(tt)
		if row, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleListItem}, "Ship release"); !ok || (!row.Checked && !row.Selected) {
			t.Errorf("reorderable selected row = %+v ok=%v", row, ok)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	// Reference interaction alignment (authored against refTLReorderableList):
	// the list rows are plain listitems without accessible drag-handle buttons;
	// keyboard reorder focuses the list (Priority queue) and uses Alt+Up on the
	// selected row, and pointer drag starts on a row/text with the reference
	// harness coordinates (first row center to third row bottom + 4). The
	// dragging capture waits for the async pointer-move delivery to activate the
	// drag before capture, matching the reference native drag's immediate state.
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable keyboard-reorder")
		settleAccept(tt)
		deepTLFocus(t, tt, "Priority queue")
		tt.Key(ui.Alt, ui.KeyUp)
		deepWait(t, tt, ins, func() bool {
			return deepHasText(tt, "order: Review tokens > Draft specification > Ship release; selected: Review tokens")
		}, "reorderable keyboard reorder")
		settleAccept(tt)
		add(tt, "keyboard-reorder")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable dragging")
		settleAccept(tt)
		first, _ := tt.Find("Draft specification")
		third, _ := tt.Find("Ship release")
		start := first.Center()
		target := ui.Point{X: third.Center().X, Y: third.Y + third.H + 4}
		tt.MoveTo(start)
		tt.Frame()
		tt.Press(start, 0)
		tt.MoveTo(target)
		tt.Frame()
		deepWait(t, tt, ins, func() bool {
			row, ok := tt.Find("Draft specification")
			return ok && row.W > 358.1
		}, "reorderable drag activation")
		settleAccept(tt)
		add(tt, "dragging")
		tt.Release(target)
		tt.Frame()
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "reorderable reorder motion")
		settleAccept(tt)
		first, _ := tt.Find("Draft specification")
		third, _ := tt.Find("Ship release")
		start := first.Center()
		target := ui.Point{X: third.Center().X, Y: third.Y + third.H + 4}
		runAcceptMotion(tt, "reorder", func() {
			tt.Drag(start, target)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("reorderable reorder still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepFilterToolbar(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "filter-toolbar", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "filter-toolbar", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "filter-toolbar", theme, state)})
	}
	const defaultStatus = "filter-toolbar: q=- filters=status"
	openMenu := func(tt *ui.Tester) ui.AccessInfo {
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Add filter")
		deepClickInfo(t, tt, btn, "filter-toolbar Add filter")
		return btn
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar hover")
		settleAccept(tt)
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Add filter")
		tt.MoveTo(btn.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar pressed")
		settleAccept(tt)
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Add filter")
		deepDatesPress(t, tt, btn, "filter-toolbar Add filter")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if field, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTextField}, "Filter services"); !ok || !field.Focused {
			t.Errorf("filter-toolbar Tab focus = %+v ok=%v", field, ok)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar open")
		settleAccept(tt)
		openMenu(tt)
		deepWait(t, tt, ins, func() bool {
			_, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton}, "Region")
			return ok
		}, "filter-toolbar open fields")
		settleAccept(tt)
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar field-open")
		settleAccept(tt)
		openMenu(tt)
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Region")
		deepClickInfo(t, tt, field, "filter-toolbar Region")
		deepWait(t, tt, ins, func() bool {
			_, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton}, "us-east-1")
			return ok
		}, "filter-toolbar region options")
		settleAccept(tt)
		add(tt, "field-open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar added")
		settleAccept(tt)
		openMenu(tt)
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Region")
		deepClickInfo(t, tt, field, "filter-toolbar Region")
		opt := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "eu-west-1")
		deepClickInfo(t, tt, opt, "filter-toolbar eu-west-1")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filter-toolbar: q=- filters=status,region") }, "filter-toolbar added")
		settleAccept(tt)
		add(tt, "added")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar removed")
		settleAccept(tt)
		rm := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Remove Status")
		deepClickInfo(t, tt, rm, "filter-toolbar Remove Status")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filter-toolbar: q=- filters=none") }, "filter-toolbar removed")
		settleAccept(tt)
		add(tt, "removed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar filtered")
		settleAccept(tt)
		// Reference geometry overlaps the search center with Add filter; the
		// reference harness focuses the Filter services field before typing.
		deepTLFocus(t, tt, "Filter services")
		tt.Type("api")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filter-toolbar: q=api filters=status") }, "filter-toolbar query")
		settleAccept(tt)
		add(tt, "filtered")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar cleared")
		settleAccept(tt)
		clr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Clear all")
		deepClickInfo(t, tt, clr, "filter-toolbar Clear all")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filter-toolbar: q=- filters=none") }, "filter-toolbar cleared")
		settleAccept(tt)
		add(tt, "cleared")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool {
			return deepHasText(tt, "No filters applied") && deepHasText(tt, "filter-toolbar: q=- filters=none")
		}, "filter-toolbar empty")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar open motion")
		settleAccept(tt)
		btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Add filter")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "open", func() {
			// Match reference captureMotion: click and capture immediately (the
			// open state itself is verified separately above).
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("filter-toolbar open still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filter-toolbar remove motion")
		settleAccept(tt)
		rm := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Remove Status")
		center := rm.Bounds.Center()
		runAcceptMotion(tt, "remove", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("filter-toolbar remove still animating at 1200ms")
		}
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filter-toolbar: q=- filters=none") }, "filter-toolbar remove motion final")
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepFilterableCollection(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "filterable-collection", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "filterable-collection", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "filterable-collection", theme, state)})
	}
	const defaultStatus = "filterable: q=- selected=TreeTable"
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable default")
		settleAccept(tt)
		if field, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTextField}, "Search components"); !ok || field.Bounds.W <= 0 {
			t.Errorf("filterable default search = %+v ok=%v", field, ok)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable hover")
		settleAccept(tt)
		opt := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "DataTable")
		tt.MoveTo(opt.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable pressed")
		settleAccept(tt)
		opt := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "DataTable")
		deepDatesPress(t, tt, opt, "filterable option")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if field, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTextField}, "Search components"); !ok || !field.Focused {
			t.Errorf("filterable Tab focus = %+v ok=%v", field, ok)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("disabled", true))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable disabled")
		settleAccept(tt)
		add(tt, "disabled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "selected"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filterable: q=- selected=DataTable") }, "filterable selected")
		settleAccept(tt)
		if row, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleListItem}, "DataTable"); !ok || !row.Selected {
			t.Errorf("filterable selected DataTable row = %+v ok=%v", row, ok)
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "filtered"))
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filterable: q=Table selected=TreeTable") }, "filterable filtered")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleListItem}, "DataTable"); !ok {
			t.Errorf("filterable filtered missing DataTable")
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleListItem}, "CommandPalette"); ok {
			t.Errorf("filterable filtered still shows CommandPalette")
		}
		add(tt, "filtered")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "empty"))
		deepWait(t, tt, ins, func() bool {
			return deepHasText(tt, "No matching component") && deepHasText(tt, "filterable: q=zzz selected=TreeTable")
		}, "filterable empty")
		settleAccept(tt)
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable filter motion")
		settleAccept(tt)
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField}, "Search components")
		center := field.Bounds.Center()
		runAcceptMotion(tt, "filter", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			tt.Type("Table")
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filterable: q=Table selected=TreeTable") }, "filterable filter motion")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("filterable filter still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, defaultStatus) }, "filterable select motion")
		settleAccept(tt)
		opt := deepA11y(t, tt, []ui.AccessRole{ui.RoleListItem}, "DataTable")
		center := opt.Bounds.Center()
		runAcceptMotion(tt, "select", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "filterable: q=- selected=DataTable") }, "filterable select motion")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("filterable select still animating at 1200ms")
		}
		h.close(ins, tt)
	}
	return out
}

// --- Wave 9 UIArc Overlays & Menus deep fixtures ---

func deepOvrAccessByName(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return a
		}
	}
	t.Errorf("missing access name %q; all=%+v", name, tt.AccessAll())
	return ui.AccessInfo{}
}

func deepOvrTryAccessByName(tt *ui.Tester, name string) (ui.AccessInfo, bool) {
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return a, true
		}
	}
	return ui.AccessInfo{}, false
}

func deepOvrAccessNthNameX(t *testing.T, tt *ui.Tester, name string, index int) ui.AccessInfo {
	t.Helper()
	var list []ui.AccessInfo
	for _, a := range tt.AccessAll() {
		if a.Name == name && (a.Role == ui.RoleButton || a.Role == ui.RoleMenuButton) && a.Bounds.W > 0 && a.Bounds.H > 0 {
			list = append(list, a)
		}
	}
	sort.Slice(list, func(i, j int) bool { return list[i].Bounds.X < list[j].Bounds.X })
	if index < 0 || index >= len(list) {
		t.Errorf("missing access name=%q index=%d (found %d); all=%+v", name, index, len(list), tt.AccessAll())
		return ui.AccessInfo{}
	}
	return list[index]
}

func deepOvrAccessButtonByY(t *testing.T, tt *ui.Tester, name string, top bool) ui.AccessInfo {
	t.Helper()
	var list []ui.AccessInfo
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleButton && a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			list = append(list, a)
		}
	}
	if len(list) == 0 {
		t.Errorf("missing button name %q; all=%+v", name, tt.AccessAll())
		return ui.AccessInfo{}
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].Bounds.Y == list[j].Bounds.Y {
			return list[i].Bounds.X < list[j].Bounds.X
		}
		if top {
			return list[i].Bounds.Y < list[j].Bounds.Y
		}
		return list[i].Bounds.Y > list[j].Bounds.Y
	})
	return list[0]
}

func deepOvrHasName(tt *ui.Tester, name string) bool {
	for _, a := range tt.AccessAll() {
		if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			return true
		}
	}
	for _, s := range tt.Texts() {
		if s == name {
			return true
		}
	}
	return false
}

func deepOvrWait(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) bool {
	t.Helper()
	deadline := time.Now().Add(2500 * time.Millisecond)
	for {
		tt.Frame()
		if cond() {
			return true
		}
		if ins != nil {
			if err := ins.Err(); err != nil {
				t.Errorf("waiting for %s: instance error: %v", what, err)
				return false
			}
		}
		if time.Now().After(deadline) {
			t.Errorf("timeout waiting for %s; texts=%q", what, tt.Texts())
			return false
		}
		time.Sleep(3 * time.Millisecond)
	}
}

func deepOvrWaitName(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, name, what string) bool {
	return deepOvrWait(t, tt, ins, func() bool { return deepOvrHasName(tt, name) }, what)
}

func deepOvrWaitNoName(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, name, what string) bool {
	return deepOvrWait(t, tt, ins, func() bool { return !deepOvrHasName(tt, name) }, what)
}

func deepOvrClickName(t *testing.T, tt *ui.Tester, name string) {
	t.Helper()
	deepClickInfo(t, tt, deepOvrAccessByName(t, tt, name), name)
}

func deepOvrRunMotionDelayed(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, prefix string, trigger func(), pre time.Duration, visible func() bool, add func(string)) {
	t.Helper()
	trigger()
	// The runtime's JS timers (headless hover delays) run on the wall clock
	// while visualaccept.Step drives only the Tester's animation clock. Advance
	// the simulated clock for the delay, wait for the JS timer without calling
	// Frame (each Frame would step the animation by 16ms), then sample frames.
	if pre > 0 {
		tt.Advance(pre)
	}
	if visible != nil {
		time.Sleep(pre + 60*time.Millisecond)
	}
	if ins != nil {
		if err := ins.Err(); err != nil {
			t.Errorf("waiting for %s: instance error: %v", prefix, err)
			return
		}
	}
	tt.Frame()
	if visible != nil && !visible() {
		t.Errorf("%s did not become visible before motion frames; texts=%q", prefix, tt.Texts())
	}
	// Reference captureMotionAfter advances through the delayed native timer
	// plus its wait/frame overhead (five frames after entry starts). JS timers
	// fire on the wall clock, so match that post-visibility frame count here.
	for i := 0; i < 6; i++ {
		tt.Frame()
	}
	add(visualaccept.MotionState(prefix, visualaccept.MotionTicks[0].Label))
	for i := 1; i < len(visualaccept.MotionTicks); i++ {
		visualaccept.Step(tt, visualaccept.MotionTicks[i].After-visualaccept.MotionTicks[i-1].After)
		add(visualaccept.MotionState(prefix, visualaccept.MotionTicks[i].Label))
	}
}

func (h *acceptHarness) deepDialog(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "dialog", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "dialog", theme, state)})
	}
	desc := "Collaborators receive read/write access to this project."
	openDialog := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Dialog")
		deepClickInfo(t, tt, tr, what)
		deepOvrWaitName(t, tt, ins, desc, what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog default")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleDialog}, "Invite collaborator"); ok {
			t.Errorf("dialog default should be closed")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog hover")
		settleAccept(tt)
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Dialog")
		tt.MoveTo(tr.Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Dialog"), "dialog trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Dialog"); !tr.Focused {
			t.Errorf("dialog Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog open")
		settleAccept(tt)
		openDialog(ins, tt, "dialog open")
		dlg := deepA11y(t, tt, []ui.AccessRole{ui.RoleDialog}, "Invite collaborator")
		if dlg.Role != ui.RoleDialog {
			t.Errorf("dialog open role = %+v", dlg)
		}
		for _, name := range []string{"Cancel", "Send invite", "Close"} {
			deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, name)
		}
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField}, "Email address")
		if field.Value != "olivia@uiarc.dev" {
			t.Errorf("dialog Email address value = %q", field.Value)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog open hover close")
		settleAccept(tt)
		openDialog(ins, tt, "dialog open hover close")
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Close")
		tt.MoveTo(tr.Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-close")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog open pressed cancel")
		settleAccept(tt)
		openDialog(ins, tt, "dialog open pressed cancel")
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel"), "dialog Cancel")
		settleAccept(tt)
		add(tt, "open-pressed-cancel")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog open field focus")
		settleAccept(tt)
		openDialog(ins, tt, "dialog open field focus")
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField}, "Email address")
		deepClickInfo(t, tt, field, "dialog Email address")
		settleAccept(tt)
		if after := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField}, "Email address"); !after.Focused {
			t.Errorf("dialog email focus failed: %+v", after)
		}
		add(tt, "open-field-focus")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Dialog")
			deepClickInfo(t, tt, tr, "dialog open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("dialog open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Dialog") }, "dialog close motion")
		settleAccept(tt)
		openDialog(ins, tt, "dialog close motion open")
		runAcceptMotion(tt, "close", func() {
			tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel")
			deepClickInfo(t, tt, tr, "dialog close motion Cancel")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("dialog close motion still animating")
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleDialog}, "Invite collaborator"); ok {
			t.Errorf("dialog close motion dialog still present")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepAlertDialog(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "alert-dialog", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "alert-dialog", theme, state)})
	}
	msg := "Archived workspaces become read-only for all members."
	openAlert := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Trigger AlertDialog")
		deepClickInfo(t, tt, tr, what)
		deepOvrWaitName(t, tt, ins, msg, what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert default")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleAlertDialog}, "Archive workspace?"); ok {
			t.Errorf("alert default should be closed")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Trigger AlertDialog").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Trigger AlertDialog"), "alert trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Trigger AlertDialog"); !tr.Focused {
			t.Errorf("alert Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert open")
		settleAccept(tt)
		openAlert(ins, tt, "alert open")
		dlg := deepA11y(t, tt, []ui.AccessRole{ui.RoleAlertDialog}, "Archive workspace?")
		if dlg.Role != ui.RoleAlertDialog {
			t.Errorf("alert open role = %+v", dlg)
		}
		deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel")
		deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Archive")
		if cancel := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel"); !cancel.Focused {
			t.Errorf("alert destructive should focus Cancel: %+v", cancel)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert open focus confirm")
		settleAccept(tt)
		openAlert(ins, tt, "alert open focus confirm")
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		settleAccept(tt)
		if confirm := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Archive"); !confirm.Focused {
			t.Errorf("alert Tab confirm focus failed: %+v", confirm)
		}
		add(tt, "open-focus-confirm")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert open hover archive")
		settleAccept(tt)
		openAlert(ins, tt, "alert open hover archive")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Archive").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-archive")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert open pressed cancel")
		settleAccept(tt)
		openAlert(ins, tt, "alert open pressed cancel")
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel"), "alert Cancel")
		settleAccept(tt)
		add(tt, "open-pressed-cancel")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Trigger AlertDialog"), "alert open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("alert open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Trigger AlertDialog") }, "alert close motion")
		settleAccept(tt)
		openAlert(ins, tt, "alert close motion open")
		runAcceptMotion(tt, "close", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel"), "alert close motion Cancel")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("alert close motion still animating")
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleAlertDialog}, "Archive workspace?"); ok {
			t.Errorf("alert close motion dialog still present")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSheet(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "sheet", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "sheet", theme, state)})
	}
	desc := "Select artifacts to bundle for distribution."
	openSheet := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Sheet"), what)
		deepOvrWaitName(t, tt, ins, desc, what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Sheet").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Sheet"), "sheet trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Sheet"); !tr.Focused {
			t.Errorf("sheet Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet open")
		settleAccept(tt)
		openSheet(ins, tt, "sheet open")
		dlg := deepA11y(t, tt, []ui.AccessRole{ui.RoleDialog}, "Export release bundle")
		if dlg.Role != ui.RoleDialog {
			t.Errorf("sheet open role = %+v", dlg)
		}
		mac := deepA11y(t, tt, []ui.AccessRole{ui.RoleCheckBox}, "Include macOS universal binary")
		wasm := deepA11y(t, tt, []ui.AccessRole{ui.RoleCheckBox}, "Include WebAssembly build")
		if !mac.Checked || !wasm.Checked {
			t.Errorf("sheet open checkboxes = mac:%v wasm:%v", mac.Checked, wasm.Checked)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet open hover close")
		settleAccept(tt)
		openSheet(ins, tt, "sheet open hover close")
		tr := deepOvrAccessButtonByY(t, tt, "Close", true)
		tt.MoveTo(tr.Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-close")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet open pressed export")
		settleAccept(tt)
		openSheet(ins, tt, "sheet open pressed export")
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Export"), "sheet Export")
		settleAccept(tt)
		add(tt, "open-pressed-export")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet checkbox toggle")
		settleAccept(tt)
		openSheet(ins, tt, "sheet checkbox toggle")
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleCheckBox}, "Include macOS universal binary"), "sheet mac checkbox")
		settleAccept(tt)
		if mac := deepA11y(t, tt, []ui.AccessRole{ui.RoleCheckBox}, "Include macOS universal binary"); mac.Checked {
			t.Errorf("sheet mac checkbox should be unchecked: %+v", mac)
		}
		add(tt, "open-checkbox-toggled")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Sheet"), "sheet open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("sheet open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Sheet") }, "sheet close motion")
		settleAccept(tt)
		openSheet(ins, tt, "sheet close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("sheet close motion still animating")
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleDialog}, "Export release bundle"); ok {
			t.Errorf("sheet close motion dialog still present")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDrawer(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "drawer", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "drawer", theme, state)})
	}
	desc := "Slide-over panel with SurfaceRaised contrast."
	openDrawer := func(ins *mygotsx.Instance, tt *ui.Tester, trigger, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, trigger), what)
		deepOvrWaitName(t, tt, ins, desc, what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Right drawer").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Right drawer"), "drawer trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Right drawer"); !tr.Focused {
			t.Errorf("drawer Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer right open")
		settleAccept(tt)
		openDrawer(ins, tt, "Right drawer", "drawer right open")
		dlg := deepA11y(t, tt, []ui.AccessRole{ui.RoleDialog}, "Right drawer")
		if dlg.Role != ui.RoleDialog {
			t.Errorf("drawer right open role = %+v", dlg)
		}
		deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Done")
		add(tt, "open-right")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer right hover done")
		settleAccept(tt)
		openDrawer(ins, tt, "Right drawer", "drawer right hover done")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Done").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-right-hover-done")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer right pressed done")
		settleAccept(tt)
		openDrawer(ins, tt, "Right drawer", "drawer right pressed done")
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Done"), "drawer Done")
		settleAccept(tt)
		add(tt, "open-right-pressed-done")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Left drawer") }, "drawer left open")
		settleAccept(tt)
		openDrawer(ins, tt, "Left drawer", "drawer left open")
		dlg := deepA11y(t, tt, []ui.AccessRole{ui.RoleDialog}, "Left drawer")
		if dlg.Role != ui.RoleDialog {
			t.Errorf("drawer left open role = %+v", dlg)
		}
		add(tt, "open-left")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer open-right motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open-right", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Right drawer"), "drawer open-right motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("drawer open-right motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Right drawer") }, "drawer close-right motion")
		settleAccept(tt)
		openDrawer(ins, tt, "Right drawer", "drawer close-right motion open")
		runAcceptMotion(tt, "close-right", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Done"), "drawer close-right motion Done")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("drawer close-right motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepPopover(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "popover", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "popover", theme, state)})
	}
	openPop := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Popover"), what)
		deepOvrWaitName(t, tt, ins, "Quick limits", what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Popover").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Popover"), "popover trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Popover"); !tr.Focused {
			t.Errorf("popover Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover open")
		settleAccept(tt)
		openPop(ins, tt, "popover open")
		if !deepHasText(tt, "Quick limits") {
			t.Errorf("popover open missing Quick limits")
		}
		if sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Rate limiting"); !sw.Checked {
			t.Errorf("popover open Rate limiting unchecked: %+v", sw)
		}
		deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Apply")
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover hover switch")
		settleAccept(tt)
		openPop(ins, tt, "popover hover switch")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Rate limiting").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-switch")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover toggle switch")
		settleAccept(tt)
		openPop(ins, tt, "popover toggle switch")
		swInfo := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Rate limiting")
		center := swInfo.Bounds.Center()
		// The click crosses into the JS session asynchronously and its style
		// update (track/thumb colors) lands after the native checked state; wait
		// for the visual off transition before settling so the captured frame
		// matches the synchronous reference's settled switch. Sample inside the
		// track's trailing thumb/background area (row leading 42x24 track).
		pxX, pxY := int(swInfo.Bounds.X+32), int(center.Y)
		tt.MoveTo(center)
		tt.Frame()
		beforeR, beforeG, beforeB, _ := tt.Image().RGBAAt(pxX, pxY).RGBA()
		tt.ClickAt(center)
		deepWait(t, tt, ins, func() bool {
			sw, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleSwitch}, "Rate limiting")
			if !ok || sw.Checked {
				return false
			}
			r, g, b, _ := tt.Image().RGBAAt(pxX, pxY).RGBA()
			return r != beforeR || g != beforeG || b != beforeB
		}, "popover Rate limiting off")
		settleAccept(tt)
		if sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Rate limiting"); sw.Checked {
			t.Errorf("popover toggle switch should be off: %+v", sw)
		}
		add(tt, "open-toggle-switch")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover hover apply")
		settleAccept(tt)
		openPop(ins, tt, "popover hover apply")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Apply").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-apply")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open Popover"), "popover open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("popover open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open Popover") }, "popover close motion")
		settleAccept(tt)
		openPop(ins, tt, "popover close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("popover close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepPopconfirm(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "popconfirm", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "popconfirm", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "popconfirm", theme, state)})
	}
	openPC := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke token"), what)
		deepOvrWaitName(t, tt, ins, "Revoke token?", what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke token").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke token"), "popconfirm trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke token"); !tr.Focused {
			t.Errorf("popconfirm Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm open")
		settleAccept(tt)
		openPC(ins, tt, "popconfirm open")
		// Reference Popconfirm uses headless.Popover: the unnamed panel role is
		// Popup and the title is a child heading, not a named Dialog node.
		panel := deepA11y(t, tt, []ui.AccessRole{ui.RolePopup}, "")
		if panel.Role != ui.RolePopup {
			t.Errorf("popconfirm open panel role = %+v", panel)
		}
		deepA11y(t, tt, []ui.AccessRole{ui.RoleHeading}, "Revoke token?")
		deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel")
		deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke")
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm hover confirm")
		settleAccept(tt)
		openPC(ins, tt, "popconfirm hover confirm")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-confirm")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm focus confirm")
		settleAccept(tt)
		openPC(ins, tt, "popconfirm focus confirm")
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		settleAccept(tt)
		if btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke"); !btn.Focused {
			t.Errorf("popconfirm Tab confirm focus failed: %+v", btn)
		}
		add(tt, "open-focus-confirm")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "loading"))
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token?") }, "popconfirm loading")
		settleAccept(tt)
		for _, name := range []string{"Cancel", "Revoke"} {
			if btn := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, name); !btn.Disabled {
				t.Errorf("popconfirm loading %s should be disabled: %+v", name, btn)
			}
		}
		add(tt, "open-loading")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Revoke token"), "popconfirm open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("popconfirm open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Revoke token") }, "popconfirm close motion")
		settleAccept(tt)
		openPC(ins, tt, "popconfirm close motion open")
		runAcceptMotion(tt, "close", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Cancel"), "popconfirm close motion Cancel")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("popconfirm close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepHoverCard(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "hover-card", "dark": dark}
	extra := func(k string, v any) map[string]any {
		m := map[string]any{"component": "hover-card", "dark": dark}
		m[k] = v
		return m
	}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "hover-card", theme, state)})
	}
	name := "Nathaniel Cole"
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card default")
		settleAccept(tt)
		if deepHasText(tt, name) {
			t.Errorf("hover-card default card should be hidden")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card").Bounds.Center())
		tt.Frame()
		tt.Advance(100 * time.Millisecond)
		tt.Frame()
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card"), "hover-card trigger")
		tt.Advance(100 * time.Millisecond)
		tt.Frame()
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card hover open")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card").Bounds.Center())
		deepOvrWaitName(t, tt, ins, name, "hover-card hover open")
		settleAccept(tt)
		if !deepHasText(tt, "Staff UI Engineer · Platform") {
			t.Errorf("hover-card hover open texts = %q", tt.Texts())
		}
		add(tt, "hover-open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card"); !tr.Focused {
			t.Errorf("hover-card Tab focus failed: %+v", tr)
		}
		// Reference PreviewCard opens on keyboard focus after its default
		// hover/focus delay; wait for the async headless timer to open the card.
		deepOvrWaitName(t, tt, ins, name, "hover-card focus open")
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(extra("selected", "open"))
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, name) }, "hover-card open")
		settleAccept(tt)
		// Reference PreviewCard is supplementary: its panel and content are
		// hidden from assistive technology while the trigger stays exposed.
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleGroup}, "Hover for profile card"); ok {
			t.Errorf("hover-card panel should be hidden from accessibility")
		}
		for _, txt := range []string{
			"Nathaniel Cole",
			"Staff UI Engineer · Platform",
			"Maintains TreeTable, TitleBar, and Oklab design tokens.",
		} {
			if !deepHasText(tt, txt) {
				t.Errorf("hover-card open missing text %q; texts=%q", txt, tt.Texts())
			}
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card"), "hover-card open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("hover-card open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover for profile card") }, "hover-card close motion")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card").Bounds.Center())
		deepOvrWaitName(t, tt, ins, name, "hover-card close motion open")
		settleAccept(tt)
		runAcceptMotion(tt, "close", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover for profile card"), "hover-card close motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("hover-card close motion still animating")
		}
		if deepHasText(tt, name) {
			t.Errorf("hover-card close motion card still present")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTooltip(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "tooltip", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "tooltip", theme, state)})
	}
	hint := "Instant keyboard & pointer tooltip"
	hoverTrigger := func(tt *ui.Tester) {
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover me").Bounds.Center())
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip default")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTooltip}, hint); ok || deepHasText(tt, hint) {
			t.Errorf("tooltip default should be hidden")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip hover")
		settleAccept(tt)
		hoverTrigger(tt)
		tt.Frame()
		tt.Advance(100 * time.Millisecond)
		tt.Frame()
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip open")
		settleAccept(tt)
		hoverTrigger(tt)
		deepOvrWaitName(t, tt, ins, hint, "tooltip open")
		settleAccept(tt)
		tip := deepA11y(t, tt, []ui.AccessRole{ui.RoleTooltip}, hint)
		if tip.Role != ui.RoleTooltip {
			t.Errorf("tooltip open role = %+v", tip)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Hover me"); !tr.Focused {
			t.Errorf("tooltip Tab focus failed: %+v", tr)
		}
		// Reference Tooltip shows immediately on keyboard focus; wait for the
		// async focus event to reach the JS overlay state before capturing.
		deepOvrWaitName(t, tt, ins, hint, "tooltip focus open")
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip closed")
		settleAccept(tt)
		hoverTrigger(tt)
		deepOvrWaitName(t, tt, ins, hint, "tooltip closed open")
		settleAccept(tt)
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		deepOvrWaitNoName(t, tt, ins, hint, "tooltip closed hide")
		settleAccept(tt)
		if !deepOvrWaitNoName(t, tt, ins, hint, "tooltip hidden") {
			t.Errorf("tooltip closed still visible")
		}
		add(tt, "closed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip open motion")
		settleAccept(tt)
		deepOvrRunMotionDelayed(t, tt, ins, "open", func() { hoverTrigger(tt) }, 600*time.Millisecond, func() bool {
			return deepOvrHasName(tt, hint)
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("tooltip open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Hover me") }, "tooltip close motion")
		settleAccept(tt)
		hoverTrigger(tt)
		deepOvrWaitName(t, tt, ins, hint, "tooltip close motion open")
		settleAccept(tt)
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		deepOvrWaitNoName(t, tt, ins, hint, "tooltip close motion hide")
		tt.Frame()
		for i, tick := range visualaccept.MotionTicks {
			if i > 0 {
				visualaccept.Step(tt, tick.After-visualaccept.MotionTicks[i-1].After)
			}
			add(tt, visualaccept.MotionState("close", tick.Label))
		}
		if tt.Animating() {
			t.Errorf("tooltip close motion still animating")
		}
		h.close(ins, tt)
	}
	out = append(out, h.deepTooltipFollow(theme, dark)...)
	return out
}

// deepTooltipFollow covers the reference TooltipWith FollowsPointer second
// mode (ghost "Follow pointer" trigger with pointer-tracking placement).
func (h *acceptHarness) deepTooltipFollow(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "tooltip", "dark": dark, "selected": "follow"}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "tooltip", theme, state)})
	}
	hint := "Tracks cursor position"
	triggerName := "Follow pointer"
	hoverTrigger := func(tt *ui.Tester) ui.AccessInfo {
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, triggerName)
		tt.MoveTo(tr.Bounds.Center())
		return tr
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, triggerName) }, "tooltip follow default")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTooltip}, hint); ok || deepHasText(tt, hint) {
			t.Errorf("tooltip follow default should be hidden")
		}
		add(tt, "follow-default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, triggerName) }, "tooltip follow hover")
		settleAccept(tt)
		hoverTrigger(tt)
		tt.Frame()
		tt.Advance(100 * time.Millisecond)
		tt.Frame()
		add(tt, "follow-hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, triggerName) }, "tooltip follow open")
		settleAccept(tt)
		tr := hoverTrigger(tt)
		deepOvrWaitName(t, tt, ins, hint, "tooltip follow open visible")
		settleAccept(tt)
		tip := deepA11y(t, tt, []ui.AccessRole{ui.RoleTooltip}, hint)
		if tip.Role != ui.RoleTooltip {
			t.Errorf("tooltip follow open role = %+v", tip)
		}
		if tip.Bounds.Y >= tr.Bounds.Y {
			t.Errorf("tooltip follow pointer should track above pointer: tip=%+v trigger=%+v", tip.Bounds, tr.Bounds)
		}
		add(tt, "follow-open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, triggerName) }, "tooltip follow moved")
		settleAccept(tt)
		tr := hoverTrigger(tt)
		deepOvrWaitName(t, tt, ins, hint, "tooltip follow moved open")
		settleAccept(tt)
		before := deepA11y(t, tt, []ui.AccessRole{ui.RoleTooltip}, hint)
		// Move within the trigger to a point clear of the open tip panel so the
		// trigger still owns pointer hover (reference FollowsPointer tracks the
		// pointer across the anchor).
		tt.MoveTo(ui.Point{X: tr.Bounds.X + 100, Y: tr.Bounds.Y + 36})
		deepWait(t, tt, ins, func() bool {
			tip, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTooltip}, hint)
			return ok && tip.Bounds.Y != before.Bounds.Y
		}, "tooltip follow moved pointer")
		settleAccept(tt)
		add(tt, "follow-moved")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, triggerName) }, "tooltip follow focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, triggerName); !tr.Focused {
			t.Errorf("tooltip follow Tab focus failed: %+v", tr)
		}
		deepOvrWaitName(t, tt, ins, hint, "tooltip follow focus open")
		settleAccept(tt)
		add(tt, "follow-focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, triggerName) }, "tooltip follow closed")
		settleAccept(tt)
		hoverTrigger(tt)
		deepOvrWaitName(t, tt, ins, hint, "tooltip follow closed open")
		settleAccept(tt)
		tt.MoveTo(ui.Point{X: 4, Y: 4})
		deepOvrWaitNoName(t, tt, ins, hint, "tooltip follow closed hide")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTooltip}, hint); ok {
			t.Errorf("tooltip follow closed still visible")
		}
		add(tt, "follow-closed")
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepMenu(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "menu", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "menu", theme, state)})
	}
	openMenu := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status"), what)
		deepOvrWaitName(t, tt, ins, "Published", what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu default")
		settleAccept(tt)
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status")
		if tr.Expanded {
			t.Errorf("menu default trigger expanded: %+v", tr)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status"), "menu trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status"); !tr.Focused {
			t.Errorf("menu Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu open")
		settleAccept(tt)
		openMenu(ins, tt, "menu open")
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status"); !tr.Expanded {
			t.Errorf("menu open trigger not expanded: %+v", tr)
		}
		menu := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenu}, "Set status")
		if menu.Role != ui.RoleMenu {
			t.Errorf("menu open role = %+v", menu)
		}
		for _, name := range []string{"Draft", "In review"} {
			deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, name)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu open hover item")
		settleAccept(tt)
		openMenu(ins, tt, "menu open hover item")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Published").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-item")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu open keyboard down")
		settleAccept(tt)
		openMenu(ins, tt, "menu open keyboard down")
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		// Reference opens the menu with focus on the menu panel; the first
		// ArrowDown moves focus to the first item (Draft), not the second.
		if item := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Draft"); !item.Focused {
			t.Errorf("menu keyboard down did not focus Draft: %+v", item)
		}
		add(tt, "open-keyboard-down")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu selected")
		settleAccept(tt)
		openMenu(ins, tt, "menu selected open")
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Published"), "menu Published")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleMenu}, "Set status"); ok {
			t.Errorf("menu selected panel still open")
		}
		if !deepHasText(tt, "Published") {
			t.Errorf("menu selected status = %q", tt.Texts())
		}
		add(tt, "selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton}, "Set status"), "menu open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("menu open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Draft") }, "menu close motion")
		settleAccept(tt)
		openMenu(ins, tt, "menu close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("menu close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepMenubar(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "menubar", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "menubar", theme, state)})
	}
	mountBar := func(what string) (*mygotsx.Instance, *ui.Tester) {
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Edit") && deepHasText(tt, "Format") }, what)
		settleAccept(tt)
		return ins, tt
	}
	openMenu := func(ins *mygotsx.Instance, tt *ui.Tester, name, item, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, name), what)
		deepOvrWaitName(t, tt, ins, item, what)
		settleAccept(tt)
	}
	{
		ins, tt := mountBar("menubar default")
		bar := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuBar}, "Document")
		if bar.Role != ui.RoleMenuBar {
			t.Errorf("menubar default role = %+v", bar)
		}
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Edit")
		if tr.Expanded {
			t.Errorf("menubar default Edit expanded: %+v", tr)
		}
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField}, "Document title")
		if field.Value != "Field notes" {
			t.Errorf("menubar default title value = %q", field.Value)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar hover")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Edit").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar pressed")
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Edit"), "menubar Edit")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar focus")
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Edit"); !tr.Focused {
			t.Errorf("menubar Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar open edit")
		openMenu(ins, tt, "Edit", "Restore title", "menubar open edit")
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Edit"); !tr.Expanded {
			t.Errorf("menubar open edit not expanded: %+v", tr)
		}
		if menu := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenu}, "Edit"); menu.Role != ui.RoleMenu {
			t.Errorf("menubar open edit menu = %+v", menu)
		}
		for _, name := range []string{"Clear", "Restore title"} {
			deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, name)
		}
		add(tt, "open-edit")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar open edit hover")
		openMenu(ins, tt, "Edit", "Restore title", "menubar open edit hover")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Restore title").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-edit-hover")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar open format")
		openMenu(ins, tt, "Format", "Uppercase", "menubar open format")
		if menu := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenu}, "Format"); menu.Role != ui.RoleMenu {
			t.Errorf("menubar open format menu = %+v", menu)
		}
		add(tt, "open-format")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar after clear")
		openMenu(ins, tt, "Edit", "Restore title", "menubar after clear open")
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Clear"), "menubar Clear")
		settleAccept(tt)
		field := deepA11y(t, tt, []ui.AccessRole{ui.RoleTextField}, "Document title")
		if field.Value != "" {
			t.Errorf("menubar after clear title value = %q", field.Value)
		}
		add(tt, "after-clear")
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar open motion")
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Edit"), "menubar open motion Edit")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("menubar open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := mountBar("menubar close motion")
		openMenu(ins, tt, "Edit", "Restore title", "menubar close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("menubar close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDropdownMenu(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "dropdown-menu", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "dropdown-menu", theme, state)})
	}
	openDD := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"), what)
		deepOvrWaitName(t, tt, ins, "Show line numbers", what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"), "dropdown trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"); !tr.Focused {
			t.Errorf("dropdown Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown open")
		settleAccept(tt)
		openDD(ins, tt, "dropdown open")
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"); !tr.Expanded {
			t.Errorf("dropdown open trigger not expanded: %+v", tr)
		}
		menu := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenu}, "View options")
		if menu.Role != ui.RoleMenu {
			t.Errorf("dropdown open role = %+v", menu)
		}
		for _, name := range []string{"Show line numbers", "Compact", "Regular", "Relaxed", "Export as"} {
			deepOvrAccessByName(t, tt, name)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown hover item")
		settleAccept(tt)
		openDD(ins, tt, "dropdown hover item open")
		tt.MoveTo(deepOvrAccessByName(t, tt, "Regular").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-item")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown keyboard down")
		settleAccept(tt)
		openDD(ins, tt, "dropdown keyboard down open")
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		// Reference opens the dropdown menu with focus on the menu panel; the
		// first ArrowDown moves focus to the first item (Show line numbers).
		if item := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItemCheckBox, ui.RoleMenuItem}, "Show line numbers"); !item.Focused {
			t.Errorf("dropdown keyboard down did not focus Show line numbers: %+v", item)
		}
		add(tt, "open-keyboard-down")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown checked-off")
		settleAccept(tt)
		openDD(ins, tt, "dropdown checked-off open")
		deepClickInfo(t, tt, deepOvrAccessByName(t, tt, "Show line numbers"), "dropdown Show line numbers")
		settleAccept(tt)
		if !deepOvrHasName(tt, "Show line numbers") {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"), "dropdown reopen")
			deepOvrWaitName(t, tt, ins, "Show line numbers", "dropdown reopened")
			settleAccept(tt)
		}
		item := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItemCheckBox, ui.RoleMenuItem, ui.RoleCheckBox}, "Show line numbers")
		if item.Checked {
			t.Errorf("dropdown checked-off item still checked: %+v", item)
		}
		add(tt, "checked-off")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown radio-compact")
		settleAccept(tt)
		openDD(ins, tt, "dropdown radio open")
		deepClickInfo(t, tt, deepOvrAccessByName(t, tt, "Compact"), "dropdown Compact")
		settleAccept(tt)
		if !deepOvrHasName(tt, "Show line numbers") {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"), "dropdown reopen radio")
			deepOvrWaitName(t, tt, ins, "Show line numbers", "dropdown reopened radio")
			settleAccept(tt)
		}
		item := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItemRadio, ui.RoleMenuItem, ui.RoleRadio}, "Compact")
		if !item.Checked {
			t.Errorf("dropdown radio Compact not checked: %+v", item)
		}
		if regular := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItemRadio, ui.RoleMenuItem, ui.RoleRadio}, "Regular"); regular.Checked {
			t.Errorf("dropdown radio Regular should be unchecked: %+v", regular)
		}
		add(tt, "radio-compact")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown submenu")
		settleAccept(tt)
		openDD(ins, tt, "dropdown submenu open")
		// Hovering Export as opens its nested submenu panel.
		tt.MoveTo(deepOvrAccessByName(t, tt, "Export as").Bounds.Center())
		tt.Frame()
		settleAccept(tt)
		deepOvrAccessByName(t, tt, "SVG vector")
		add(tt, "open-submenu")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown submenu hover item")
		settleAccept(tt)
		openDD(ins, tt, "dropdown submenu hover item open")
		tt.MoveTo(deepOvrAccessByName(t, tt, "Export as").Bounds.Center())
		tt.Frame()
		settleAccept(tt)
		tt.MoveTo(deepOvrAccessByName(t, tt, "PNG (2x Retina)").Bounds.Center())
		tt.Frame()
		settleAccept(tt)
		if item := deepOvrAccessByName(t, tt, "PNG (2x Retina)"); !item.Focused {
			t.Errorf("dropdown submenu hover item did not focus PNG: %+v", item)
		}
		add(tt, "open-submenu-hover-item")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown submenu keyboard")
		settleAccept(tt)
		openDD(ins, tt, "dropdown submenu keyboard open")
		for i := 0; i < 5; i++ {
			tt.Key(0, ui.KeyDown)
			tt.Frame()
		}
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		deepOvrWaitName(t, tt, ins, "SVG vector", "dropdown submenu keyboard visible")
		settleAccept(tt)
		if item := deepOvrAccessByName(t, tt, "PNG (2x Retina)"); !item.Focused {
			t.Errorf("dropdown submenu keyboard did not focus PNG: %+v", item)
		}
		add(tt, "open-submenu-keyboard-right")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown submenu selected")
		settleAccept(tt)
		openDD(ins, tt, "dropdown submenu selected open")
		tt.MoveTo(deepOvrAccessByName(t, tt, "Export as").Bounds.Center())
		tt.Frame()
		settleAccept(tt)
		deepOvrAccessByName(t, tt, "SVG vector")
		deepClickInfo(t, tt, deepOvrAccessByName(t, tt, "PNG (2x Retina)"), "dropdown submenu select PNG")
		settleAccept(tt)
		if deepOvrHasName(tt, "SVG vector") {
			t.Errorf("dropdown submenu selection did not close menu")
		}
		add(tt, "open-submenu-selected")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "View options"), "dropdown open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("dropdown open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "View options") }, "dropdown close motion")
		settleAccept(tt)
		openDD(ins, tt, "dropdown close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("dropdown close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepContextMenu(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "context-menu", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "context-menu", theme, state)})
	}
	rightClickTarget := func(ins *mygotsx.Instance, tt *ui.Tester, target, what string) {
		if err := tt.RightClick(target); err != nil {
			t.Errorf("context right click %s: %v", what, err)
		}
		deepOvrWaitName(t, tt, ins, "Duplicate", what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context default")
		settleAccept(tt)
		tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Brief.pdf")
		if tr.Expanded {
			t.Errorf("context default target expanded: %+v", tr)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Brief.pdf").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Brief.pdf"), "context target")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Brief.pdf"); !tr.Focused {
			t.Errorf("context Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context open")
		settleAccept(tt)
		rightClickTarget(ins, tt, "Brief.pdf", "context open")
		// Reference ContextMenuBase (MyGo) names the menu from the target's
		// context-menu association but does not set aria-expanded on the
		// target button; keep the trigger unexpanded and the menu unnamed.
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Brief.pdf"); tr.Expanded {
			t.Errorf("context open target should not be expanded: %+v", tr)
		}
		menu := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenu}, "")
		if menu.Role != ui.RoleMenu {
			t.Errorf("context open menu role = %+v", menu)
		}
		for _, name := range []string{"Duplicate", "Restore original"} {
			deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, name)
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context hover item")
		settleAccept(tt)
		rightClickTarget(ins, tt, "Brief.pdf", "context hover item open")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Restore original").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-item")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context keyboard down")
		settleAccept(tt)
		rightClickTarget(ins, tt, "Brief.pdf", "context keyboard down open")
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		// Reference context menu opens focused on the menu panel; the first
		// ArrowDown moves focus to the first item (Duplicate).
		if item := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Duplicate"); !item.Focused {
			t.Errorf("context keyboard down did not focus Duplicate: %+v", item)
		}
		add(tt, "open-keyboard-down")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context selected")
		settleAccept(tt)
		rightClickTarget(ins, tt, "Brief.pdf", "context selected open")
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Duplicate"), "context Duplicate")
		deepOvrWaitName(t, tt, ins, "Brief copy.pdf", "context duplicate name")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleMenu}, ""); ok {
			t.Errorf("context selected menu still open")
		}
		add(tt, "selected-duplicate")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			if err := tt.RightClick("Brief.pdf"); err != nil {
				t.Errorf("context open motion right click: %v", err)
			}
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("context open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Brief.pdf") }, "context close motion")
		settleAccept(tt)
		rightClickTarget(ins, tt, "Brief.pdf", "context close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("context close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSplitButton(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "split-button", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "split-button", theme, state)})
	}
	openSplit := func(ins *mygotsx.Instance, tt *ui.Tester, arrowIndex int, item, what string) {
		arrow := deepOvrAccessNthNameX(t, tt, "More options", arrowIndex)
		deepClickInfo(t, tt, arrow, what)
		deepOvrWaitName(t, tt, ins, item, what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") && deepOvrHasName(tt, "Export") }, "split default")
		settleAccept(tt)
		// Reference SplitButton wraps its segments in an unnamed RoleGroup,
		// which MyGo leaves out of the access tree; assert the named parts.
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleGroup}, "Deploy"); ok {
			t.Errorf("split group should be unnamed in the access tree")
		}
		arrow := deepOvrAccessNthNameX(t, tt, "More options", 0)
		if arrow.Role != ui.RoleMenuButton {
			t.Errorf("split arrow role = %+v, want RoleMenuButton", arrow)
		}
		if arrow.Expanded {
			t.Errorf("split default arrow expanded: %+v", arrow)
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton}, "More options"); ok {
			t.Errorf("split arrow should be RoleMenuButton, not RoleButton")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split hover primary")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Deploy").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover-primary")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split pressed primary")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Deploy"), "split Deploy")
		settleAccept(tt)
		add(tt, "pressed-primary")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Deploy"); !tr.Focused {
			t.Errorf("split Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Export") }, "split hover secondary")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Export").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover-secondary")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split open primary")
		settleAccept(tt)
		openSplit(ins, tt, 0, "Deploy to Staging", "split open primary")
		arrow := deepOvrAccessNthNameX(t, tt, "More options", 0)
		if !arrow.Expanded {
			t.Errorf("split open primary arrow not expanded: %+v", arrow)
		}
		menu := deepA11y(t, tt, []ui.AccessRole{ui.RoleMenu}, "More options")
		if menu.Role != ui.RoleMenu {
			t.Errorf("split open primary menu role = %+v", menu)
		}
		for _, name := range []string{"Deploy to Staging", "Dry run"} {
			deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, name)
		}
		add(tt, "open-primary")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split open hover item")
		settleAccept(tt)
		openSplit(ins, tt, 0, "Deploy to Staging", "split open hover item open")
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, "Dry run").Bounds.Center())
		settleAccept(tt)
		add(tt, "open-hover-item")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Export") }, "split open secondary")
		settleAccept(tt)
		openSplit(ins, tt, 1, "Export JSON", "split open secondary")
		arrow := deepOvrAccessNthNameX(t, tt, "More options", 1)
		if !arrow.Expanded {
			t.Errorf("split open secondary arrow not expanded: %+v", arrow)
		}
		for _, name := range []string{"Export JSON", "Export Parquet"} {
			deepA11y(t, tt, []ui.AccessRole{ui.RoleMenuItem}, name)
		}
		add(tt, "open-secondary")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			arrow := deepOvrAccessNthNameX(t, tt, "More options", 0)
			deepClickInfo(t, tt, arrow, "split open motion arrow")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("split open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Deploy") }, "split close motion")
		settleAccept(tt)
		openSplit(ins, tt, 0, "Deploy to Staging", "split close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("split close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCommandPalette(theme string, dark bool) []deepCapture {
	t := h.t
	base := map[string]any{"component": "command-palette", "dark": dark}
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, "command-palette", theme, state)})
	}
	openPalette := func(ins *mygotsx.Instance, tt *ui.Tester, what string) {
		deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open local CommandPalette"), what)
		deepOvrWaitName(t, tt, ins, "Deploy release", what)
		settleAccept(tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette default")
		settleAccept(tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette hover")
		settleAccept(tt)
		tt.MoveTo(deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open local CommandPalette").Bounds.Center())
		settleAccept(tt)
		add(tt, "hover")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette pressed")
		settleAccept(tt)
		deepDatesPress(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open local CommandPalette"), "palette trigger")
		settleAccept(tt)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette focus")
		settleAccept(tt)
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if tr := deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open local CommandPalette"); !tr.Focused {
			t.Errorf("palette Tab focus failed: %+v", tr)
		}
		settleAccept(tt)
		add(tt, "focus-visible")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette open")
		settleAccept(tt)
		openPalette(ins, tt, "palette open")
		dlg := deepA11y(t, tt, []ui.AccessRole{ui.RoleDialog}, "Command palette")
		if dlg.Role != ui.RoleDialog {
			t.Errorf("palette open role = %+v", dlg)
		}
		inp := deepA11y(t, tt, []ui.AccessRole{ui.RoleComboBox}, "Command palette")
		if inp.Role != ui.RoleComboBox {
			t.Errorf("palette input role = %+v, want RoleComboBox", inp)
		}
		for _, name := range []string{"Deploy release", "Invite teammate", "Toggle theme"} {
			if !deepOvrHasName(tt, name) {
				t.Errorf("palette open missing %q", name)
			}
		}
		add(tt, "open")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette keyboard down")
		settleAccept(tt)
		openPalette(ins, tt, "palette keyboard down open")
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		if opt := deepA11y(t, tt, []ui.AccessRole{ui.RoleOption, ui.RoleListItem, ui.RoleButton}, "Invite teammate"); !opt.Selected {
			t.Errorf("palette keyboard down Invite teammate = %+v", opt)
		}
		add(tt, "open-keyboard-down")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette filtered")
		settleAccept(tt)
		openPalette(ins, tt, "palette filtered open")
		tt.Type("deploy")
		deepOvrWaitNoName(t, tt, ins, "Invite teammate", "palette filtered query")
		settleAccept(tt)
		if !deepOvrHasName(tt, "Deploy release") {
			t.Errorf("palette filtered missing Deploy release")
		}
		add(tt, "filtered")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette empty")
		settleAccept(tt)
		openPalette(ins, tt, "palette empty open")
		tt.Type("zzz")
		deepOvrWaitName(t, tt, ins, "No results", "palette empty state")
		settleAccept(tt)
		if !deepHasText(tt, "Try a different search or clear the query.") {
			t.Errorf("palette empty helper text missing; texts=%q", tt.Texts())
		}
		add(tt, "empty")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette cleared")
		settleAccept(tt)
		openPalette(ins, tt, "palette cleared open")
		tt.Type("deploy")
		deepOvrWaitNoName(t, tt, ins, "Invite teammate", "palette cleared query")
		deepOvrWaitName(t, tt, ins, "Clear search", "palette clear button")
		deepClickInfo(t, tt, deepOvrAccessByName(t, tt, "Clear search"), "palette Clear search")
		deepOvrWaitName(t, tt, ins, "Invite teammate", "palette cleared restored")
		settleAccept(tt)
		add(tt, "cleared")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette selected")
		settleAccept(tt)
		openPalette(ins, tt, "palette selected open")
		deepClickInfo(t, tt, deepOvrAccessByName(t, tt, "Deploy release"), "palette Deploy release")
		deepOvrWaitNoName(t, tt, ins, "Deploy release", "palette selected closed")
		settleAccept(tt)
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleDialog}, "Command palette"); ok {
			t.Errorf("palette selected dialog still open")
		}
		add(tt, "selected-closed")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette open motion")
		settleAccept(tt)
		runAcceptMotion(tt, "open", func() {
			deepClickInfo(t, tt, deepA11y(t, tt, []ui.AccessRole{ui.RoleButton}, "Open local CommandPalette"), "palette open motion trigger")
		}, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("palette open motion still animating")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(base)
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Open local CommandPalette") }, "palette close motion")
		settleAccept(tt)
		openPalette(ins, tt, "palette close motion open")
		runAcceptMotion(tt, "close", func() { tt.Key(0, ui.KeyEscape) }, func(state string) { add(tt, state) })
		if tt.Animating() {
			t.Errorf("palette close motion still animating")
		}
		h.close(ins, tt)
	}
	return out
}

// --- Wave 10 UIArc Display & Feedback deep fixtures ---

func deepPickProps(component string, dark bool, pick string) map[string]any {
	m := map[string]any{"component": component, "dark": dark}
	if pick != "" {
		m["selected"] = pick
	}
	return m
}

func deepDispAccessNamed(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	info, ok := deepOvrTryAccessByName(tt, name)
	if !ok {
		t.Errorf("missing access name %q; all=%+v", name, tt.AccessAll())
	}
	return info
}

func deepDispButtonByName(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	if info, ok := tt.AccessByRole(ui.RoleButton, name); ok {
		return info
	}
	return deepDispAccessNamed(t, tt, name)
}

func deepDispNthButtonByName(t *testing.T, tt *ui.Tester, name string, index int) ui.AccessInfo {
	t.Helper()
	var list []ui.AccessInfo
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleButton && a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
			list = append(list, a)
		}
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].Bounds.Y == list[j].Bounds.Y {
			return list[i].Bounds.X < list[j].Bounds.X
		}
		return list[i].Bounds.Y < list[j].Bounds.Y
	})
	if index < 0 || index >= len(list) {
		t.Errorf("missing button name=%q index=%d (found %d); all=%+v", name, index, len(list), tt.AccessAll())
		return ui.AccessInfo{}
	}
	return list[index]
}

func deepDispTabTo(t *testing.T, tt *ui.Tester, name string, max int) bool {
	t.Helper()
	for i := 0; i < max; i++ {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		for _, a := range tt.AccessAll() {
			if a.Name == name && a.Focused {
				return true
			}
		}
	}
	t.Errorf("Tab did not focus %q within %d steps", name, max)
	return false
}

func deepDispOverlapCardButton(t *testing.T, tt *ui.Tester, card ui.AccessInfo, prefix string) ui.AccessInfo {
	t.Helper()
	for _, a := range tt.AccessAll() {
		if a.Role != ui.RoleButton || !strings.HasPrefix(a.Name, prefix) || a.Bounds.W <= 0 || a.Bounds.H <= 0 {
			continue
		}
		c := a.Bounds.Center()
		if c.X >= card.Bounds.X && c.X <= card.Bounds.X+card.Bounds.W &&
			c.Y >= card.Bounds.Y && c.Y <= card.Bounds.Y+card.Bounds.H {
			return a
		}
	}
	t.Errorf("missing %q button overlapping card %q; all=%+v", prefix, card.Name, tt.AccessAll())
	return ui.AccessInfo{}
}

func deepLoopGate(name string, frames map[string]visualaccept.Snapshot) visualaccept.GateResult {
	if len(frames) < len(visualaccept.MotionTicks) {
		return visualaccept.GateResult{Name: name, Pass: false, Detail: fmt.Sprintf("captured %d/%d loop frames", len(frames), len(visualaccept.MotionTicks))}
	}
	keys := make([]string, 0, len(frames))
	for k := range frames {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	base := frames[keys[0]]
	changed := 0
	for i := 1; i < len(keys); i++ {
		m := visualaccept.ImageDiff(base.Image, frames[keys[i]].Image)
		if m.DiffRatio > 0.0005 || m.MeanDiff > 1e-6 || m.ChangedPixels >= 8 {
			changed++
		}
	}
	if changed == 0 {
		return visualaccept.GateResult{Name: name, Pass: false, Detail: "loop frames never change across the sampled interval"}
	}
	return visualaccept.GateResult{Name: name, Pass: true, Detail: fmt.Sprintf("%d/%d frames differ from start", changed, len(keys)-1)}
}

func (h *acceptHarness) deepCardAndSurface(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "card-and-surface"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if !deepHasText(tt, "API credentials") || !deepHasText(tt, "Key prefix") || !deepHasText(tt, "arc_live_98a7") || !deepHasText(tt, "SurfaceMuted") {
			t.Errorf("card-and-surface default texts = %q", tt.Texts())
		}
		if info := deepDispButtonByName(t, tt, "Rotate key"); !info.Focusable || info.Disabled {
			t.Errorf("card-and-surface Rotate key ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"card-only", "surfaces-only", "surface", "surface-muted", "surface-raised", "no-description", "no-footer", "no-header", "content-only"} {
		run(pick, pick, nil)
	}
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Rotate key")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Rotate key")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "card-only"))
		settleAccept(tt)
		info := deepDispButtonByName(t, tt, "Rotate key")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "press", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepBadge(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "badge"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"Neutral", "Info", "Healthy", "Degraded", "Failed", "Categorical Oklab tones", "Teal", "Green"} {
			if !deepHasText(tt, want) {
				t.Errorf("badge default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"preview-row", "categorical", "neutral", "info-pill", "success-dot-pill", "warning-dot", "danger-outline", "small", "large"} {
		run(pick, pick)
	}
	return out
}

func (h *acceptHarness) deepBadgeAnchor(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "badge-anchor"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		inbox := deepDispButtonByName(t, tt, "Inbox")
		if !inbox.Focusable || inbox.Disabled {
			t.Errorf("badge-anchor Inbox ARIA = %+v", inbox)
		}
		if !deepHasText(tt, "7") {
			t.Errorf("badge-anchor default count missing; texts=%q", tt.Texts())
		}
		avatar, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleImage, ui.RoleGroup}, "Olivia Chen")
		if !ok || avatar.Bounds.W != 36 {
			t.Errorf("badge-anchor default avatar = %+v ok=%v", avatar, ok)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Inbox")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Inbox")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
	})
	for _, pick := range []string{"count-max", "count-zero-hidden", "dot", "placement-top-left", "placement-bottom-right", "placement-bottom-left", "label-custom"} {
		run(pick, pick, nil)
	}
	run("", "updated", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Inbox")
		deepClickInfo(t, tt, info, "badge-anchor Inbox")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "8") }, "badge-anchor count 8")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepDispButtonByName(t, tt, "Inbox")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "count", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "8") }, "badge-anchor count motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTag(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "tag"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"Static tag", "Beta", "Production", "Zero-trust", "us-east-1"} {
			if !deepHasText(tt, want) {
				t.Errorf("tag default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		btn := deepDispNthButtonByName(t, tt, "Remove", 0)
		if !btn.Focusable || btn.Disabled {
			t.Errorf("tag Remove ARIA = %+v", btn)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"static", "violet-pill", "removable"} {
		run(pick, pick, nil)
	}
	run("", "removed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispNthButtonByName(t, tt, "Remove", 0)
		deepClickInfo(t, tt, btn, "tag Remove")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Production") }, "tag removed")
	})
	run("", "hover-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispNthButtonByName(t, tt, "Remove", 0)
		tt.MoveTo(btn.Bounds.Center())
	})
	run("", "pressed-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispNthButtonByName(t, tt, "Remove", 0)
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("", "focus-visible-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := deepDispNthButtonByName(t, tt, "Remove", 0); !info.Focused {
			t.Errorf("tag Tab focus failed: %+v", info)
		}
	})
	run("", "keyboard-space", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Production") }, "tag keyboard remove")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		btn := deepDispNthButtonByName(t, tt, "Remove", 0)
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "press", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.Press(center, 0)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		btn := deepDispNthButtonByName(t, tt, "Remove", 0)
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "remove", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Production") }, "tag remove motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepAvatar(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "avatar"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if info, ok := tt.AccessByRole(ui.RoleImage, "Olivia Chen"); !ok {
			t.Errorf("avatar default missing RoleImage Olivia Chen; all=%+v", tt.AccessAll())
		} else if info.Bounds.W != 36 || info.Bounds.H != 36 {
			t.Errorf("avatar default MD bounds = %+v", info.Bounds)
		}
		if info, ok := tt.AccessByRole(ui.RoleGroup, "Maintainers"); !ok || info.Bounds.W <= 0 {
			t.Errorf("avatar default group Maintainers = %+v ok=%v", info, ok)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"sizes", "sm", "md-online", "lg-offline", "xl", "group-default", "group-sm", "group-lg", "group-max2", "group-no-label"} {
		run(pick, pick)
	}
	return out
}

func (h *acceptHarness) deepKbd(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "kbd"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"Ctrl+K", "Ctrl+Shift+P", "ESC"} {
			if !deepHasText(tt, want) {
				t.Errorf("kbd default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"cmd-k", "cmd-shift-p", "esc", "subtle", "long-text", "single-key", "subtle-esc"} {
		run(pick, pick)
	}
	return out
}

func (h *acceptHarness) deepStatusDot(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "status-dot"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"Live", "Syncing", "Offline"} {
			if !deepHasText(tt, want) {
				t.Errorf("status-dot default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		if _, ok := tt.AccessByRole(ui.RoleImage, "Status"); ok {
			t.Errorf("status-dot labeled dots should hide decorative image role")
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"live-pulse", "syncing-breathe", "offline", "unlabeled", "info", "success", "warning", "danger", "large", "small"} {
		run(pick, pick)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "unlabeled"))
		settleAccept(tt)
		if info, ok := tt.AccessByRole(ui.RoleImage, "Status"); !ok || info.Name != "Status" {
			t.Errorf("status-dot unlabeled image = %+v ok=%v", info, ok)
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "live-pulse"))
		settleAccept(tt)
		runAcceptMotion(tt, "pulse", func() {}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "syncing-breathe"))
		settleAccept(tt)
		runAcceptMotion(tt, "breathe", func() {}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepAlert(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "alert"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleAlert, "Deployment completed"); !ok {
			t.Errorf("alert default missing success alert; all=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleAlert, "Certificate expires in 5 days"); !ok {
			t.Errorf("alert default missing warning alert; all=%+v", tt.AccessAll())
		}
		dismiss := deepDispButtonByName(t, tt, "Dismiss")
		if !dismiss.Focusable {
			t.Errorf("alert Dismiss ARIA = %+v", dismiss)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"info", "success", "warning", "error", "title-only"} {
		run(pick, pick, nil)
	}
	run("warning", "hover-dismiss", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("warning", "pressed-dismiss", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("warning", "focus-visible-dismiss", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := deepDispButtonByName(t, tt, "Dismiss"); !info.Focused {
			t.Errorf("alert Tab focus failed: %+v", info)
		}
	})
	run("dismissed", "dismissed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		deepClickInfo(t, tt, btn, "alert Dismiss")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Certificate expires in 5 days") }, "alert dismissed")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "dismiss-motion"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Dismiss")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "dismiss", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Certificate expires in 5 days") }, "alert dismiss motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCallout(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "callout"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Neutral by default"); !ok {
			t.Errorf("callout default missing group; all=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Check your Go version"); !ok {
			t.Errorf("callout default missing error callout; all=%+v", tt.AccessAll())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"info", "success", "warning", "error", "title-only", "dismissible"} {
		run(pick, pick, nil)
	}
	run("dismissible", "hover-dismiss", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("dismissible", "pressed-dismiss", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("dismissible", "focus-visible-dismiss", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := deepDispButtonByName(t, tt, "Dismiss"); !info.Focused {
			t.Errorf("callout Tab focus failed: %+v", info)
		}
	})
	run("dismissed", "dismissed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		deepClickInfo(t, tt, btn, "callout Dismiss")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Neutral by default") }, "callout dismissed")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "dismiss-motion"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Dismiss")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "dismiss", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Neutral by default") }, "callout dismiss motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepBanner(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "banner"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleStatus, "v0.5.0 is available with unified native TitleBar"); !ok {
			t.Errorf("banner default missing inverted banner; all=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleStatus, "Read-only preview mode"); !ok {
			t.Errorf("banner default missing warning banner; all=%+v", tt.AccessAll())
		}
		if info := deepDispButtonByName(t, tt, "Release notes"); !info.Focusable {
			t.Errorf("banner Release notes ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"inverted", "warning", "info", "success", "error", "with-description"} {
		run(pick, pick, nil)
	}
	run("inverted", "action-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Release notes")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("inverted", "action-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Release notes")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("warning", "dismiss-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("warning", "dismiss-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("dismissed", "dismissed", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Dismiss")
		deepClickInfo(t, tt, btn, "banner Dismiss")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Read-only preview mode") }, "banner dismissed")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "dismiss-motion"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Dismiss")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "dismiss", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Read-only preview mode") }, "banner dismiss motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepToastStack(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "toast-stack"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	toastCard := func(t *testing.T, tt *ui.Tester, title string) ui.AccessInfo {
		t.Helper()
		return deepDispAccessNamed(t, tt, title)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if info := deepDispButtonByName(t, tt, "Show stack"); !info.Focusable {
			t.Errorf("toast-stack Show stack ARIA = %+v", info)
		}
		for _, want := range []string{"Changes saved", "Sync paused", "Waiting for a connection.", "Link copied"} {
			if !deepHasText(tt, want) {
				t.Errorf("toast-stack default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("empty", "empty", nil)
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		card := toastCard(t, tt, "Link copied")
		tt.MoveTo(card.Bounds.Center())
	})
	run("", "pressed-close", func(_ *mygotsx.Instance, tt *ui.Tester) {
		card := toastCard(t, tt, "Link copied")
		btn := deepDispOverlapCardButton(t, tt, card, "Dismiss")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("", "keyboard-f6", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyF6)
		tt.Frame()
	})
	run("", "keyboard-escape", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyF6)
		tt.Frame()
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Link copied") }, "toast-stack Escape dismiss")
	})
	run("single", "single", nil)
	run("many", "many", nil)
	run("success", "success", nil)
	run("error", "error", nil)
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "action"))
		settleAccept(tt)
		if !deepHasText(tt, "Archived 3 branches") || !deepHasText(tt, "Undo") {
			t.Errorf("toast-stack action texts = %q", tt.Texts())
		}
		if info := deepDispButtonByName(t, tt, "Undo"); !info.Focusable {
			t.Errorf("toast-stack Undo ARIA = %+v", info)
		}
		add(tt, "action")
		h.close(ins, tt)
	}
	run("action", "action-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Undo")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("action", "action-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Undo")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Show success toast")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "enter", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Deployment #1 succeeded") }, "toast-stack enter motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		card := toastCard(t, tt, "Link copied")
		btn := deepDispOverlapCardButton(t, tt, card, "Dismiss")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "exit", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		card := toastCard(t, tt, "Link copied")
		center := card.Bounds.Center()
		runAcceptMotion(tt, "expand", func() {
			tt.MoveTo(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSeparator(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "separator"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		sep, ok := tt.AccessByRole(ui.RoleSeparator, "")
		if !ok || sep.Bounds.H > 3 {
			t.Errorf("separator default = %+v ok=%v all=%+v", sep, ok, tt.AccessAll())
		}
		if !deepHasText(tt, "Subtotal") || !deepHasText(tt, "$28.00") {
			t.Errorf("separator default texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"single", "row-tight", "row-roomy", "short", "width-240", "thick", "vertical"} {
		run(pick, pick)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "vertical"))
		settleAccept(tt)
		sep, ok := tt.AccessByRole(ui.RoleSeparator, "")
		if !ok || !sep.Vertical || sep.Bounds.W > 3 {
			t.Errorf("separator vertical = %+v ok=%v", sep, ok)
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepProgressAndMeter(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "progress-and-meter"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		bar, okBar := tt.AccessByRole(ui.RoleProgress, "Asset upload")
		if !okBar || bar.Min != 0 || bar.Max != 1 || bar.Now < 0.64 || bar.Now > 0.66 {
			t.Errorf("progress-and-meter progress = %+v ok=%v", bar, okBar)
		}
		meter, okMeter := tt.AccessByRole(ui.RoleMeter, "Disk quota")
		if !okMeter || meter.Min != 0 || meter.Max != 100 || meter.Now != 82 {
			t.Errorf("progress-and-meter meter = %+v ok=%v", meter, okMeter)
		}
		if !deepHasText(tt, "Asset upload") || !deepHasText(tt, "65%") || !deepHasText(tt, "82 / 100 GB") {
			t.Errorf("progress-and-meter texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"progress-zero", "progress-half", "progress-complete", "indeterminate", "meter-zero", "meter-normal", "meter-warn", "meter-danger", "meter-over"} {
		run(pick, pick, nil)
	}
	run("", "slider-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		sl := deepA11y(t, tt, []ui.AccessRole{ui.RoleSlider}, "Adjust progress")
		tt.MoveTo(sl.Bounds.Center())
	})
	run("", "slider-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		sl := deepA11y(t, tt, []ui.AccessRole{ui.RoleSlider}, "Adjust progress")
		tt.MoveTo(sl.Bounds.Center())
		tt.Frame()
		tt.Press(sl.Bounds.Center(), 0)
	})
	run("", "slider-focus", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
	})
	run("", "meter-warn-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		meter := deepDispAccessNamed(t, tt, "Disk quota")
		tt.MoveTo(meter.Bounds.Center())
		tt.Advance(700 * time.Millisecond)
		tt.Frame()
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "indeterminate"))
		settleAccept(tt)
		runAcceptMotion(tt, "sweep", func() {}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "meter-motion"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Raise quota")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "meter", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepProgressCircleAndSpinner(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "progress-circle-and-spinner"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if bar, ok := tt.AccessByRole(ui.RoleProgress, "Build progress"); !ok || bar.Now < 0.71 || bar.Now > 0.73 {
			t.Errorf("progress-circle Build progress = %+v ok=%v", bar, ok)
		}
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Memory"); !ok {
			t.Errorf("progress-circle missing Memory")
		}
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Medium spinner"); !ok {
			t.Errorf("progress-circle missing Medium spinner")
		}
		if !deepHasText(tt, "72%") || !deepHasText(tt, "40%") {
			t.Errorf("progress-circle texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"circles-only", "spinners-only", "circle-zero", "circle-half", "circle-complete", "circle-tone-neutral", "circle-tone-sky", "circle-default-size", "spinner-small", "spinner-medium", "spinner-large"} {
		run(pick, pick)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "spinner-medium"))
		settleAccept(tt)
		runAcceptMotion(tt, "spin", func() {}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "circle-motion"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Advance build")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "progress", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSkeletonAndLoading(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "skeleton-and-loading"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Toggle LoadingOverlay")
		if sw.Checked || sw.Disabled {
			t.Errorf("skeleton-and-loading default switch = %+v", sw)
		}
		if !deepHasText(tt, "Profile summary") {
			t.Errorf("skeleton-and-loading default texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"loading", "loading-no-label", "skeleton-circle", "skeleton-lines"} {
		run(pick, pick, nil)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "loading"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleStatus, "Syncing records"); !ok {
			t.Errorf("skeleton-and-loading loading missing status overlay; all=%+v", tt.AccessAll())
		}
		if !deepHasText(tt, "Syncing records") {
			t.Errorf("skeleton-and-loading loading missing label text")
		}
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "loading-no-label"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleStatus, "Syncing records"); !ok {
			t.Errorf("skeleton-and-loading loading-no-label missing status overlay")
		}
		// Spinner/status accessible labels are also listed by Tester.Texts, so
		// check the rendered label text role specifically (reference
		// loading-no-label has no role=text "Syncing records" node).
		if _, ok := tt.AccessByRole(ui.RoleText, "Syncing records"); ok {
			t.Errorf("skeleton-and-loading loading-no-label should hide label text")
		}
		h.close(ins, tt)
	}
	run("", "switch-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Toggle LoadingOverlay")
		tt.MoveTo(sw.Bounds.Center())
	})
	run("", "switch-focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Toggle LoadingOverlay"); !sw.Focused {
			t.Errorf("skeleton-and-loading Tab focus failed: %+v", sw)
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "motion-enter"))
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Toggle LoadingOverlay")
		center := sw.Bounds.Center()
		runAcceptMotion(tt, "enter", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			// Reference Go switch state flips synchronously in the click; our
			// non-text change event is async, so wait until the loading overlay
			// mounts before sampling the motion frames.
			deepWait(t, tt, ins, func() bool {
				_, ok := tt.AccessByRole(ui.RoleStatus, "Syncing records")
				return ok
			}, "loading overlay enter mounted")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "loading-exit"))
		settleAccept(tt)
		sw := deepA11y(t, tt, []ui.AccessRole{ui.RoleSwitch}, "Toggle LoadingOverlay")
		center := sw.Bounds.Center()
		runAcceptMotion(tt, "exit", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			// Same async switch change as enter: wait until the JS loading signal
			// clears (content no longer IgnoreInput, overlay stays accessible during
			// the Presence fade), matching the reference synchronous click before
			// sampling the exit fade.
			deepWait(t, tt, ins, func() bool {
				return len(tt.AccessAll()) == 7
			}, "loading overlay exit started")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		runAcceptMotion(tt, "skeleton", func() {}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepEmptyStateAndResult(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "empty-state-and-result"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleGroup, "No matching services"); !ok {
			t.Errorf("empty-state-and-result missing empty group; all=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Workspace ready"); !ok {
			t.Errorf("empty-state-and-result missing result group; all=%+v", tt.AccessAll())
		}
		if info := deepDispButtonByName(t, tt, "Clear filters"); !info.Focusable {
			t.Errorf("empty-state-and-result Clear filters ARIA = %+v", info)
		}
		if info := deepDispButtonByName(t, tt, "Open dashboard"); !info.Focusable {
			t.Errorf("empty-state-and-result Open dashboard ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	for _, pick := range []string{"empty-only", "empty-no-action", "result-success", "result-info", "result-warning", "result-error", "result-no-actions", "result-no-desc"} {
		run(pick, pick, nil)
	}
	run("hover-clear", "hover-clear", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Clear filters")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("pressed-clear", "pressed-clear", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Clear filters")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("focus-clear", "focus-clear", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := deepDispButtonByName(t, tt, "Clear filters"); !info.Focused {
			t.Errorf("empty-state-and-result focus Clear filters failed: %+v", info)
		}
	})
	run("hover-open", "hover-open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Open dashboard")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("pressed-open", "pressed-open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Open dashboard")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("focus-open", "focus-open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := deepDispButtonByName(t, tt, "Open dashboard"); !info.Focused {
			t.Errorf("empty-state-and-result focus Open dashboard failed: %+v", info)
		}
	})
	return out
}

func (h *acceptHarness) deepCodeBlockAndSnippet(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "code-block-and-snippet"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"main.go", "go", "go run ./cmd/gallery"} {
			if !deepHasText(tt, want) {
				t.Errorf("code-block-and-snippet default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		if _, ok := tt.AccessByRole(ui.RoleGroup, "main.go source code"); !ok {
			t.Errorf("code-block missing group main.go source code; all=%+v", tt.AccessAll())
		}
		if info := deepDispButtonByName(t, tt, "Copy code"); !info.Focusable {
			t.Errorf("code-block Copy code ARIA = %+v", info)
		}
		if info := deepDispButtonByName(t, tt, "Toggle line numbers"); !info.Focusable {
			t.Errorf("code-block Toggle line numbers ARIA = %+v", info)
		}
		if info := deepDispButtonByName(t, tt, "Copy command"); !info.Focusable {
			t.Errorf("snippet Copy command ARIA = %+v", info)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("snippet-only", "snippet-only", nil)
	run("snippet-only", "snippet-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Copy command")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("snippet-only", "snippet-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Copy command")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("snippet-only", "snippet-focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if info := deepDispButtonByName(t, tt, "Copy command"); !info.Focused {
			t.Errorf("snippet Tab focus failed: %+v", info)
		}
	})
	run("snippet-copied", "snippet-copied", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Copy command")
		deepClickInfo(t, tt, btn, "snippet Copy command")
		// The reference CopyButton applies its confirmation synchronously in the
		// clipboard callback; our writeText Promise resolves in a microtask, so
		// wait for the visible Copied confirmation before settling.
		deepWait(t, tt, ins, func() bool {
			return tt.Clipboard() == "go run ./cmd/gallery" && deepHasText(tt, "Copied")
		}, "snippet copied clipboard")
	})
	run("code-only", "code-only", nil)
	run("code-only", "code-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Copy code")
		tt.MoveTo(btn.Bounds.Center())
	})
	run("code-only", "code-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Copy code")
		tt.MoveTo(btn.Bounds.Center())
		tt.Frame()
		tt.Press(btn.Bounds.Center(), 0)
	})
	run("code-only", "code-focus", func(_ *mygotsx.Instance, tt *ui.Tester) {
		deepDispTabTo(t, tt, "Copy code", 4)
	})
	run("code-only", "code-copied", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Copy code")
		deepClickInfo(t, tt, btn, "code Copy code")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Copied") }, "code copied")
	})
	run("code-only", "code-lines-off", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Toggle line numbers")
		deepClickInfo(t, tt, btn, "code Toggle line numbers")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "1") }, "code lines off")
	})
	run("collapsed", "collapsed", nil)
	run("collapsed", "expanded", func(ins *mygotsx.Instance, tt *ui.Tester) {
		btn := deepDispButtonByName(t, tt, "Show all 17 lines")
		deepClickInfo(t, tt, btn, "code Show all")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Show fewer lines") }, "code expanded")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "code-only"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Copy code")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "copy", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Copied") }, "code copy motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "collapsed"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Show all 17 lines")
		center := btn.Bounds.Center()
		runAcceptMotion(tt, "expand", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
			deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Show fewer lines") }, "code expand motion")
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "collapsed"))
		settleAccept(tt)
		btn := deepDispButtonByName(t, tt, "Show all 17 lines")
		deepClickInfo(t, tt, btn, "code expand before collapse")
		settleAccept(tt)
		collapse := deepDispButtonByName(t, tt, "Show fewer lines")
		center := collapse.Bounds.Center()
		runAcceptMotion(tt, "collapse", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepTimeline(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "timeline"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleList, "Release activity"); !ok {
			t.Errorf("timeline default missing list; all=%+v", tt.AccessAll())
		}
		if !deepHasText(tt, "Production") || !deepHasText(tt, "rollout reached 100% of edge regions") || !deepHasText(tt, "v0.5.0-rc2") {
			t.Errorf("timeline default texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("complete", "complete", nil)
	run("single", "single", nil)
	run("content", "content", nil)
	run("tone-danger", "tone-danger", nil)
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "expandable-collapsed"))
		settleAccept(tt)
		if info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton}, "expand rollout details"); !ok {
			t.Errorf("timeline expandable missing toggle button; all=%+v", tt.AccessAll())
		} else if info.Expanded {
			t.Errorf("timeline expandable initially expanded = %+v", info)
		}
		add(tt, "expandable-collapsed")
		h.close(ins, tt)
	}
	run("expandable-expanded", "expandable-expanded", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispAccessNamed(t, tt, "expand rollout details")
		deepClickInfo(t, tt, info, "timeline expand rollout details")
	})
	run("expandable-hover", "expandable-hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispAccessNamed(t, tt, "expand rollout details")
		tt.MoveTo(info.Bounds.Center())
	})
	run("expandable-pressed", "expandable-pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispAccessNamed(t, tt, "expand rollout details")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("expandable-focus", "expandable-focus", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
	})
	run("expandable-keyboard-enter", "expandable-keyboard-enter", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispAccessNamed(t, tt, "expand rollout details")
		if info.Focusable {
			tt.Focus("expand rollout details")
			tt.Frame()
		}
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "expandable-collapsed"))
		settleAccept(tt)
		info := deepDispAccessNamed(t, tt, "expand rollout details")
		center := info.Bounds.Center()
		runAcceptMotion(tt, "expand", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "expandable-collapsed"))
		settleAccept(tt)
		info := deepDispAccessNamed(t, tt, "expand rollout details")
		deepClickInfo(t, tt, info, "timeline expand before collapse")
		settleAccept(tt)
		info2 := deepDispAccessNamed(t, tt, "expand rollout details")
		center := info2.Bounds.Center()
		runAcceptMotion(tt, "collapse", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

// --- Wave 11 UIArc Navigation + Developer deep fixtures ---

func deepNavDevAccess(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
	t.Helper()
	if info, ok := deepOvrTryAccessByName(tt, name); ok {
		return info
	}
	t.Errorf("missing access name %q; all=%+v", name, tt.AccessAll())
	return ui.AccessInfo{}
}

func deepNavDevCollectRole(tt *ui.Tester, role ui.AccessRole) []ui.AccessInfo {
	var out []ui.AccessInfo
	for _, a := range tt.AccessAll() {
		if a.Role == role && a.Bounds.W > 0 && a.Bounds.H > 0 {
			out = append(out, a)
		}
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Bounds.Y == out[j].Bounds.Y {
			return out[i].Bounds.X < out[j].Bounds.X
		}
		return out[i].Bounds.Y < out[j].Bounds.Y
	})
	return out
}

func deepNavDevHasRole(tt *ui.Tester, role ui.AccessRole) bool {
	return len(deepNavDevCollectRole(tt, role)) > 0
}

func deepNavDevHasTextSubstr(tt *ui.Tester, sub string) bool {
	for _, s := range tt.Texts() {
		if strings.Contains(s, sub) {
			return true
		}
	}
	return false
}

func deepNavDevHasFocused(tt *ui.Tester) bool {
	for _, a := range tt.AccessAll() {
		if a.Focused {
			return true
		}
	}
	return false
}

func deepNavDevCenter(t *testing.T, tt *ui.Tester, text, what string) ui.Point {
	t.Helper()
	r, ok := tt.Find(text)
	if !ok {
		t.Errorf("missing %s %q; texts=%q", what, text, tt.Texts())
		return ui.Point{}
	}
	return r.Center()
}

func deepNavDevHoverText(t *testing.T, tt *ui.Tester, text, what string) {
	t.Helper()
	if err := tt.Hover(text); err != nil {
		t.Errorf("hover %s %q: %v", what, text, err)
	}
}

func (h *acceptHarness) deepBreadcrumb(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "breadcrumb"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		nav, ok := tt.AccessByRole(ui.RoleNavigation, "Navigation path")
		if !ok || nav.Bounds.W <= 0 {
			t.Errorf("breadcrumb default missing navigation landmark; all=%+v", tt.AccessAll())
		}
		for _, name := range []string{"Components", "Tables & Lists", "Tree table"} {
			if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleLink, ui.RoleButton}, name); !ok {
				t.Errorf("breadcrumb default missing ancestor %q; all=%+v", name, tt.AccessAll())
			}
		}
		if !deepHasText(tt, "Settings") || !deepHasText(tt, "Components") {
			t.Errorf("breadcrumb default texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "Tables & Lists")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "Tree table")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		info := deepNavDevAccess(t, tt, "Components")
		if !info.Focused {
			t.Errorf("breadcrumb Tab focus failed: %+v", info)
		}
	})
	run("", "truncated", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Tables & Lists")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Tree table") }, "breadcrumb truncated")
	})
	run("", "root-only", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Components")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Tables & Lists") }, "breadcrumb root only")
	})
	run("", "restored", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Tree table")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Settings") }, "breadcrumb truncated for restore")
		deepOvrClickName(t, tt, "Restore full path")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Settings") }, "breadcrumb restored")
	})
	run("static", "static", nil)
	run("", "keyboard-enter", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "Tables & Lists") }, "breadcrumb keyboard enter")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, "Tables & Lists")
		runAcceptMotion(tt, "hover", func() { tt.MoveTo(info.Bounds.Center()) }, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepPagination(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "pagination"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	sel := func(tt *ui.Tester, name string) ui.AccessInfo {
		info := deepNavDevAccess(t, tt, name)
		return info
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleNavigation, "Pagination"); !ok {
			t.Errorf("pagination default missing navigation landmark; all=%+v", tt.AccessAll())
		}
		prev := deepDispButtonByName(t, tt, "Previous page")
		if !prev.Disabled {
			t.Errorf("pagination page1 previous should be disabled: %+v", prev)
		}
		next := deepDispButtonByName(t, tt, "Next page")
		if next.Disabled {
			t.Errorf("pagination page1 next should be enabled: %+v", next)
		}
		p1 := deepDispButtonByName(t, tt, "Page 1")
		if !p1.Selected && !p1.Checked {
			t.Errorf("pagination page1 should be selected: %+v", p1)
		}
		if !deepHasText(tt, "Showing items 1–20 of 240 (page 1 of 12)") {
			t.Errorf("pagination default readout = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "Page 3")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "Page 3")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("pagination Tab did not focus any control; all=%+v", tt.AccessAll())
		}
	})
	run("", "selected-page3", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Page 3")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Showing items 41–60 of 240 (page 3 of 12)") }, "pagination page 3")
		p3 := sel(tt, "Page 3")
		if !p3.Selected && !p3.Checked {
			t.Errorf("pagination page3 should be selected: %+v", p3)
		}
	})
	run("", "next-page", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Next page")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Showing items 21–40 of 240 (page 2 of 12)") }, "pagination next page")
	})
	run("", "last-page", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Page 12")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Showing items 221–240 of 240 (page 12 of 12)") }, "pagination last page")
		next := deepDispButtonByName(t, tt, "Next page")
		if !next.Disabled {
			t.Errorf("pagination last page next should be disabled: %+v", next)
		}
	})
	run("", "keyboard-page2", func(ins *mygotsx.Instance, tt *ui.Tester) {
		if err := tt.Focus("Page 2"); err != nil {
			t.Errorf("pagination focus Page 2: %v", err)
		}
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Showing items 21–40 of 240 (page 2 of 12)") }, "pagination keyboard page 2")
	})
	run("compact", "compact", nil)
	run("compact-next", "compact-next", func(ins *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "1 / 10") {
			t.Errorf("pagination compact initial summary = %q", tt.Texts())
		}
		deepOvrClickName(t, tt, "Next page")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "2 / 10") }, "pagination compact next")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, "Page 3")
		// Reference captureMotion samples 0ms after its single post-trigger
		// frame, so the trigger must not add an extra Frame here.
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(info.Bounds.Center())
		}, func(state string) { add(tt, state) })
		if !deepHasText(tt, "Showing items 41–60 of 240 (page 3 of 12)") {
			t.Errorf("pagination select motion did not reach page 3: %q", tt.Texts())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepNavigationMenu(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "navigation-menu"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleNavigation, "Workspace"); !ok {
			t.Errorf("navigation-menu default missing Workspace landmark; all=%+v", tt.AccessAll())
		}
		mail, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleMenuButton, ui.RoleButton}, "Mail")
		if !ok {
			t.Errorf("navigation-menu default missing Mail trigger; all=%+v", tt.AccessAll())
		} else if mail.Expanded {
			t.Errorf("navigation-menu default Mail should be closed: %+v", mail)
		}
		if !deepHasText(tt, "Inbox") {
			t.Errorf("navigation-menu default status texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "hover-open", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "Mail")
		tt.MoveTo(info.Bounds.Center())
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, "Mail")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
		add(tt, "pressed")
		h.close(ins, tt)
	}
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("navigation-menu Tab did not focus a trigger; all=%+v", tt.AccessAll())
		}
	})
	run("", "open", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Mail")
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Sent") && deepOvrHasName(tt, "Drafts") }, "navigation-menu open panel")
		mail := deepNavDevAccess(t, tt, "Mail")
		if !mail.Expanded {
			t.Errorf("navigation-menu open Mail expanded = false: %+v", mail)
		}
	})
	run("", "open-hover-item", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Mail")
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Sent") }, "navigation-menu open for hover")
		info := deepNavDevAccess(t, tt, "Sent")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "open-keyboard-down", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		mail := deepNavDevAccess(t, tt, "Mail")
		if !mail.Expanded {
			t.Errorf("navigation-menu keyboard Down did not open Mail: %+v", mail)
		}
	})
	run("", "selected-sent", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Mail")
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Sent") }, "navigation-menu open for select")
		deepOvrClickName(t, tt, "Sent")
		deepWait(t, tt, ins, func() bool { return !deepOvrHasName(tt, "Drafts") && deepHasText(tt, "Sent") }, "navigation-menu selected sent")
	})
	run("", "contact", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Contacts")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Contacts") }, "navigation-menu contact")
	})
	run("", "closed-after-escape", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Mail")
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Sent") }, "navigation-menu open for escape")
		tt.Key(0, ui.KeyEscape)
		tt.Frame()
		settleAccept(tt)
		if deepOvrHasName(tt, "Drafts") {
			t.Errorf("navigation-menu Escape did not dismiss the panel")
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, "Mail")
		// Reference captureMotion samples 0ms after its single post-trigger
		// frame, so the trigger must not add an extra Frame here.
		runAcceptMotion(tt, "open", func() {
			tt.ClickAt(info.Bounds.Center())
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		deepOvrClickName(t, tt, "Mail")
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "Sent") }, "navigation-menu close motion open")
		settleAccept(tt)
		// Reference captureMotion samples 0ms after its single post-trigger
		// frame, so the trigger must not add an extra Frame here.
		runAcceptMotion(tt, "close", func() {
			tt.Key(0, ui.KeyEscape)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepAccordion(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "accordion"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	firstTitle := "What makes Neutral the default accent?"
	secondTitle := "Are animations disabled when Reduce motion is on?"
	firstNote := "Neutral uses high-contrast monochrome Foreground/Background controls so data, status tones, and icons remain effortless to scan."
	secondNote := "Yes. Appearance.ReduceMotion and OS preferences synchronize immediately across every spring transition."
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		first := deepNavDevAccess(t, tt, firstTitle)
		second := deepNavDevAccess(t, tt, secondTitle)
		if !first.Expanded || second.Expanded {
			t.Errorf("accordion default expanded states first=%v second=%v", first.Expanded, second.Expanded)
		}
		if !deepHasText(tt, firstNote) || deepHasText(tt, secondNote) {
			t.Errorf("accordion default panel texts = %q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("all-closed", "all-closed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		first := deepNavDevAccess(t, tt, firstTitle)
		if first.Expanded || deepHasText(tt, firstNote) {
			t.Errorf("accordion all-closed should hide panels: first=%+v", first)
		}
	})
	run("", "open-second", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, secondTitle)
		deepClickInfo(t, tt, info, "accordion second header")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, secondNote) }, "accordion second open")
		first := deepNavDevAccess(t, tt, firstTitle)
		second := deepNavDevAccess(t, tt, secondTitle)
		if !first.Expanded || !second.Expanded {
			t.Errorf("accordion multiple open states first=%v second=%v", first.Expanded, second.Expanded)
		}
	})
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, secondTitle)
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, secondTitle)
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("accordion Tab did not focus a header; all=%+v", tt.AccessAll())
		}
	})
	run("keyboard-enter", "keyboard-enter", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, firstNote) }, "accordion keyboard enter")
		first := deepNavDevAccess(t, tt, firstTitle)
		if !first.Expanded {
			t.Errorf("accordion keyboard enter did not expand first: %+v", first)
		}
	})
	run("", "keyboard-down", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		second := deepNavDevAccess(t, tt, secondTitle)
		if !second.Focused {
			t.Errorf("accordion ArrowDown did not move focus to second header: %+v", second)
		}
	})
	run("disabled", "disabled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		first := deepNavDevAccess(t, tt, firstTitle)
		if !first.Disabled {
			t.Errorf("accordion disabled header ARIA = %+v", first)
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "all-closed"))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, firstTitle)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "expand", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, firstTitle)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "collapse", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepCollapsible(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "collapsible"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	trigger := "Environment diagnostics"
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, trigger)
		if !info.Expanded {
			t.Errorf("collapsible default trigger should be expanded: %+v", info)
		}
		for _, want := range []string{"Runtime", "windows / amd64", "UI kit", "mygoui v0.5.0"} {
			if !deepHasText(tt, want) {
				t.Errorf("collapsible default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("collapsed", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, trigger)
		if info.Expanded || deepHasText(tt, "windows / amd64") {
			t.Errorf("collapsible collapsed should hide content: %+v", info)
		}
	})
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, trigger)
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, trigger)
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		info := deepNavDevAccess(t, tt, trigger)
		if !info.Focused {
			t.Errorf("collapsible Tab focus failed: %+v", info)
		}
	})
	run("keyboard-enter", "keyboard-enter", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "windows / amd64") }, "collapsible keyboard enter")
		info := deepNavDevAccess(t, tt, trigger)
		if !info.Expanded {
			t.Errorf("collapsible keyboard Enter did not expand: %+v", info)
		}
	})
	run("", "keyboard-space", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeySpace)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "windows / amd64") }, "collapsible keyboard space")
		info := deepNavDevAccess(t, tt, trigger)
		if info.Expanded {
			t.Errorf("collapsible keyboard Space did not collapse: %+v", info)
		}
	})
	run("disabled", "disabled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, trigger)
		if !info.Disabled {
			t.Errorf("collapsible disabled trigger ARIA = %+v", info)
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "collapsed"))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, trigger)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "expand", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, trigger)
		center := info.Bounds.Center()
		runAcceptMotion(tt, "collapse", func() {
			tt.MoveTo(center)
			tt.Frame()
			tt.ClickAt(center)
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepSteps(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "steps"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	stepSel := func(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
		t.Helper()
		info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton, ui.RoleListItem}, name)
		if !ok {
			t.Errorf("missing step %q; all=%+v", name, tt.AccessAll())
		}
		return info
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleList, "Setup progress"); !ok {
			t.Errorf("steps default missing Setup progress list; all=%+v", tt.AccessAll())
		}
		for _, want := range []string{"Workspace", "Name and region", "Access keys", "Token scopes", "Deploy", "Verify rollout"} {
			if !deepHasText(tt, want) {
				t.Errorf("steps default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		current := stepSel(t, tt, "Access keys")
		if !current.Selected && !current.Checked {
			t.Errorf("steps default current Access keys should be selected: %+v", current)
		}
		back := deepDispButtonByName(t, tt, "Back")
		next := deepDispButtonByName(t, tt, "Next step")
		if back.Disabled || next.Disabled {
			t.Errorf("steps default buttons back=%+v next=%+v", back, next)
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("step0", "step0", func(_ *mygotsx.Instance, tt *ui.Tester) {
		back := deepDispButtonByName(t, tt, "Back")
		if !back.Disabled {
			t.Errorf("steps step0 Back should be disabled: %+v", back)
		}
		current := stepSel(t, tt, "Workspace")
		if !current.Selected && !current.Checked {
			t.Errorf("steps step0 Workspace should be selected: %+v", current)
		}
	})
	run("complete", "complete", func(_ *mygotsx.Instance, tt *ui.Tester) {
		next := deepDispButtonByName(t, tt, "Next step")
		if !next.Disabled {
			t.Errorf("steps complete Next step should be disabled: %+v", next)
		}
	})
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := stepSel(t, tt, "Workspace")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := stepSel(t, tt, "Workspace")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("steps Tab did not focus a step; all=%+v", tt.AccessAll())
		}
	})
	run("", "keyboard-select", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		deepWait(t, tt, ins, func() bool { return deepDispButtonByName(t, tt, "Back").Disabled }, "steps keyboard select")
		current := stepSel(t, tt, "Workspace")
		if !current.Selected && !current.Checked {
			t.Errorf("steps keyboard select did not move to Workspace: %+v", current)
		}
	})
	run("", "next-step", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "Next step")
		deepWait(t, tt, ins, func() bool {
			info := stepSel(t, tt, "Deploy")
			return info.Selected || info.Checked
		}, "steps next step")
	})
	run("vertical-error", "vertical-error", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if _, ok := tt.AccessByRole(ui.RoleList, "Build pipeline"); !ok {
			t.Errorf("steps vertical missing Build pipeline list; all=%+v", tt.AccessAll())
		}
		for _, want := range []string{"Clone repository", "Fetched 124 objects", "Compile binary", "Missing CGO toolchain", "Publish artifact", "Pending build"} {
			if !deepHasText(tt, want) {
				t.Errorf("steps vertical missing text %q; texts=%q", want, tt.Texts())
			}
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepDispButtonByName(t, tt, "Next step")
		runAcceptMotion(tt, "step", func() {
			tt.MoveTo(info.Bounds.Center())
			tt.Frame()
			tt.ClickAt(info.Bounds.Center())
			tt.Frame()
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDocumentTabs(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "document-tabs"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	tabSel := func(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
		t.Helper()
		info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTab, ui.RoleButton}, name)
		if !ok {
			t.Errorf("missing document tab %q; all=%+v", name, tt.AccessAll())
		}
		return info
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"README.md", "actions.go", "tokens.go", "gallery.go"} {
			if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTab}, want); !ok {
				t.Errorf("document-tabs default missing tab %q; all=%+v", want, tt.AccessAll())
			}
		}
		active := tabSel(t, tt, "actions.go")
		if !active.Selected && !active.Checked {
			t.Errorf("document-tabs default actions.go should be active: %+v", active)
		}
		if !deepHasText(tt, "Active document: actions.go") {
			t.Errorf("document-tabs default readout = %q", tt.Texts())
		}
		// Reference document tabs hide per-tab close controls from assistive
		// technology (MyGo TabsParts.CloseButton is AccessHidden(true); Delete
		// on the tab closes it). Assert the reference descriptions and that the
		// close control still exists visually without becoming an ARIA button.
		for want, desc := range map[string]string{"README.md": "Pinned", "actions.go": "Unsaved changes"} {
			info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTab}, want)
			if !ok || info.Description != desc {
				t.Errorf("document-tabs tab %q description = %q, want %q", want, info.Description, desc)
			}
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton}, "Close tab actions.go"); ok {
			t.Errorf("document-tabs close controls should be hidden from accessibility like the reference")
		}
		if _, ok := tt.Find("Close tab README.md"); ok {
			t.Errorf("document-tabs pinned README.md should not expose a close control")
		}
		if _, ok := tt.Find("Close tab actions.go"); !ok {
			t.Errorf("document-tabs missing visual close control for actions.go; texts=%q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "hover", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "tokens.go")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepNavDevAccess(t, tt, "gallery.go")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("document-tabs Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	run("", "selected-tokens", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepOvrClickName(t, tt, "tokens.go")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active document: tokens.go") }, "document-tabs select tokens")
		active := tabSel(t, tt, "tokens.go")
		if !active.Selected && !active.Checked {
			t.Errorf("document-tabs tokens.go should be active: %+v", active)
		}
	})
	run("", "closed-tokens", func(ins *mygotsx.Instance, tt *ui.Tester) {
		// Reference close controls are visual-only (AccessHidden), so click by
		// their label instead of via the accessibility tree.
		deepClickLabel(t, tt, "Close tab tokens.go")
		deepWait(t, tt, ins, func() bool { return !deepOvrHasName(tt, "tokens.go") }, "document-tabs close tokens")
		if !deepHasText(tt, "Active document: actions.go") {
			t.Errorf("document-tabs after close readout = %q", tt.Texts())
		}
	})
	run("", "closed-dirty", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepClickLabel(t, tt, "Close tab actions.go")
		settleAccept(tt)
		if !deepOvrHasName(tt, "Close without saving?") {
			t.Errorf("document-tabs dirty close did not prompt confirmation; all=%+v", tt.AccessAll())
		}
	})
	run("", "keyboard-right", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		tt.Key(0, ui.KeyRight)
		tt.Frame()
		active := tabSel(t, tt, "tokens.go")
		if !active.Selected && !active.Checked {
			t.Errorf("document-tabs Right did not activate next tab: %+v", active)
		}
	})
	run("", "added", func(ins *mygotsx.Instance, tt *ui.Tester) {
		// Reference harness clicks New tab (pointer rests on the add control,
		// so its hover state is part of the reference frame); align the
		// fixture interaction with that trigger.
		deepClickLabel(t, tt, "New tab")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "Active document: untitled-4.go") }, "document-tabs add tab")
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleTab}, "untitled-4.go"); !ok {
			t.Errorf("document-tabs missing added tab; all=%+v", tt.AccessAll())
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := deepNavDevAccess(t, tt, "tokens.go")
		// Reference captureMotion triggers the click and lets the following
		// Frame apply it; avoid an extra pre-capture frame that would advance
		// the animation clock ahead of the reference 0ms sample.
		runAcceptMotion(tt, "select", func() {
			tt.ClickAt(info.Bounds.Center())
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepJsonViewer(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "json-viewer"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	searchField := func(t *testing.T, tt *ui.Tester) ui.AccessInfo {
		t.Helper()
		info, ok := tt.AccessByRole(ui.RoleTextField, "Search JSON")
		if !ok {
			t.Errorf("json-viewer missing Search JSON field; all=%+v", tt.AccessAll())
		}
		return info
	}
	searchType := func(t *testing.T, tt *ui.Tester, text string) {
		t.Helper()
		info := searchField(t, tt)
		deepClickInfo(t, tt, info, "json-viewer Search JSON")
		tt.Type(text)
		tt.Frame()
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if info, ok := tt.AccessByRole(ui.RoleGroup, "Cluster status JSON"); !ok || info.Bounds.W <= 0 {
			t.Errorf("json-viewer default missing labeled group; all=%+v", tt.AccessAll())
		}
		for _, want := range []string{"cluster", "service", "\"edge-gateway\"", "version", "\"2.4.0\"", "healthy", "true", "replicas", "limits", "maxConnections", "4096", "tlsFallback", "null"} {
			if !deepHasText(tt, want) {
				t.Errorf("json-viewer default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		searchField(t, tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	run("collapsed", "collapsed", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if deepHasText(tt, "\"edge-gateway\"") {
			t.Errorf("json-viewer collapsed should hide children; texts=%q", tt.Texts())
		}
		if !deepHasText(tt, "cluster") {
			t.Errorf("json-viewer collapsed missing root; texts=%q", tt.Texts())
		}
	})
	run("invalid", "invalid", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "Invalid JSON") {
			t.Errorf("json-viewer invalid missing Invalid JSON error; texts=%q", tt.Texts())
		}
	})
	run("", "selected-service", func(ins *mygotsx.Instance, tt *ui.Tester) {
		deepClickLabel(t, tt, "service")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "cluster.service") }, "json-viewer selected service")
	})
	run("", "hover-version", func(_ *mygotsx.Instance, tt *ui.Tester) {
		deepNavDevHoverText(t, tt, "version", "json-viewer row")
	})
	run("", "focus-search", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("json-viewer Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	run("", "search-match", func(ins *mygotsx.Instance, tt *ui.Tester) {
		searchType(t, tt, "latency")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "1/2") }, "json-viewer search match")
		// Reference renders the whole key/value as one highlighted Text node
		// (native HighlightText) rather than splitting matched substrings into
		// separate text nodes, so assert the full key text like the reference
		// ARIA tree exposes it.
		if !deepNavDevHasTextSubstr(tt, "latencyMs") {
			t.Errorf("json-viewer search missing highlighted latencyMs key; texts=%q", tt.Texts())
		}
	})
	run("", "search-next", func(ins *mygotsx.Instance, tt *ui.Tester) {
		searchType(t, tt, "latency")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "1/2") }, "json-viewer search next prepare")
		deepOvrClickName(t, tt, "Next match")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "cluster.replicas[1].latencyMs") }, "json-viewer search next")
	})
	run("", "search-empty", func(ins *mygotsx.Instance, tt *ui.Tester) {
		searchType(t, tt, "zzz")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "0/0") }, "json-viewer search empty")
	})
	run("", "cleared", func(ins *mygotsx.Instance, tt *ui.Tester) {
		searchType(t, tt, "latency")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "1/2") }, "json-viewer search prepare clear")
		deepOvrClickName(t, tt, "Clear")
		deepWait(t, tt, ins, func() bool { return !deepHasText(tt, "1/2") && deepHasText(tt, "\"edge-gateway\"") }, "json-viewer search cleared")
	})
	// Reference harness (refNavDevFocusTree) enters the tree by tabbing until
	// a focused node sits inside the tree bounds; the native VirtualList
	// exposes its rows as focusable list items rather than a focusable list.
	// Match that interaction instead of focusing the list node directly.
	focusTree := func(t *testing.T, tt *ui.Tester) {
		t.Helper()
		for i := 0; i < 48; i++ {
			tt.Key(0, ui.KeyTab)
			tt.Frame()
			for _, a := range tt.AccessAll() {
				if a.Focused && a.Bounds.Y > 60 && a.Bounds.Y < 360 {
					return
				}
			}
		}
		t.Errorf("json-viewer Tab did not enter tree; all=%+v", tt.AccessAll())
	}
	// Reference harness (refNavDevCaptureJSONViewer) focuses the tree via
	// refNavDevFocusTree, which lands on the first row's Copy value button,
	// then sends Down/Enter without changing the selected path or collapsing
	// rows in the reference snapshot. Our earlier assertions expecting the
	// path bar to move to cluster.healthy and limits to collapse contradicted
	// that reference interaction, so keep the same keys and assert the
	// reference-equivalent unchanged state.
	run("", "keyboard-down", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusTree(t, tt)
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		settleAccept(tt)
		if !deepHasText(tt, "maxConnections") {
			t.Errorf("json-viewer keyboard down unexpectedly collapsed limits; texts=%q", tt.Texts())
		}
	})
	run("", "keyboard-enter", func(ins *mygotsx.Instance, tt *ui.Tester) {
		focusTree(t, tt)
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		tt.Key(0, ui.KeyDown)
		tt.Frame()
		tt.Key(0, ui.KeyEnter)
		tt.Frame()
		settleAccept(tt)
		if !deepHasText(tt, "maxConnections") {
			t.Errorf("json-viewer keyboard enter unexpectedly collapsed limits; texts=%q", tt.Texts())
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		runAcceptMotion(tt, "toggle", func() {
			deepClickLabel(t, tt, "replicas")
			tt.Frame()
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepMarkdownView(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "markdown-view"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		for _, want := range []string{"Architecture Overview", "Oklab light & dark palette", "Virtualized side-by-side diff", "kit.MarkdownView(doc, kit.MarkdownOptions{})"} {
			if !deepNavDevHasTextSubstr(tt, want) {
				t.Errorf("markdown-view default missing text %q; texts=%q", want, tt.Texts())
			}
		}
		if !deepNavDevHasTextSubstr(tt, "Theme tokens adapt automatically between Light and Dark modes.") {
			t.Errorf("markdown-view default missing alert body; texts=%q", tt.Texts())
		}
		if !deepNavDevHasRole(tt, ui.RoleHeading) {
			t.Errorf("markdown-view default missing heading roles; all=%+v", tt.AccessAll())
		}
		if !deepNavDevHasRole(tt, ui.RoleTable) {
			t.Errorf("markdown-view default missing table role; all=%+v", tt.AccessAll())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("headings", "headings", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Heading 1", "Heading 2", "Heading 3", "Heading 4", "Heading 5", "Heading 6"} {
			if !deepNavDevHasTextSubstr(tt, want) {
				t.Errorf("markdown-view headings missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	run("inline", "inline", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepNavDevHasTextSubstr(tt, "Plain text with") || !deepNavDevHasTextSubstr(tt, "Autolink") {
			t.Errorf("markdown-view inline texts = %q", tt.Texts())
		}
	})
	run("lists", "lists", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Parse", "Render inline", "Nested bullet with", "First item", "Nested item"} {
			if !deepNavDevHasTextSubstr(tt, want) {
				t.Errorf("markdown-view lists missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	run("tasks", "tasks", func(_ *mygotsx.Instance, tt *ui.Tester) {
		boxes := deepNavDevCollectRole(tt, ui.RoleCheckBox)
		if len(boxes) < 3 {
			t.Errorf("markdown-view tasks expected 3 checkboxes, got %d; all=%+v", len(boxes), tt.AccessAll())
		} else if !boxes[0].Checked || boxes[1].Checked || boxes[2].Checked {
			t.Errorf("markdown-view tasks checked states = %v,%v,%v", boxes[0].Checked, boxes[1].Checked, boxes[2].Checked)
		}
	})
	run("tasks-toggled", "tasks-toggled", func(_ *mygotsx.Instance, tt *ui.Tester) {
		boxes := deepNavDevCollectRole(tt, ui.RoleCheckBox)
		if len(boxes) < 1 {
			t.Errorf("markdown-view tasks-toggled missing checkbox; all=%+v", tt.AccessAll())
			return
		}
		deepClickInfo(t, tt, boxes[0], "markdown-view first task")
		after := deepNavDevCollectRole(tt, ui.RoleCheckBox)
		if len(after) < 1 || after[0].Checked {
			t.Errorf("markdown-view first task did not uncheck: %+v", after)
		}
	})
	run("table", "table", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Tokens", "DiffViewer", "MarkdownView", "Native parser and renderer"} {
			if !deepNavDevHasTextSubstr(tt, want) {
				t.Errorf("markdown-view table missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	run("alerts", "alerts", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"Useful context for the release.", "Theme tokens adapt automatically.", "Requires Go 1.27.3.", "Legacy flags are deprecated.", "Do not commit secrets."} {
			if !deepNavDevHasTextSubstr(tt, want) {
				t.Errorf("markdown-view alerts missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	run("quote-code", "quote-code", func(_ *mygotsx.Instance, tt *ui.Tester) {
		for _, want := range []string{"A quote with", "Second paragraph of the quote.", "func greet(name string) {"} {
			if !deepNavDevHasTextSubstr(tt, want) {
				t.Errorf("markdown-view quote-code missing %q; texts=%q", want, tt.Texts())
			}
		}
	})
	run("long-code-wrap", "long-code-wrap", nil)
	run("long-code-nowrap", "long-code-nowrap", nil)
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "tasks"))
		settleAccept(tt)
		boxes := deepNavDevCollectRole(tt, ui.RoleCheckBox)
		if len(boxes) > 0 {
			center := boxes[0].Bounds.Center()
			runAcceptMotion(tt, "task", func() {
				tt.MoveTo(center)
				tt.Frame()
				tt.ClickAt(center)
				tt.Frame()
			}, func(state string) { add(tt, state) })
		} else {
			t.Errorf("markdown-view task motion missing checkbox; all=%+v", tt.AccessAll())
		}
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepDiffViewer(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "diff-viewer"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	layoutSel := func(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
		t.Helper()
		info, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleRadio, ui.RoleTab, ui.RoleButton}, name)
		if !ok {
			t.Errorf("missing diff layout control %q; all=%+v", name, tt.AccessAll())
		}
		return info
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Config diff"); !ok {
			t.Errorf("diff-viewer default missing Config diff group; all=%+v", tt.AccessAll())
		}
		for _, want := range []string{"server.go", "Split", "Unified"} {
			if !deepOvrHasName(tt, want) {
				t.Errorf("diff-viewer default missing %q; texts=%q", want, tt.Texts())
			}
		}
		split := layoutSel(t, tt, "Split")
		if !split.Selected && !split.Checked {
			t.Errorf("diff-viewer default Split should be active: %+v", split)
		}
		if _, ok := deepTryA11y(tt, []ui.AccessRole{ui.RoleButton}, "Copy updated text"); !ok {
			t.Errorf("diff-viewer default missing Copy updated text; all=%+v", tt.AccessAll())
		}
		// Reference diff lines are painted natively by the editor and exposed
		// through virtual access nodes rather than Text() children, so assert
		// the line content and badges through the access tree.
		hasLine := func(name string) bool {
			for _, a := range tt.AccessAll() {
				if a.Name == name && a.Bounds.W > 0 && a.Bounds.H > 0 {
					return true
				}
			}
			return false
		}
		if !deepHasText(tt, "+12") || !deepHasText(tt, "-4") || !hasLine("package config") {
			t.Errorf("diff-viewer default missing diff content; texts=%q", tt.Texts())
		}
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "unified", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := layoutSel(t, tt, "Unified")
		deepClickInfo(t, tt, info, "diff-viewer Unified")
		deepWait(t, tt, ins, func() bool {
			unified := layoutSel(t, tt, "Unified")
			return unified.Selected || unified.Checked
		}, "diff-viewer unified layout")
	})
	run("", "hover-copy", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Copy updated text")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed-copy", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Copy updated text")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "copied", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Copy updated text")
		deepClickInfo(t, tt, info, "diff-viewer copy")
		tt.Frame()
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("diff-viewer Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	run("", "scrolled", func(ins *mygotsx.Instance, tt *ui.Tester) {
		tt.Scroll(ui.Point{X: 210, Y: 250}, 0, 180)
		tt.Frame()
		// Scroll metrics are delivered asynchronously to JS; wait until the
		// virtual line access nodes reflect the scrolled viewport (reference
		// starts at old line 4 / new line 6 at the top edge).
		deepWait(t, tt, ins, func() bool {
			for _, a := range tt.AccessAll() {
				if a.Description == "Line 4" && a.Name == "\tHost string" && a.Bounds.W > 0 && a.Bounds.Y < 80 {
					return true
				}
			}
			return false
		}, "diff-viewer scrolled access")
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "fold-doc"))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Fold diff"); !ok {
			t.Errorf("diff-viewer fold missing Fold diff group; all=%+v", tt.AccessAll())
		}
		var fold *ui.AccessInfo
		// The reference separator's expand actions are labeled groups (Box with
		// a label), not buttons; target the count action by its expand label.
		for _, a := range deepNavDevCollectRole(tt, ui.RoleGroup) {
			if strings.HasPrefix(a.Name, "Expand ") && strings.Contains(a.Name, "unmodified") {
				copyInfo := a
				fold = &copyInfo
				break
			}
		}
		if fold == nil {
			t.Errorf("diff-viewer fold-doc missing fold control; texts=%q all=%+v", tt.Texts(), tt.AccessAll())
			add(tt, "fold-collapsed")
			h.close(ins, tt)
			return out
		}
		if deepOvrHasName(tt, "line4") {
			t.Errorf("diff-viewer fold-collapsed unexpectedly shows line4; texts=%q all=%+v", tt.Texts(), tt.AccessAll())
		}
		add(tt, "fold-collapsed")
		deepClickInfo(t, tt, *fold, "diff-viewer fold expand")
		// Reference expanded lines are exposed through the virtual access
		// line nodes (editor canvas text is not part of Texts()).
		deepWait(t, tt, ins, func() bool { return deepOvrHasName(tt, "line4") }, "diff-viewer fold expanded")
		settleAccept(tt)
		add(tt, "fold-expanded")
		h.close(ins, tt)
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		info := layoutSel(t, tt, "Unified")
		runAcceptMotion(tt, "layout", func() {
			tt.ClickAt(info.Bounds.Center())
			tt.Frame()
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

func (h *acceptHarness) deepLogViewer(theme string, dark bool) []deepCapture {
	t := h.t
	const comp = "log-viewer"
	var out []deepCapture
	add := func(tt *ui.Tester, state string) {
		out = append(out, deepCapture{Theme: theme, State: state, Snap: h.capture(tt, comp, theme, state)})
	}
	run := func(pick, state string, prep func(*mygotsx.Instance, *ui.Tester)) {
		ins, tt := h.mount(deepPickProps(comp, dark, pick))
		settleAccept(tt)
		if prep != nil {
			prep(ins, tt)
			settleAccept(tt)
		}
		add(tt, state)
		h.close(ins, tt)
	}
	filterField := func(t *testing.T, tt *ui.Tester) ui.AccessInfo {
		t.Helper()
		info, ok := tt.AccessByRole(ui.RoleTextField, "Filter logs")
		if !ok {
			t.Errorf("log-viewer missing Filter logs field; all=%+v", tt.AccessAll())
		}
		return info
	}
	typeIntoFilter := func(t *testing.T, tt *ui.Tester, text string) {
		t.Helper()
		info := filterField(t, tt)
		deepClickInfo(t, tt, info, "log-viewer Filter logs")
		tt.Type(text)
		tt.Frame()
	}
	radio := func(t *testing.T, tt *ui.Tester, name string) ui.AccessInfo {
		t.Helper()
		info, ok := tt.AccessByRole(ui.RoleRadio, name)
		if !ok {
			t.Errorf("log-viewer missing radio %q; all=%+v", name, tt.AccessAll())
		}
		return info
	}
	{
		ins, tt := h.mount(deepPickProps(comp, dark, ""))
		settleAccept(tt)
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Runtime logs"); !ok {
			t.Errorf("log-viewer default missing Runtime logs group; all=%+v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleRadioGroup, "Log levels"); !ok {
			t.Errorf("log-viewer default missing Log levels radiogroup; all=%+v", tt.AccessAll())
		}
		if all := radio(t, tt, "All"); !all.Selected && !all.Checked {
			t.Errorf("log-viewer default All filter should be active: %+v", all)
		}
		follow := deepDispButtonByName(t, tt, "Follow")
		if !follow.Checked {
			t.Errorf("log-viewer default Follow should be on: %+v", follow)
		}
		for _, want := range []string{
			"loading Oklab theme tokens (Neutral)",
			"edge-gateway listening on 0.0.0.0:8443",
			"slow upstream response from iad-02 (412ms)",
			"tls handshake timeout for 203.0.113.42",
			"reconnected pool iad-02 (latency 18ms)",
		} {
			if !deepHasText(tt, want) {
				t.Errorf("log-viewer default missing %q; texts=%q", want, tt.Texts())
			}
		}
		filterField(t, tt)
		add(tt, "default")
		h.close(ins, tt)
	}
	run("", "hover-filter-error", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := radio(t, tt, "Error")
		tt.MoveTo(info.Bounds.Center())
	})
	run("", "pressed-filter-error", func(_ *mygotsx.Instance, tt *ui.Tester) {
		info := radio(t, tt, "Error")
		tt.MoveTo(info.Bounds.Center())
		tt.Frame()
		tt.Press(info.Bounds.Center(), 0)
	})
	run("", "focus-visible", func(_ *mygotsx.Instance, tt *ui.Tester) {
		tt.Key(0, ui.KeyTab)
		tt.Frame()
		if !deepNavDevHasFocused(tt) {
			t.Errorf("log-viewer Tab did not focus; all=%+v", tt.AccessAll())
		}
	})
	run("", "level-error", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := radio(t, tt, "Error")
		deepClickInfo(t, tt, info, "log-viewer Error filter")
		deepWait(t, tt, ins, func() bool {
			return deepHasText(tt, "tls handshake timeout for 203.0.113.42") && !deepHasText(tt, "edge-gateway listening on 0.0.0.0:8443")
		}, "log-viewer level error")
		if errInfo := radio(t, tt, "Error"); !errInfo.Selected && !errInfo.Checked {
			t.Errorf("log-viewer Error filter should be active: %+v", errInfo)
		}
	})
	run("", "query-timeout", func(ins *mygotsx.Instance, tt *ui.Tester) {
		typeIntoFilter(t, tt, "timeout")
		deepWait(t, tt, ins, func() bool {
			return deepNavDevHasTextSubstr(tt, "tls handshake") && !deepHasText(tt, "loading Oklab theme tokens (Neutral)")
		}, "log-viewer query timeout")
		if !deepNavDevHasTextSubstr(tt, "tls handshake") {
			t.Errorf("log-viewer query timeout missing error line; texts=%q", tt.Texts())
		}
	})
	run("", "query-empty", func(ins *mygotsx.Instance, tt *ui.Tester) {
		typeIntoFilter(t, tt, "zzz")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No matching log entries") }, "log-viewer query empty")
	})
	run("", "follow-off", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Follow")
		deepClickInfo(t, tt, info, "log-viewer Follow")
		deepWait(t, tt, ins, func() bool { return !deepDispButtonByName(t, tt, "Follow").Checked }, "log-viewer follow off")
	})
	run("", "cleared", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Clear logs")
		deepClickInfo(t, tt, info, "log-viewer Clear logs")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "No matching log entries") }, "log-viewer cleared")
	})
	run("", "appended", func(ins *mygotsx.Instance, tt *ui.Tester) {
		info := deepDispButtonByName(t, tt, "Append info line")
		deepClickInfo(t, tt, info, "log-viewer Append info line")
		deepWait(t, tt, ins, func() bool { return deepHasText(tt, "processed batch #6 in 12ms") }, "log-viewer appended")
		if !deepHasText(tt, "14:20:09.100") {
			t.Errorf("log-viewer appended timestamp missing; texts=%q", tt.Texts())
		}
	})
	run("many", "many", func(_ *mygotsx.Instance, tt *ui.Tester) {
		if !deepHasText(tt, "processed batch #12 in 12ms") {
			t.Errorf("log-viewer many did not follow end; texts=%q", tt.Texts())
		}
	})
	{
		ins, tt := h.mount(deepPickProps(comp, dark, "many"))
		settleAccept(tt)
		info := deepDispButtonByName(t, tt, "Append info line")
		runAcceptMotion(tt, "append", func() {
			tt.MoveTo(info.Bounds.Center())
			tt.Frame()
			tt.ClickAt(info.Bounds.Center())
			tt.Frame()
		}, func(state string) { add(tt, state) })
		h.close(ins, tt)
	}
	return out
}

var deepSupportedComponents = []string{
	"switch", "slider", "button", "checkbox", "radiogroup", "toggle",
	"text-input", "search-input", "password-input", "text-area", "number-input", "decimal-input",
	"copy-button", "checkbox-group", "radio-cards", "segmented-control", "toggle-group",
	"chip-group", "tabs", "link", "button-group", "action-button", "confirm-morph",
	"scrub-input", "rating", "form-and-field", "bound-form", "file-dropzone",
	"file-upload", "inline-edit", "otp-input", "shortcut-recorder",
	"select", "multi-select", "listbox", "combobox", "autocomplete", "tag-input",
	"calendar", "range-calendar", "date-picker", "date-range-picker", "time-picker", "color-picker", "color-well",
	"tree-table", "data-table", "virtual-list", "tree-view", "reorderable-list", "filter-toolbar", "filterable-collection",
	"dialog", "alert-dialog", "sheet", "drawer", "popover", "popconfirm", "hover-card", "tooltip",
	"menu", "menubar", "dropdown-menu", "context-menu", "split-button", "command-palette",
	"card-and-surface", "badge", "badge-anchor", "tag", "avatar", "kbd", "status-dot", "alert", "callout",
	"banner", "toast-stack", "separator", "progress-and-meter", "progress-circle-and-spinner",
	"skeleton-and-loading", "empty-state-and-result", "code-block-and-snippet", "timeline",
	"breadcrumb", "pagination", "navigation-menu", "accordion", "collapsible", "steps",
	"document-tabs", "json-viewer", "markdown-view", "diff-viewer", "log-viewer",
	"chat-thread", "comment-thread", "notification-center", "carousel", "image-compare",
	"expandable-card", "animated-counter", "text-shimmer", "text-reveal", "text-morph",
	"slot-text", "line-chart", "bar-chart", "donut-chart", "sparkline", "gauge",
	"activity-heatmap",
	"title-bar", "scaffold", "sidebar", "split-pane", "scroll-area",
	"toolbar-and-status-bar", "flyout", "theme-and-utilities", "blocks-and-chrome",
	"headless-toolbar", "headless-accordion", "headless-collapsible",
	"headless-navigation-menu", "headless-dialog", "headless-alert-dialog",
	"headless-drawer",
}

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
			case "text-input":
				themeCaptures = h.deepTextInput(theme, dark)
			case "search-input":
				themeCaptures = h.deepSearchInput(theme, dark)
			case "password-input":
				themeCaptures = h.deepPasswordInput(theme, dark)
			case "text-area":
				themeCaptures = h.deepTextArea(theme, dark)
			case "number-input":
				themeCaptures = h.deepNumberInput(theme, dark)
			case "decimal-input":
				themeCaptures = h.deepDecimalInput(theme, dark)
			case "copy-button":
				themeCaptures = h.deepCopyButton(theme, dark)
			case "checkbox-group":
				themeCaptures = h.deepCheckboxGroup(theme, dark)
			case "radio-cards":
				themeCaptures = h.deepRadioCards(theme, dark)
			case "segmented-control":
				themeCaptures = h.deepSegmentedControl(theme, dark)
			case "toggle-group":
				themeCaptures = h.deepToggleGroup(theme, dark)
			case "chip-group":
				themeCaptures = h.deepChipGroup(theme, dark)
			case "tabs":
				themeCaptures = h.deepTabs(theme, dark)
			case "link":
				themeCaptures = h.deepLink(theme, dark)
			case "button-group":
				themeCaptures = h.deepButtonGroup(theme, dark)
			case "action-button":
				themeCaptures = h.deepActionButton(theme, dark)
			case "confirm-morph":
				themeCaptures = h.deepConfirmMorph(theme, dark)
			case "scrub-input":
				themeCaptures = h.deepScrubInput(theme, dark)
			case "rating":
				themeCaptures = h.deepRating(theme, dark)
			case "form-and-field":
				themeCaptures = h.deepFormAndField(theme, dark)
			case "bound-form":
				themeCaptures = h.deepBoundForm(theme, dark)
			case "file-dropzone":
				themeCaptures = h.deepFileDropzone(theme, dark)
			case "file-upload":
				themeCaptures = h.deepFileUpload(theme, dark)
			case "inline-edit":
				themeCaptures = h.deepInlineEdit(theme, dark)
			case "otp-input":
				themeCaptures = h.deepOTPInput(theme, dark)
			case "shortcut-recorder":
				themeCaptures = h.deepShortcutRecorder(theme, dark)
			case "select":
				themeCaptures = h.deepSelect(theme, dark)
			case "multi-select":
				themeCaptures = h.deepMultiSelect(theme, dark)
			case "listbox":
				themeCaptures = h.deepListbox(theme, dark)
			case "combobox":
				themeCaptures = h.deepCombobox(theme, dark)
			case "autocomplete":
				themeCaptures = h.deepAutocomplete(theme, dark)
			case "tag-input":
				themeCaptures = h.deepTagInput(theme, dark)
			case "calendar":
				themeCaptures = h.deepCalendar(theme, dark)
			case "range-calendar":
				themeCaptures = h.deepRangeCalendar(theme, dark)
			case "date-picker":
				themeCaptures = h.deepDatePicker(theme, dark)
			case "date-range-picker":
				themeCaptures = h.deepDateRangePicker(theme, dark)
			case "time-picker":
				themeCaptures = h.deepTimePicker(theme, dark)
			case "color-picker":
				themeCaptures = h.deepColorPicker(theme, dark)
			case "color-well":
				themeCaptures = h.deepColorWell(theme, dark)
			case "tree-table":
				themeCaptures = h.deepTreeTable(theme, dark)
			case "data-table":
				themeCaptures = h.deepDataTable(theme, dark)
			case "virtual-list":
				themeCaptures = h.deepVirtualList(theme, dark)
			case "tree-view":
				themeCaptures = h.deepTreeView(theme, dark)
			case "reorderable-list":
				themeCaptures = h.deepReorderableList(theme, dark)
			case "filter-toolbar":
				themeCaptures = h.deepFilterToolbar(theme, dark)
			case "filterable-collection":
				themeCaptures = h.deepFilterableCollection(theme, dark)
			case "dialog":
				themeCaptures = h.deepDialog(theme, dark)
			case "alert-dialog":
				themeCaptures = h.deepAlertDialog(theme, dark)
			case "sheet":
				themeCaptures = h.deepSheet(theme, dark)
			case "drawer":
				themeCaptures = h.deepDrawer(theme, dark)
			case "popover":
				themeCaptures = h.deepPopover(theme, dark)
			case "popconfirm":
				themeCaptures = h.deepPopconfirm(theme, dark)
			case "hover-card":
				themeCaptures = h.deepHoverCard(theme, dark)
			case "tooltip":
				themeCaptures = h.deepTooltip(theme, dark)
			case "menu":
				themeCaptures = h.deepMenu(theme, dark)
			case "menubar":
				themeCaptures = h.deepMenubar(theme, dark)
			case "dropdown-menu":
				themeCaptures = h.deepDropdownMenu(theme, dark)
			case "context-menu":
				themeCaptures = h.deepContextMenu(theme, dark)
			case "split-button":
				themeCaptures = h.deepSplitButton(theme, dark)
			case "command-palette":
				themeCaptures = h.deepCommandPalette(theme, dark)
			case "card-and-surface":
				themeCaptures = h.deepCardAndSurface(theme, dark)
			case "badge":
				themeCaptures = h.deepBadge(theme, dark)
			case "badge-anchor":
				themeCaptures = h.deepBadgeAnchor(theme, dark)
			case "tag":
				themeCaptures = h.deepTag(theme, dark)
			case "avatar":
				themeCaptures = h.deepAvatar(theme, dark)
			case "kbd":
				themeCaptures = h.deepKbd(theme, dark)
			case "status-dot":
				themeCaptures = h.deepStatusDot(theme, dark)
			case "alert":
				themeCaptures = h.deepAlert(theme, dark)
			case "callout":
				themeCaptures = h.deepCallout(theme, dark)
			case "banner":
				themeCaptures = h.deepBanner(theme, dark)
			case "toast-stack":
				themeCaptures = h.deepToastStack(theme, dark)
			case "separator":
				themeCaptures = h.deepSeparator(theme, dark)
			case "progress-and-meter":
				themeCaptures = h.deepProgressAndMeter(theme, dark)
			case "progress-circle-and-spinner":
				themeCaptures = h.deepProgressCircleAndSpinner(theme, dark)
			case "skeleton-and-loading":
				themeCaptures = h.deepSkeletonAndLoading(theme, dark)
			case "empty-state-and-result":
				themeCaptures = h.deepEmptyStateAndResult(theme, dark)
			case "code-block-and-snippet":
				themeCaptures = h.deepCodeBlockAndSnippet(theme, dark)
			case "timeline":
				themeCaptures = h.deepTimeline(theme, dark)
			case "breadcrumb":
				themeCaptures = h.deepBreadcrumb(theme, dark)
			case "pagination":
				themeCaptures = h.deepPagination(theme, dark)
			case "navigation-menu":
				themeCaptures = h.deepNavigationMenu(theme, dark)
			case "accordion":
				themeCaptures = h.deepAccordion(theme, dark)
			case "collapsible":
				themeCaptures = h.deepCollapsible(theme, dark)
			case "steps":
				themeCaptures = h.deepSteps(theme, dark)
			case "document-tabs":
				themeCaptures = h.deepDocumentTabs(theme, dark)
			case "json-viewer":
				themeCaptures = h.deepJsonViewer(theme, dark)
			case "markdown-view":
				themeCaptures = h.deepMarkdownView(theme, dark)
			case "diff-viewer":
				themeCaptures = h.deepDiffViewer(theme, dark)
			case "log-viewer":
				themeCaptures = h.deepLogViewer(theme, dark)
			case "chat-thread":
				themeCaptures = h.deepChatThread(theme, dark)
			case "comment-thread":
				themeCaptures = h.deepCommentThread(theme, dark)
			case "notification-center":
				themeCaptures = h.deepNotificationCenter(theme, dark)
			case "carousel":
				themeCaptures = h.deepCarousel(theme, dark)
			case "image-compare":
				themeCaptures = h.deepImageCompare(theme, dark)
			case "expandable-card":
				themeCaptures = h.deepExpandableCard(theme, dark)
			case "animated-counter":
				themeCaptures = h.deepAnimatedCounter(theme, dark)
			case "text-shimmer":
				themeCaptures = h.deepTextShimmer(theme, dark)
			case "text-reveal":
				themeCaptures = h.deepTextReveal(theme, dark)
			case "text-morph":
				themeCaptures = h.deepTextMorph(theme, dark)
			case "slot-text":
				themeCaptures = h.deepSlotText(theme, dark)
			case "line-chart":
				themeCaptures = h.deepLineChart(theme, dark)
			case "bar-chart":
				themeCaptures = h.deepBarChart(theme, dark)
			case "donut-chart":
				themeCaptures = h.deepDonutChart(theme, dark)
			case "sparkline":
				themeCaptures = h.deepSparkline(theme, dark)
			case "gauge":
				themeCaptures = h.deepGauge(theme, dark)
			case "activity-heatmap":
				themeCaptures = h.deepActivityHeatmap(theme, dark)
			case "title-bar":
				themeCaptures = h.deepTitleBar(theme, dark)
			case "scaffold":
				themeCaptures = h.deepScaffold(theme, dark)
			case "sidebar":
				themeCaptures = h.deepSidebar(theme, dark)
			case "split-pane":
				themeCaptures = h.deepSplitPane(theme, dark)
			case "scroll-area":
				themeCaptures = h.deepScrollArea(theme, dark)
			case "toolbar-and-status-bar":
				themeCaptures = h.deepToolbarStatusBar(theme, dark)
			case "flyout":
				themeCaptures = h.deepFlyout(theme, dark)
			case "theme-and-utilities":
				themeCaptures = h.deepThemeUtilities(theme, dark)
			case "blocks-and-chrome":
				themeCaptures = h.deepBlocksAndChrome(theme, dark)
			case "headless-toolbar":
				themeCaptures = h.deepHeadlessToolbar(theme, dark)
			case "headless-accordion":
				themeCaptures = h.deepHeadlessAccordion(theme, dark)
			case "headless-collapsible":
				themeCaptures = h.deepHeadlessCollapsible(theme, dark)
			case "headless-navigation-menu":
				themeCaptures = h.deepHeadlessNavigationMenu(theme, dark)
			case "headless-dialog":
				themeCaptures = h.deepHeadlessDialog(theme, dark)
			case "headless-alert-dialog":
				themeCaptures = h.deepHeadlessAlertDialog(theme, dark)
			case "headless-drawer":
				themeCaptures = h.deepHeadlessDrawer(theme, dark)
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
			"text-input": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "invalid"}, {"default", "filled"},
			},
			// Search/Password shells keep the rest border when only the editor
			// carries Invalid (reference invalid == default pixels); invalid is
			// asserted through ARIA (deep state checks and baseline compare).
			"search-input": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "filled"}, {"filled", "cleared"},
			},
			"password-input": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "filled"},
			},
			"text-area": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "invalid"}, {"default", "filled"},
			},
			"number-input": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "invalid"}, {"default", "keyboard-type"},
			},
			"decimal-input": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "invalid"}, {"default", "empty"}, {"default", "keyboard-type"},
				{"default", "keyboard-step"},
			},
			"copy-button": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "success"}, {"default", "error"},
				{"success", "error"},
			},
			"checkbox-group": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "all-selected"}, {"default", "none-selected"},
				{"default", "keyboard-space"},
			},
			"radio-cards": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected-cluster"},
				{"default", "keyboard-right"},
			},
			"segmented-control": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected-logs"},
				{"default", "keyboard-select"},
			},
			"toggle-group": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "all-selected"},
				{"default", "keyboard-toggle"},
			},
			"chip-group": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "all-selected"},
				{"default", "keyboard-toggle"},
			},
			"tabs": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected-billing"},
				{"default", "keyboard-select"},
			},
			"link": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "tone-sky"},
			},
			"button-group": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "solid"},
				{"default", "keyboard-enter"},
			},
			"action-button": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "loading"}, {"loading", "success"},
				{"loading", "error"},
			},
			// ConfirmMorph reference pill has overflow:clip and its idle trigger
			// fills the pill's padding box; MyGo's native focus ring is outset by
			// FocusRingWidth(2)+FocusRingOffset(1)=3 DIP, so the pill clips the
			// whole ring in both themes. Reference focus-visible is therefore
			// byte-identical to default (hash 804682CF... in light); keep the
			// focus-visible baseline frame and ARIA Focused assertion, but do not
			// require a visual default!=focus-visible distinctness gate.
			"confirm-morph": {
				{"default", "hover"}, {"default", "pressed"},
				{"default", "disabled"}, {"default", "confirming"}, {"confirming", "done"},
				{"confirming", "error"},
			},
			"scrub-input": {
				{"default", "hover"}, {"default", "scrubbing"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "keyboard-step"},
			},
			"rating": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected-2"}, {"default", "keyboard-end"},
				{"selected-2", "keyboard-end"},
			},
			"form-and-field": {
				{"default", "focus-visible"}, {"default", "invalid"}, {"default", "error"},
				{"default", "filled"}, {"default", "disabled"}, {"invalid", "error"},
			},
			"bound-form": {
				{"default", "focus-visible"}, {"default", "disabled"}, {"default", "invalid"},
				{"default", "submit-invalid"}, {"default", "submit-success"},
				{"submit-invalid", "submit-success"},
			},
			"file-dropzone": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "dragover"}, {"default", "dropped"}, {"dragover", "dropped"},
			},
			"file-upload": {
				{"default", "empty"}, {"default", "uploading"}, {"default", "success"},
				{"default", "error"}, {"uploading", "success"}, {"success", "error"},
				{"default", "hover-remove"}, {"default", "focus-visible"},
			},
			"inline-edit": {
				{"default", "empty"}, {"default", "hover"}, {"default", "focus-visible"},
				{"default", "editing"}, {"default", "error"}, {"default", "disabled"},
				{"editing", "error"},
			},
			"otp-input": {
				{"default", "empty"}, {"default", "filled"}, {"default", "invalid"},
				{"default", "disabled"}, {"default", "focus-visible"},
				{"default", "keyboard-type"}, {"empty", "filled"},
			},
			"shortcut-recorder": {
				{"default", "empty"}, {"default", "hover"}, {"default", "focus-visible"},
				{"default", "recording"}, {"default", "disabled"}, {"empty", "recording"},
			},
			"select": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "empty"},
				{"default", "error"}, {"default", "open"}, {"open", "typeahead"},
				{"typeahead", "keyboard-enter"},
			},
			"multi-select": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "empty"}, {"default", "many"},
				{"default", "error"}, {"default", "open"}, {"open", "keyboard-toggle"},
				{"default", "removed"}, {"default", "cleared"}, {"keyboard-toggle", "many"},
			},
			"listbox": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "selected"}, {"default", "empty"}, {"default", "keyboard-enter"},
				{"default", "keyboard-typeahead"}, {"selected", "keyboard-enter"},
				{"keyboard-enter", "keyboard-typeahead"},
			},
			"combobox": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "empty"}, {"default", "selected"}, {"default", "error"},
				{"default", "open"}, {"default", "filtered"}, {"default", "keyboard-enter"},
				{"filtered", "keyboard-enter"}, {"open", "keyboard-enter"},
			},
			"autocomplete": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "empty"}, {"default", "selected"}, {"default", "error"},
				{"default", "open"}, {"default", "filtered"}, {"default", "keyboard-enter"},
				{"filtered", "keyboard-enter"}, {"open", "keyboard-enter"},
			},
			"tag-input": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "disabled"},
				{"default", "empty"}, {"default", "many"}, {"default", "error"},
				{"default", "suggestions"}, {"default", "keyboard-add"},
				{"default", "keyboard-backspace"}, {"default", "removed"},
				{"keyboard-backspace", "removed"}, {"suggestions", "keyboard-add"},
			},
			"calendar": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "month-next"},
				{"default", "keyboard-next"}, {"keyboard-next", "month-next"},
			},
			"range-calendar": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "range-preview"},
				{"range-preview", "range-select"}, {"default", "keyboard-select"},
			},
			"date-picker": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "empty"}, {"default", "error"},
				{"default", "selected"}, {"default", "open"}, {"open", "select-day"},
				{"open", "keyboard-open"}, {"default", "cleared"},
			},
			"date-range-picker": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "empty"}, {"default", "error"},
				{"default", "selected"}, {"default", "open"}, {"open", "preview"},
				{"preview", "range-select"}, {"default", "cleared"}, {"open", "keyboard-open"},
			},
			"time-picker": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "keyboard-step"},
				{"keyboard-step", "keyboard-period"}, {"keyboard-period", "keyboard-type"},
				{"default", "error"},
			},
			"color-picker": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "hex-focus"},
				{"default", "keyboard-step"},
			},
			"color-well": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "open"},
				{"open", "open-swatch"}, {"default", "closed"},
			},
			"tree-table": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "empty"},
				{"default", "sorted"}, {"default", "keyboard-select"},
			},
			"data-table": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "sorted"},
				{"default", "filtered"}, {"default", "empty"}, {"default", "keyboard-nav"},
			},
			"virtual-list": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "scrolled"},
				{"default", "keyboard-down"},
			},
			"tree-view": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "collapsed"},
				{"default", "keyboard-collapse"},
			},
			"reorderable-list": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "keyboard-reorder"},
				{"default", "dragging"},
			},
			"filter-toolbar": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "open"}, {"default", "field-open"},
				{"default", "added"}, {"default", "removed"}, {"default", "filtered"},
				{"default", "cleared"}, {"default", "empty"},
			},
			"filterable-collection": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "disabled"}, {"default", "selected"}, {"default", "filtered"},
				{"default", "empty"},
			},
			"dialog": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-close"}, {"open", "open-pressed-cancel"},
				{"open", "open-field-focus"},
			},
			"alert-dialog": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-focus-confirm"}, {"open", "open-hover-archive"},
				{"open", "open-pressed-cancel"},
			},
			"sheet": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-close"}, {"open", "open-pressed-export"},
				{"open", "open-checkbox-toggled"},
			},
			"drawer": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open-right"}, {"open-right", "open-right-hover-done"},
				{"open-right", "open-right-pressed-done"}, {"open-right", "open-left"},
			},
			"popover": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-switch"}, {"open", "open-toggle-switch"},
				{"open", "open-hover-apply"},
			},
			"popconfirm": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-confirm"}, {"open", "open-focus-confirm"},
				{"open", "open-loading"},
			},
			"hover-card": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "hover-open"}, {"default", "open"}, {"hover", "hover-open"},
			},
			"tooltip": {
				{"default", "hover"}, {"default", "focus-visible"}, {"default", "open"},
				{"hover", "open"}, {"follow-default", "follow-open"},
			},
			"menu": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-item"}, {"open", "open-keyboard-down"},
				{"default", "selected"},
			},
			"menubar": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open-edit"}, {"open-edit", "open-edit-hover"}, {"default", "open-format"},
				{"default", "after-clear"},
			},
			"dropdown-menu": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-item"}, {"open", "open-keyboard-down"},
				{"open", "open-submenu"}, {"open", "checked-off"}, {"open", "radio-compact"},
			},
			"context-menu": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-item"}, {"open", "open-keyboard-down"},
				{"default", "selected-duplicate"},
			},
			"split-button": {
				{"default", "hover-primary"}, {"default", "pressed-primary"},
				{"default", "focus-visible"}, {"default", "hover-secondary"},
				{"default", "open-primary"}, {"open-primary", "open-hover-item"},
				{"default", "open-secondary"}, {"open-primary", "open-secondary"},
			},
			"command-palette": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-keyboard-down"}, {"open", "filtered"},
				{"open", "empty"},
			},
			"card-and-surface": {
				{"default", "card-only"}, {"default", "surfaces-only"}, {"surface", "surface-muted"},
				{"surface-muted", "surface-raised"}, {"card-only", "no-description"}, {"card-only", "no-footer"},
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
			},
			"badge": {
				{"default", "preview-row"}, {"default", "categorical"}, {"neutral", "info-pill"},
				{"info-pill", "success-dot-pill"}, {"success-dot-pill", "warning-dot"}, {"warning-dot", "danger-outline"},
				{"small", "large"},
			},
			"badge-anchor": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "count-max"}, {"default", "count-zero-hidden"}, {"default", "dot"},
				{"placement-top-left", "placement-bottom-right"}, {"default", "updated"},
			},
			"tag": {
				{"default", "static"}, {"default", "violet-pill"}, {"default", "removable"},
				{"default", "removed"}, {"default", "hover-close"}, {"default", "pressed-close"},
				{"default", "focus-visible-close"}, {"default", "keyboard-space"}, {"pressed-close", "default"},
			},
			"avatar": {
				{"default", "sizes"}, {"sm", "md-online"}, {"md-online", "lg-offline"}, {"lg-offline", "xl"},
				{"group-default", "group-sm"}, {"group-default", "group-lg"}, {"group-default", "group-max2"},
			},
			"kbd": {
				{"default", "cmd-k"}, {"default", "subtle"}, {"cmd-k", "cmd-shift-p"},
				{"esc", "subtle-esc"}, {"cmd-k", "long-text"}, {"cmd-k", "single-key"},
			},
			"status-dot": {
				{"default", "live-pulse"}, {"live-pulse", "syncing-breathe"}, {"default", "offline"},
				{"default", "unlabeled"}, {"info", "success"}, {"success", "warning"}, {"warning", "danger"},
				{"large", "small"},
			},
			"alert": {
				{"default", "info"}, {"info", "success"}, {"success", "warning"}, {"warning", "error"},
				{"warning", "title-only"}, {"warning", "hover-dismiss"}, {"warning", "pressed-dismiss"},
				{"warning", "focus-visible-dismiss"}, {"warning", "dismissed"},
			},
			"callout": {
				{"default", "info"}, {"info", "success"}, {"success", "warning"}, {"warning", "error"},
				{"info", "title-only"}, {"dismissible", "hover-dismiss"}, {"dismissible", "pressed-dismiss"},
				{"dismissible", "focus-visible-dismiss"}, {"dismissible", "dismissed"},
			},
			"banner": {
				{"default", "inverted"}, {"inverted", "warning"}, {"info", "success"}, {"success", "error"},
				{"inverted", "with-description"}, {"inverted", "action-hover"}, {"inverted", "action-pressed"},
				{"warning", "dismiss-hover"}, {"warning", "dismiss-pressed"}, {"warning", "dismissed"},
			},
			"toast-stack": {
				{"empty", "default"}, {"default", "hover"}, {"default", "pressed-close"},
				{"default", "single"}, {"default", "many"}, {"single", "success"}, {"single", "error"},
				{"action", "action-hover"}, {"action", "action-pressed"},
			},
			"separator": {
				{"default", "single"}, {"default", "row-tight"}, {"default", "row-roomy"},
				{"short", "width-240"}, {"default", "thick"}, {"default", "vertical"},
			},
			// Reference UsageMeter compares WarnAt/DangerAt (75/90) against the
			// 0..1 value fraction, so at 82/100 neither threshold nor tooltip text
			// triggers and reference meter-warn-hover is byte-identical to
			// meter-warn/default. Keep the hover frame and ARIA comparison but do
			// not require a visual distinctness gate that the reference cannot meet.
			"progress-and-meter": {
				{"default", "progress-zero"}, {"progress-zero", "progress-half"}, {"progress-half", "progress-complete"},
				{"default", "indeterminate"}, {"meter-zero", "meter-normal"}, {"meter-normal", "meter-warn"},
				{"meter-warn", "meter-danger"}, {"meter-danger", "meter-over"}, {"default", "slider-hover"},
				{"default", "slider-pressed"}, {"default", "slider-focus"},
			},
			"progress-circle-and-spinner": {
				{"default", "circles-only"}, {"default", "spinners-only"}, {"circle-zero", "circle-half"},
				{"circle-half", "circle-complete"}, {"circle-tone-neutral", "circle-tone-sky"},
				{"spinner-small", "spinner-medium"}, {"spinner-medium", "spinner-large"},
			},
			"skeleton-and-loading": {
				{"default", "loading"}, {"default", "loading-no-label"}, {"default", "skeleton-circle"},
				{"default", "skeleton-lines"}, {"default", "switch-hover"}, {"default", "switch-focus-visible"},
			},
			"empty-state-and-result": {
				{"default", "empty-only"}, {"default", "result-success"}, {"result-success", "result-info"},
				{"result-info", "result-warning"}, {"result-warning", "result-error"}, {"result-success", "result-no-actions"},
				{"result-success", "result-no-desc"}, {"empty-only", "hover-clear"}, {"empty-only", "pressed-clear"},
				{"result-success", "hover-open"}, {"result-success", "pressed-open"},
			},
			"code-block-and-snippet": {
				{"default", "snippet-only"}, {"default", "code-only"}, {"snippet-only", "snippet-hover"},
				{"snippet-only", "snippet-pressed"}, {"snippet-only", "snippet-copied"},
				{"code-only", "code-hover"}, {"code-only", "code-pressed"}, {"code-only", "code-copied"},
				{"code-only", "code-lines-off"}, {"collapsed", "expanded"},
			},
			"timeline": {
				{"default", "complete"}, {"default", "single"}, {"default", "content"}, {"default", "tone-danger"},
				{"expandable-collapsed", "expandable-expanded"}, {"expandable-collapsed", "expandable-hover"},
				{"expandable-collapsed", "expandable-pressed"}, {"expandable-keyboard-enter", "expandable-expanded"},
			},
			"breadcrumb": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "truncated"}, {"default", "root-only"}, {"truncated", "restored"},
				{"root-only", "static"},
			},
			"pagination": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "selected-page3"}, {"selected-page3", "next-page"}, {"default", "last-page"},
				{"default", "keyboard-page2"}, {"default", "compact"}, {"compact", "compact-next"},
			},
			"navigation-menu": {
				{"default", "hover-open"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-item"}, {"open", "open-keyboard-down"},
				{"open", "selected-sent"}, {"default", "contact"},
			},
			"accordion": {
				{"default", "all-closed"}, {"default", "open-second"}, {"default", "hover"},
				{"default", "pressed"}, {"default", "focus-visible"}, {"all-closed", "keyboard-enter"},
				{"default", "keyboard-down"}, {"default", "disabled"},
			},
			"collapsible": {
				{"default", "collapsed"}, {"default", "hover"}, {"default", "pressed"},
				{"default", "focus-visible"}, {"default", "keyboard-space"},
				{"collapsed", "keyboard-enter"}, {"default", "disabled"},
			},
			"steps": {
				{"default", "step0"}, {"default", "complete"}, {"default", "hover"},
				{"default", "pressed"}, {"default", "focus-visible"}, {"default", "keyboard-select"},
				{"default", "next-step"}, {"default", "vertical-error"},
			},
			"document-tabs": {
				{"default", "hover"}, {"default", "pressed"}, {"default", "focus-visible"},
				{"default", "selected-tokens"}, {"default", "closed-tokens"}, {"default", "closed-dirty"},
				{"default", "keyboard-right"}, {"default", "added"}, {"selected-tokens", "closed-tokens"},
			},
			"json-viewer": {
				{"default", "collapsed"}, {"default", "invalid"}, {"default", "selected-service"},
				{"default", "hover-version"}, {"default", "focus-search"}, {"default", "search-match"},
				{"search-match", "search-next"}, {"search-match", "search-empty"}, {"search-match", "cleared"},
				{"default", "keyboard-down"}, {"keyboard-down", "keyboard-enter"}, {"default", "keyboard-enter"},
			},
			"markdown-view": {
				{"default", "headings"}, {"default", "inline"}, {"default", "lists"},
				{"default", "tasks"}, {"tasks", "tasks-toggled"}, {"default", "table"},
				{"default", "alerts"}, {"default", "quote-code"}, {"default", "long-code-wrap"},
				{"long-code-wrap", "long-code-nowrap"},
			},
			"diff-viewer": {
				{"default", "unified"}, {"default", "hover-copy"}, {"default", "pressed-copy"},
				{"default", "copied"}, {"default", "focus-visible"}, {"default", "scrolled"},
				{"fold-collapsed", "fold-expanded"},
			},
			"log-viewer": {
				{"default", "hover-filter-error"}, {"default", "pressed-filter-error"},
				{"default", "focus-visible"}, {"default", "level-error"}, {"default", "query-timeout"},
				{"query-timeout", "query-empty"}, {"default", "follow-off"}, {"default", "cleared"},
				{"default", "appended"}, {"default", "many"},
			},
			"chat-thread": {
				{"default", "hover-switch"}, {"default", "pressed-switch"}, {"default", "typing"},
				{"default", "focus-visible"}, {"default", "hover-copy"}, {"default", "pressed-copy"},
				{"default", "typed"}, {"default", "sent"}, {"default", "keyboard-send"},
			},
			"comment-thread": {
				{"default", "hover-react"}, {"default", "pressed-react"}, {"default", "react-toggled"},
				{"default", "replies-collapsed"}, {"replies-collapsed", "replies-restored"},
				{"default", "focus-visible"}, {"default", "typed-comment"}, {"default", "added-comment"},
				{"default", "hover-reply-toggle"}, {"default", "pressed-reply-toggle"},
			},
			"notification-center": {
				{"default", "hover-trigger"}, {"default", "pressed-trigger"}, {"default", "focus-visible"},
				{"default", "open"}, {"open", "open-hover-close"}, {"open", "open-unread"},
				{"open", "open-mark-read"}, {"open", "open-mark-all"}, {"open", "open-empty"},
				{"open", "open-clear-read"}, {"open", "open-dismiss"}, {"open", "open-added"},
			},
			"carousel": {
				{"default", "hover-next"}, {"default", "pressed-next"}, {"default", "hover-dot2"},
				{"default", "pressed-dot2"}, {"default", "focus-visible"}, {"default", "selected-slide2"},
				{"selected-slide2", "selected-slide3"}, {"selected-slide3", "selected-last"},
				{"default", "selected-last"},
			},
			"image-compare": {
				{"default", "focus-visible"}, {"default", "dragging"}, {"default", "dragged"},
				{"default", "keyboard-left"}, {"default", "keyboard-right"}, {"default", "keyboard-home"},
				{"default", "keyboard-end"}, {"keyboard-home", "keyboard-end"},
			},
			"expandable-card": {
				{"default", "collapsed"}, {"collapsed", "expanded"}, {"default", "closed"},
				{"default", "hover-header"}, {"default", "pressed-header"}, {"default", "focus-visible"},
				{"collapsed", "keyboard-enter"}, {"collapsed", "keyboard-space"},
			},
			"animated-counter": {
				{"default", "zero"}, {"default", "hover-increment"}, {"default", "pressed-increment"},
				{"default", "hover-reset"}, {"default", "focus-visible"}, {"default", "incremented"},
				{"default", "keyboard-enter"},
			},
			"text-shimmer": {
				{"default", "inactive"}, {"default", "hover-switch"}, {"default", "pressed-switch"},
				{"default", "focus-visible"}, {"default", "keyboard-toggle"},
			},
			"text-reveal": {
				{"default", "hover-replay"}, {"default", "pressed-replay"},
				{"default", "focus-visible"}, {"default", "replayed"},
			},
			"text-morph": {
				{"default", "hover-cycle"}, {"default", "pressed-cycle"}, {"default", "focus-visible"},
				{"default", "next-1"}, {"next-1", "next-2"}, {"next-2", "next-3"},
				{"default", "wrap"}, {"default", "keyboard-cycle"},
			},
			"slot-text": {
				{"default", "hover-plus"}, {"default", "pressed-plus"}, {"default", "focus-visible"},
				{"default", "incremented"}, {"default", "decremented"}, {"default", "status-next"},
				{"status-next", "status-healthy"}, {"default", "keyboard-plus"},
			},
			"line-chart": {
				{"default", "hover-legend-cache"}, {"default", "pressed-legend-cache"},
				{"default", "legend-hidden-cache"}, {"default", "hover-point"},
				{"default", "keyboard-home"}, {"keyboard-home", "keyboard-right"},
				{"default", "keyboard-end"}, {"default", "empty"},
			},
			"bar-chart": {
				{"default", "hover-point"}, {"default", "keyboard-nav"}, {"default", "stacked"},
				{"stacked", "stacked-hover-legend-storage"},
				{"stacked", "stacked-pressed-legend-storage"},
				{"stacked", "stacked-legend-hidden-storage"},
				{"stacked", "stacked-keyboard-home"}, {"default", "empty"},
			},
			"donut-chart": {
				{"default", "hover-slice"}, {"default", "selected-slice"},
				{"default", "hover-legend-social"}, {"default", "pressed-legend-social"},
				{"default", "legend-hidden-social"}, {"default", "focus-visible"},
				{"default", "empty"},
			},
			"sparkline": {
				{"default", "hover-requests"}, {"default", "hover-error"},
				{"default", "focus-requests"}, {"default", "keyboard-next"},
				{"keyboard-next", "keyboard-next2"}, {"default", "keyboard-end"},
				{"keyboard-end", "keyboard-escape"},
			},
			"gauge": {
				{"default", "hover-38"}, {"default", "pressed-38"}, {"default", "focus-visible"},
				{"default", "value-38"}, {"value-38", "value-76"}, {"value-76", "value-94"},
				{"default", "keyboard-select"},
			},
			"activity-heatmap": {
				{"default", "hover-cell"}, {"default", "hover-legend-level4"},
				{"default", "pressed-legend-level4"}, {"default", "pinned-level4"},
				{"default", "keyboard-right"}, {"default", "selected-cell"},
				{"default", "keyboard-escape"}, {"default", "empty"},
			},
			// Wave 13 UIArc Desktop & Shell.
			"title-bar": {
				{"default", "hover-share"}, {"default", "pressed-share"},
				{"default", "focus-visible"}, {"default", "borderless"},
				{"default", "controls"}, {"controls", "hover-minimize"},
				{"controls", "pressed-minimize"}, {"controls", "hover-maximize"},
				{"controls", "pressed-maximize"}, {"controls", "hover-close"},
				{"controls", "pressed-close"},
			},
			"scaffold": {
				{"default", "hover-toggle"}, {"default", "pressed-toggle"},
				{"default", "focus-visible"}, {"default", "hover-item-metrics"},
				{"default", "pressed-item-settings"}, {"default", "selected-metrics"},
				{"default", "collapsed"}, {"default", "collapsed-hover-toggle"},
			},
			"sidebar": {
				{"default", "hover-sent"}, {"default", "pressed-sent"},
				{"default", "focus-visible"}, {"default", "hover-section"},
				{"default", "selected-sent"}, {"default", "collapsed"},
				{"default", "keyboard-down"}, {"default", "section-collapsed"},
				{"section-collapsed", "section-restored"},
			},
			"split-pane": {
				{"default", "hover-divider"}, {"default", "pressed-divider"},
				{"default", "dragging"}, {"default", "dragged-right"},
				{"default", "dragged-left"}, {"default", "clamped-min"},
				{"default", "keyboard-right"}, {"default", "keyboard-left"},
				{"default", "keyboard-home"}, {"default", "collapsed"},
			},
			"scroll-area": {
				{"default", "hover-thumb"}, {"default", "pressed-thumb"},
				{"default", "scrolled-solid"}, {"default", "scrolled-both"},
				{"default", "scrolled-bottom"},
				{"scrolled-solid", "scrolled-both"}, {"scrolled-solid", "scrolled-bottom"},
				{"scrolled-solid", "scrolled-back-top"},
			},
			"toolbar-and-status-bar": {
				{"default", "hover-new-file"}, {"default", "pressed-new-file"},
				{"default", "hover-format"}, {"default", "pressed-format"},
				{"default", "focus-visible"}, {"default", "clicked-new"},
				{"default", "clicked-format"}, {"default", "disabled"},
			},
			"flyout": {
				{"default", "hover-trigger"}, {"default", "pressed-trigger"},
				{"default", "focus-visible"}, {"default", "open"},
				{"open", "open-hover-close"}, {"open", "open-pressed-close"},
				{"open", "closed-after-close"},
			},
			// Reference Theme & Utilities accent pills are static text rows, so
			// reference hover/pressed-accent-blue snapshots are byte-identical to
			// default (ref light hash 3B3BDC3E... for default/hover/pressed); keep
			// the frames for baseline compare but do not require distinctness.
			"theme-and-utilities": {
				{"default", "focus-visible"}, {"default", "selected-blue"},
				{"default", "hover-theme-switch"}, {"default", "pressed-theme-switch"},
				{"default", "theme-switch-on"}, {"default", "next-accent"},
				{"default", "keyboard-next-accent"}, {"default", "toggled-theme"},
				{"default", "toggled-motion"},
			},
			// Reference Blocks & Chrome StatCards / PropertyList are non-interactive
			// composite blocks: reference hover-stat-deploys, pressed-stat-latency
			// and focus-visible snapshots are byte-identical to default (ref light
			// hash C2A3E2DB...). Keep the frames for baseline compare without
			// demanding visual distinctness the reference itself does not have.
			"blocks-and-chrome": {
				{"default", "stat-only"},
				{"default", "list-only"}, {"default", "danger"},
				{"default", "neutral"}, {"default", "no-delta"},
				{"default", "no-caption"},
			},
			// Wave 14 Headless B1. Reference toolbar hover/pressed/disabled and
			// hover-vs-pressed checks are byte-identical to their bases, and
			// alert-dialog backdrop-stays equals open, so those frames stay in
			// baseline compare without a distinctness gate.
			"headless-toolbar": {
				{"default", "focus-visible"}, {"default", "toggle-italic"},
				{"default", "toggle-bold-off"}, {"default", "cleared"},
				{"default", "keyboard-right"}, {"default", "keyboard-space"},
				{"toggle-italic", "cleared"},
			},
			"headless-accordion": {
				{"default", "hover-returns"}, {"default", "pressed-refunds"},
				{"default", "focus-visible"}, {"default", "keyboard-down"},
				{"default", "keyboard-end"}, {"default", "open-returns"},
				{"default", "all-closed"}, {"default", "keyboard-enter"},
				{"focus-visible", "keyboard-down"}, {"keyboard-down", "keyboard-end"},
				{"all-closed", "open-returns"}, {"all-closed", "keyboard-enter"},
			},
			"headless-collapsible": {
				{"default", "hover-trigger"}, {"default", "pressed-trigger"},
				{"default", "focus-visible"}, {"default", "collapsed"},
				{"default", "restored"}, {"default", "keyboard-space"},
				{"default", "keyboard-enter"}, {"collapsed", "keyboard-space"},
				{"collapsed", "restored"},
			},
			"headless-navigation-menu": {
				{"default", "hover-mail"}, {"default", "pressed-mail"},
				{"default", "focus-visible"}, {"default", "keyboard-right"},
				{"default", "open-mail"}, {"open-mail", "open-mail-hover-sent"},
				{"open-mail", "open-mail-keyboard-down"},
				{"default", "open-mail-selected-sent"}, {"default", "open-people"},
				{"open-mail", "open-people"}, {"open-people", "open-mail-hover-people"},
				{"default", "open-mail-escape"}, {"hover-mail", "pressed-mail"},
			},
			"headless-dialog": {
				{"default", "hover-trigger"}, {"default", "pressed-trigger"},
				{"default", "focus-visible"}, {"default", "open"},
				{"open", "open-hover-cancel"}, {"open", "open-pressed-cancel"},
				{"open", "open-hover-save"}, {"open", "open-pressed-save"},
				{"open", "open-save-disabled"}, {"open", "open-draft-edited"},
				{"open", "open-tab-next"}, {"default", "saved"},
				{"default", "cancelled"}, {"default", "escape-closed"},
				{"default", "backdrop-closed"}, {"hover-trigger", "pressed-trigger"},
				{"saved", "cancelled"},
			},
			"headless-alert-dialog": {
				{"default", "hover-trigger"}, {"default", "pressed-trigger"},
				{"default", "focus-visible"}, {"default", "open"},
				{"open", "open-hover-cancel"}, {"open", "open-pressed-cancel"},
				{"open", "open-hover-archive"}, {"open", "open-pressed-archive"},
				{"default", "open-escape-closed"}, {"default", "cancelled"},
				{"default", "archived"}, {"default", "restored"},
				{"hover-trigger", "pressed-trigger"}, {"archived", "restored"},
			},
			"headless-drawer": {
				{"default", "hover-trigger"}, {"default", "pressed-trigger"},
				{"default", "focus-visible"}, {"default", "open"},
				{"open", "open-unchecked-replies"}, {"open", "open-unchecked-mentions"},
				{"open", "open-hover-done"}, {"open", "open-pressed-done"},
				{"default", "open-done-closed"}, {"default", "open-escape-closed"},
				{"default", "open-backdrop-closed"},
				{"hover-trigger", "pressed-trigger"},
				{"open-unchecked-replies", "open-unchecked-mentions"},
			},
		}
		motions := map[string][]struct {
			prefix            string
			animate           bool
			allowAnimatingEnd bool
		}{
			// Reference Skeleton mounts ui.Keyframes(... Repeat:10) (uiarc/feedback.go),
			// so its reference meta reports animating=true even at enter/exit end frames.
			// Keep strict transition validation (animated/changed/intermediate) but let
			// the skeleton pulse remain active; its loop gate still validates pulse change.
			"switch":                      {{prefix: "toggle", animate: true}},
			"slider":                      {{prefix: "hover-lift", animate: true}, {prefix: "value-jump", animate: false}},
			"button":                      {{prefix: "press", animate: true}, {prefix: "release", animate: true}},
			"checkbox":                    {{prefix: "toggle", animate: true}},
			"toggle":                      {{prefix: "toggle", animate: true}},
			"radiogroup":                  {{prefix: "select", animate: true}},
			"text-input":                  {{prefix: "focus", animate: true}},
			"search-input":                {{prefix: "focus", animate: true}},
			"password-input":              {{prefix: "focus", animate: true}, {prefix: "reveal", animate: true}},
			"text-area":                   {{prefix: "focus", animate: true}},
			"number-input":                {{prefix: "focus", animate: true}},
			"decimal-input":               {{prefix: "focus", animate: true}},
			"copy-button":                 {{prefix: "copy", animate: true}},
			"checkbox-group":              {{prefix: "toggle", animate: true}},
			"radio-cards":                 {{prefix: "select", animate: true}},
			"segmented-control":           {{prefix: "select", animate: true}},
			"toggle-group":                {{prefix: "toggle", animate: true}},
			"chip-group":                  {{prefix: "toggle", animate: true}},
			"tabs":                        {{prefix: "select", animate: true}},
			"link":                        {{prefix: "hover", animate: false}},
			"button-group":                {{prefix: "press", animate: true}, {prefix: "release", animate: true}},
			"action-button":               {{prefix: "press", animate: true}},
			"confirm-morph":               {{prefix: "arm", animate: true}},
			"scrub-input":                 {{prefix: "drag", animate: false}, {prefix: "step", animate: false}},
			"rating":                      {{prefix: "hover", animate: true}, {prefix: "select", animate: true}},
			"form-and-field":              {{prefix: "focus", animate: true}},
			"bound-form":                  {{prefix: "focus", animate: true}},
			"file-dropzone":               {{prefix: "drag-enter", animate: false}},
			"file-upload":                 {{prefix: "press", animate: true}},
			"inline-edit":                 {{prefix: "edit", animate: false}},
			"otp-input":                   {{prefix: "focus", animate: false}},
			"shortcut-recorder":           {{prefix: "record", animate: false}},
			"select":                      {{prefix: "open", animate: true}, {prefix: "select", animate: true}},
			"multi-select":                {{prefix: "open", animate: true}, {prefix: "toggle", animate: true}},
			"listbox":                     {{prefix: "select", animate: true}},
			"combobox":                    {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"autocomplete":                {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"tag-input":                   {{prefix: "open", animate: true}, {prefix: "add", animate: true}, {prefix: "remove", animate: false}},
			"calendar":                    {{prefix: "select", animate: true}},
			"range-calendar":              {{prefix: "select", animate: true}},
			"date-picker":                 {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"date-range-picker":           {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"time-picker":                 {{prefix: "focus", animate: true}},
			"color-picker":                {{prefix: "select", animate: true}},
			"color-well":                  {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"tree-table":                  {{prefix: "select", animate: true}, {prefix: "expand", animate: true}},
			"data-table":                  {{prefix: "select", animate: true}, {prefix: "sort", animate: true}},
			"virtual-list":                {{prefix: "select", animate: true}},
			"tree-view":                   {{prefix: "expand", animate: true}, {prefix: "select", animate: true}},
			"reorderable-list":            {{prefix: "reorder", animate: true}},
			"filter-toolbar":              {{prefix: "open", animate: true}, {prefix: "remove", animate: true}},
			"filterable-collection":       {{prefix: "filter", animate: true}, {prefix: "select", animate: true}},
			"dialog":                      {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"alert-dialog":                {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"sheet":                       {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"drawer":                      {{prefix: "open-right", animate: true}, {prefix: "close-right", animate: true}},
			"popover":                     {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"popconfirm":                  {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"hover-card":                  {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"tooltip":                     {{prefix: "open", animate: true}, {prefix: "close", animate: false}},
			"menu":                        {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"menubar":                     {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"dropdown-menu":               {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"context-menu":                {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"split-button":                {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"command-palette":             {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"card-and-surface":            {{prefix: "press", animate: true}},
			"badge-anchor":                {{prefix: "count", animate: false}},
			"tag":                         {{prefix: "press", animate: true}, {prefix: "remove", animate: false}},
			"alert":                       {{prefix: "dismiss", animate: false}},
			"callout":                     {{prefix: "dismiss", animate: false}},
			"banner":                      {{prefix: "dismiss", animate: false}},
			"toast-stack":                 {{prefix: "enter", animate: true}, {prefix: "exit", animate: true}, {prefix: "expand", animate: true}},
			"progress-and-meter":          {{prefix: "meter", animate: true}},
			"progress-circle-and-spinner": {{prefix: "progress", animate: true}},
			"skeleton-and-loading": {
				{prefix: "enter", animate: true, allowAnimatingEnd: true},
				{prefix: "exit", animate: true, allowAnimatingEnd: true},
			},
			"code-block-and-snippet": {{prefix: "copy", animate: true}, {prefix: "expand", animate: true}, {prefix: "collapse", animate: true}},
			"timeline":               {{prefix: "expand", animate: true}, {prefix: "collapse", animate: true}},
			"breadcrumb":             {{prefix: "hover", animate: true}},
			"pagination":             {{prefix: "select", animate: true}},
			"navigation-menu":        {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"accordion":              {{prefix: "expand", animate: true}, {prefix: "collapse", animate: true}},
			"collapsible":            {{prefix: "expand", animate: true}, {prefix: "collapse", animate: true}},
			"steps":                  {{prefix: "step", animate: true}},
			"document-tabs":          {{prefix: "select", animate: true}},
			"json-viewer":            {{prefix: "toggle", animate: true}},
			"markdown-view":          {{prefix: "task", animate: false}},
			"diff-viewer":            {{prefix: "layout", animate: true}},
			"log-viewer":             {{prefix: "append", animate: true}},
			"chat-thread":            {{prefix: "typing", animate: true, allowAnimatingEnd: true}},
			"comment-thread":         {{prefix: "collapse", animate: true}, {prefix: "expand", animate: true}},
			"notification-center":    {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"carousel":               {{prefix: "slide", animate: true}, {prefix: "dot", animate: true}},
			"image-compare":          {{prefix: "wipe", animate: false}},
			"expandable-card":        {{prefix: "collapse", animate: true}, {prefix: "expand", animate: true}},
			"animated-counter":       {{prefix: "count", animate: true}},
			"text-reveal":            {{prefix: "reveal", animate: true}},
			"text-morph":             {{prefix: "morph", animate: true}},
			"slot-text":              {{prefix: "increment", animate: true}, {prefix: "status", animate: true}},
			"line-chart":             {{prefix: "legend", animate: false}},
			"bar-chart":              {{prefix: "stacked", animate: true}},
			"donut-chart":            {{prefix: "legend", animate: false}},
			"sparkline":              {{prefix: "scrub", animate: false}},
			"gauge":                  {{prefix: "sweep", animate: true}},
			"activity-heatmap":       {{prefix: "select", animate: false}},
			// Wave 13 UIArc Desktop & Shell.
			"title-bar": {{prefix: "press", animate: true}, {prefix: "release", animate: true}},
			"scaffold":  {{prefix: "collapse", animate: true}, {prefix: "expand", animate: true}, {prefix: "select", animate: true}},
			"sidebar":   {{prefix: "select", animate: true}, {prefix: "hover", animate: true}, {prefix: "collapse", animate: true}, {prefix: "expand", animate: true}},
			// Split-pane grip feedback uses the reference 160ms Fast/Standard
			// tween, which settles within the first sampled interval after the
			// harness's frame advances; its hover/active feedback is asserted by
			// the distinct state gates, and the motion sequence only checks the
			// settled end frame like drag (no intermediate frame differs from
			// both trigger and end in the reference capture either).
			"split-pane":             {{prefix: "drag", animate: false}, {prefix: "grip", animate: false}},
			"scroll-area":            {{prefix: "scroll", animate: false}, {prefix: "fade", animate: false}},
			"toolbar-and-status-bar": {{prefix: "press", animate: true}, {prefix: "release", animate: true}},
			// Flyout is the reference inline FlyoutSurface Show toggle: close
			// unmounts immediately (the reference close frames are identical), so
			// close asserts the settled end frame while open asserts its motion.
			"flyout":              {{prefix: "open", animate: true}, {prefix: "close", animate: false}},
			"theme-and-utilities": {{prefix: "accent", animate: true}, {prefix: "switch", animate: true}},
			// Wave 14 Headless B1. Scoped from the reference captures: toolbar
			// toggle/hover, navigation-menu popup open/close, accordion collapse
			// and collapsible collapse settle before the next sampled tick in the
			// reference, so their gates check trigger->end and settled end only;
			// all end frames report Animating=false (no continuous loops).
			"headless-toolbar":         {{prefix: "toggle", animate: false}, {prefix: "hover", animate: false}},
			"headless-accordion":       {{prefix: "expand", animate: true}, {prefix: "collapse", animate: false}},
			"headless-collapsible":     {{prefix: "collapse", animate: false}, {prefix: "expand", animate: true}},
			"headless-navigation-menu": {{prefix: "open", animate: false}, {prefix: "close", animate: false}},
			"headless-dialog":          {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
			"headless-alert-dialog":    {{prefix: "open", animate: true}, {prefix: "close", animate: true}, {prefix: "archive", animate: true}, {prefix: "restore", animate: true}},
			"headless-drawer":          {{prefix: "open", animate: true}, {prefix: "close", animate: true}},
		}
		loops := map[string][]string{
			"status-dot":                  {"pulse", "breathe"},
			"progress-and-meter":          {"sweep"},
			"progress-circle-and-spinner": {"spin"},
			"skeleton-and-loading":        {"skeleton"},
			"text-shimmer":                {"shimmer"},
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
				g, res := visualaccept.MotionGate(component, theme, m.prefix, frames, m.animate,
					visualaccept.MotionGateOptions{AllowAnimatingEnd: m.allowAnimatingEnd})
				h.report.Motions = append(h.report.Motions, res)
				h.report.Gates = append(h.report.Gates, g)
				if !g.Pass {
					t.Errorf("deep motion gate failed: %s (%s)", g.Name, g.Detail)
				}
			}
			for _, prefix := range loops[component] {
				frames := map[string]visualaccept.Snapshot{}
				for _, tick := range visualaccept.MotionTicks {
					state := visualaccept.MotionState(prefix, tick.Label)
					if snap, ok := byState[theme+"/"+state]; ok {
						frames[state] = snap
					}
				}
				g := deepLoopGate(fmt.Sprintf("loop:%s:%s:%s", component, theme, prefix), frames)
				h.report.Gates = append(h.report.Gates, g)
				if !g.Pass {
					t.Errorf("deep loop gate failed: %s (%s)", g.Name, g.Detail)
				}
			}
		}
	}
	h.finishDeep()
}
