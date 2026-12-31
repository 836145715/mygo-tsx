package main

import (
	"context"
	"math"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func clearGalleryFilter(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
	t.Helper()
	if _, ok := tt.Find("Clear filter"); !ok {
		return
	}
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("Clear filter")
		return !ok
	}, "filter cleared")
}

func openFilteredGalleryPage(
	t *testing.T,
	tt *ui.Tester,
	ins *mygotsx.Instance,
	filterLabel string,
	query string,
	navID string,
	summary string,
) {
	t.Helper()
	clearGalleryFilter(t, tt, ins)
	if err := tt.Focus(filterLabel); err != nil {
		t.Fatalf("focus %s: %v", filterLabel, err)
	}
	tt.Type(query)
	waitGallery(t, tt, ins, func() bool {
		_, navOK := tt.Find("nav-" + navID)
		_, clearOK := tt.Find("Clear filter")
		scroll, scrollOK := tt.Find("gallery-nav-scroll")
		item, _ := tt.Find("nav-" + navID)
		return navOK && clearOK && (!scrollOK || (item.Y >= scroll.Y && item.Y+item.H <= scroll.Y+scroll.H+1))
	}, "filtered nav "+navID)
	tt.Frame()
	navRect, _ := tt.Find("nav-" + navID)
	clearRect, _ := tt.Find("Clear filter")
	scrollRect, _ := tt.Find("gallery-nav-scroll")
	if err := tt.Click("nav-" + navID); err != nil {
		t.Fatalf("click nav-%s: %v (nav=%+v clear=%+v scroll=%+v texts=%q)", navID, err, navRect, clearRect, scrollRect, tt.Texts())
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText(summary)
	}, "summary for "+navID)
}

func TestGallerySharedStageLayout(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 900)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "shared stage layout mount")

	// Headless/UIArc atomic pages keep the reference 860px stage and 788px
	// preview card (860 - 2*36px stage padding).
	headlessContent, ok := tt.Find("page-content")
	if !ok || math.Abs(float64(headlessContent.W-860)) > 2 {
		t.Fatalf("headless page-content = %+v ok=%v, want 860px stage", headlessContent, ok)
	}
	headlessCard, ok := tt.Find("preview-card")
	if !ok || math.Abs(float64(headlessCard.W-788)) > 2 {
		t.Fatalf("headless preview-card = %+v ok=%v, want 788px inner stage", headlessCard, ok)
	}

	// UIArc pages share the same stage metrics.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset")
	openFilteredGalleryPage(t, tt, ins, "Filter components", "bar-chart", "bar-chart",
		"Grouped and stacked bar chart powered by ui/chart Band, Linear, Stack, and top-rounded Painter.FillRadii bars with average line and hover readout.")
	uiarcContent, _ := tt.Find("page-content")
	if math.Abs(float64(uiarcContent.W-860)) > 2 {
		t.Fatalf("UIArc page-content = %+v, want 860px stage", uiarcContent)
	}
	uiarcCard, ok := tt.Find("preview-card")
	if !ok || math.Abs(float64(uiarcCard.W-788)) > 2 {
		t.Fatalf("UIArc preview-card = %+v ok=%v, want 788px inner stage", uiarcCard, ok)
	}
	clearGalleryFilter(t, tt, ins)

	// Blocks keep the 860px documentation stage.
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("click tab-Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-kpi-drilldown")
		return ok
	}, "Blocks dataset")
	openFilteredGalleryPage(t, tt, ins, "Filter blocks", "kpi-drilldown", "kpi-drilldown",
		"KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back.")
	blockContent, _ := tt.Find("page-content")
	if math.Abs(float64(blockContent.W-860)) > 2 {
		t.Fatalf("Blocks page-content = %+v, want 860px stage", blockContent)
	}
	clearGalleryFilter(t, tt, ins)

	// Screens use the wider reference 1004px stage with 24px side padding.
	if err := tt.Click("tab-Screens"); err != nil {
		t.Fatalf("click tab-Screens: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-metrics-dashboard")
		return ok
	}, "Screens dataset")
	openFilteredGalleryPage(t, tt, ins, "Filter screens", "metrics-dashboard", "metrics-dashboard",
		"Product analytics app with site sidebar, clickable KPI cards, baseline comparison chart, and breakdown tabs.")
	screenContent, _ := tt.Find("page-content")
	if math.Abs(float64(screenContent.W-1004)) > 2 {
		t.Fatalf("Screens page-content = %+v, want 1004px wide stage", screenContent)
	}
	screenTitle, ok := tt.Find("page-title")
	if !ok {
		t.Fatalf("screens page-title missing")
	}
	if math.Abs(float64(screenTitle.X-(screenContent.X+24))) > 2 {
		t.Fatalf("screens title x = %v, want stage + 24px padding (stage=%+v title=%+v)", screenTitle.X, screenContent, screenTitle)
	}
	// Screens metadata has empty api/keyboard arrays; those sections and their
	// inspector entries must be omitted rather than rendered as empty tables.
	if _, ok := tt.Find("api-table"); ok {
		t.Fatalf("screens page with empty api metadata should not render api-table")
	}
	if _, ok := tt.Find("inspector-API reference"); ok {
		t.Fatalf("screens page with empty api metadata should not list API reference")
	}
	if _, ok := tt.Find("inspector-Keyboard interactions"); ok {
		t.Fatalf("screens page with empty keyboard metadata should not list Keyboard interactions")
	}
	if _, ok := tt.Find("inspector-Accessibility"); !ok {
		t.Fatalf("screens inspector should keep populated Accessibility section")
	}

	// Responsive invariants remain: screens must not overflow at compact/phone widths.
	for _, size := range []struct {
		w, h float32
		name string
	}{{900, 700, "medium"}, {640, 480, "compact"}, {360, 640, "phone"}} {
		tt.Resize(size.w, size.h)
		waitGallery(t, tt, ins, func() bool {
			main, ok := tt.Find("gallery-main")
			return ok && main.W <= size.w+0.5 && main.X+main.W <= size.w+0.5
		}, "resize to "+size.name)
		assertHorizontallyInside(t, tt, "page-content", size.w)
	}
}

func TestGalleryUsageCodeReactivity(t *testing.T) {
	ins, tt := loadGallery(t, 1280, 900)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "usage reactivity mount")
	if tt.HasExactText("button.tsx") {
		t.Fatalf("headless page should not render a Usage code block")
	}

	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset for usage")
	openFilteredGalleryPage(t, tt, ins, "Filter components", "bar-chart", "bar-chart",
		"Grouped and stacked bar chart powered by ui/chart Band, Linear, Stack, and top-rounded Painter.FillRadii bars with average line and hover readout.")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("bar-chart.tsx") && !tt.HasExactText("button.tsx")
	}, "bar-chart usage filename")
	if !tt.HasText("UIArcBarChart") {
		t.Fatalf("bar-chart usage snippet missing UIArcBarChart")
	}
	if _, ok := tt.Find("inspector-Usage"); !ok {
		t.Fatalf("UIArc inspector should list Usage; entries missing")
	}

	openFilteredGalleryPage(t, tt, ins, "Filter components", "checkbox", "checkbox",
		"Binary and tri-state selection control with optional supporting description and top-aligned optical mark.")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("checkbox.tsx") && !tt.HasExactText("bar-chart.tsx")
	}, "checkbox usage filename")
	if !tt.HasText("UIArcCheckbox") {
		t.Fatalf("checkbox usage snippet missing UIArcCheckbox")
	}

	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("click tab-Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-kpi-drilldown")
		return ok
	}, "Blocks dataset for usage")
	openFilteredGalleryPage(t, tt, ins, "Filter blocks", "kpi-drilldown", "kpi-drilldown",
		"KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back.")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("kpi-drilldown.go") && tt.HasExactText("go") && !tt.HasExactText("checkbox.tsx")
	}, "blocks usage Go sidebar")
	if !tt.HasText("kit.") {
		t.Fatalf("kpi-drilldown usage snippet should show its Go code")
	}
}

func TestGalleryDocSectionsAndInspector(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 900)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "doc sections mount")

	// Headless exposes only its populated sections in the inspector; no Usage.
	for _, label := range []string{"Preview", "API reference", "Keyboard interactions", "Accessibility", "Related"} {
		if _, ok := tt.Find("inspector-" + label); !ok {
			t.Fatalf("headless inspector missing %q", label)
		}
	}
	if _, ok := tt.Find("inspector-Usage"); ok {
		t.Fatalf("headless inspector should not list Usage")
	}
	if _, ok := tt.Find("inspector-When to use"); ok {
		t.Fatalf("headless Button has no whenToUse metadata; section should be absent")
	}
	if !tt.HasExactText("Give icon-only buttons an action name.") {
		t.Fatalf("headless Button accessibility bullet missing")
	}

	// Blocks already carry whenToUse metadata; the shared framework renders the
	// reference Recommended card and lists it in the dynamic inspector.
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("click tab-Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-account-health")
		return ok
	}, "Blocks dataset")
	openFilteredGalleryPage(t, tt, ins, "Filter blocks", "account-health", "account-health",
		"Customer health distribution DonutChart, threshold UsageMeters, and FilterToolbar-driven DataTable with quick playbooks.")
	waitGallery(t, tt, ins, func() bool {
		_, ok1 := tt.Find("inspector-When to use")
		return ok1 && tt.HasExactText("When to use") && tt.HasExactText("Recommended") &&
			tt.HasExactText("Combine portfolio-level health distribution with filterable account-level renewal risk triage.")
	}, "blocks When to use section")
	if _, ok := tt.Find("doc-related"); !ok {
		t.Fatalf("Related cards section missing")
	}
	if _, ok := tt.Find("inspector-Usage"); !ok {
		t.Fatalf("blocks inspector should list Usage")
	}

	// UIArc pages render the restored Usage section + API/keyboard/Related docs.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset for docs")
	if _, ok := tt.Find("nav-button"); !ok {
		openFilteredGalleryPage(t, tt, ins, "Filter components", "button", "button",
			"Style a single action and respond to activation with OnClick.")
	} else {
		openPage(t, tt, ins, "nav-button")
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("inspector-Usage")
		return ok
	}, "UIArc inspector Usage entry")
	for _, label := range []string{"Preview", "Usage", "API reference", "Keyboard interactions", "Accessibility", "Related"} {
		if _, ok := tt.Find("inspector-" + label); !ok {
			t.Fatalf("UIArc inspector missing %q", label)
		}
	}
	if _, ok := tt.Find("inspector-When to use"); ok {
		t.Fatalf("UIArc Button has no whenToUse metadata; section should be absent")
	}
}

func TestGalleryOptionalDocSectionsProbe(t *testing.T) {
	uiPath := buildExampleUI(t, "components/doc-sections-probe.tsx", "doc-probe.js", "MYGO_TSX_GALLERY_DOC_PROBE_UI")
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "doc-sections-probe"})
	if err != nil {
		t.Fatalf("Load doc probe: %v", err)
	}
	defer func() {
		_ = ins.Close()
	}()
	tt := ui.NewTester(func() { ins.Render() }, 1000, 900)
	defer tt.Close()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("probe-doc-sections")
	}, "doc probe mount")

	for _, want := range []string{
		"Probe example",
		"probe-example-preview",
		"probe-variant-showcase",
		"Recommended",
		"Use probe when testing docs.",
		"Avoid when",
		"Avoid probe in production.",
		"Probe motion note.",
		"Probe responsive note.",
		"Probe performance note.",
		"Probe AI note.",
		"mygoui/components/probe.md",
		"Copy Markdown",
	} {
		if !tt.HasText(want) {
			t.Fatalf("doc probe missing %q; texts=%q", want, tt.Texts())
		}
	}
	joined := strings.Join(tt.Texts(), "\n")
	if strings.Contains(joined, "related-unresolved") {
		t.Fatalf("doc probe related target failed to resolve: %q", tt.Texts())
	}
}
