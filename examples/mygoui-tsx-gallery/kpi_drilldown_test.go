package main

import (
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func clickKpiCell(t *testing.T, tt *ui.Tester, label string) {
	t.Helper()
	r, ok := tt.Find(label)
	if !ok {
		t.Fatalf("KPI cell %q missing; texts=%q", label, tt.Texts())
	}
	tt.ClickAt(r.Center())
	tt.Frame()
}

func closeKpiDrawer(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance) {
	t.Helper()
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "Close")
		return ok && info.Bounds.W >= 20 && info.Bounds.H >= 20 && info.Bounds.X+info.Bounds.W <= 1430
	}, "KPI drawer settled")
	if err := tt.Click("Close"); err != nil {
		t.Fatalf("close KPI drawer: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Segment detail drawer")
		return !ok
	}, "segment drawer closed")
	// Let the modal backdrop exit animation finish before clicking rows beneath it.
	tt.Advance(300 * time.Millisecond)
	tt.Frame()
}

func TestKpiDrilldownParity(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 2600)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "gallery mount")

	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("tab Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-kpi-drilldown")
		return ok && tt.HasExactText("KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back.")
	}, "Blocks nav ready")

	openPageDirect(t, tt, ins, "kpi-drilldown", "KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back.")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Overview") &&
			tt.HasExactText("Monthly recurring revenue") && tt.HasExactText("€184.3k") &&
			tt.HasExactText("Active accounts") && tt.HasExactText("2,418") &&
			tt.HasExactText("Net revenue retention") && tt.HasExactText("118.5%") &&
			tt.HasExactText("Logo churn") && tt.HasExactText("1.9%") &&
			tt.HasExactText("Revenue per account") && tt.HasExactText("€76.4") &&
			tt.HasExactText("Trial conversion") && tt.HasExactText("22.3%")
	}, "KPI overview cards and reference values")
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error on KPI overview: %v", err)
	}
	titles := []string{
		"Monthly recurring revenue",
		"Active accounts",
		"Net revenue retention",
		"Logo churn",
		"Revenue per account",
		"Trial conversion",
	}
	texts := tt.Texts()
	last := -1
	for _, title := range titles {
		found := -1
		for i, text := range texts {
			if text == title {
				found = i
				break
			}
		}
		if found < 0 || found <= last {
			t.Fatalf("KPI card %q missing or out of order (index=%d last=%d texts=%q)", title, found, last, texts)
		}
		last = found
	}
	saveGalleryPng(t, tt, "kpi-drilldown-overview.png")

	// Period controls switch all overview values/deltas.
	if err := tt.Click("7 days"); err != nil {
		t.Fatalf("KPI 7 days: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("+1.2%") && tt.HasExactText("+0.6%") && tt.HasExactText("+0.4 pts")
	}, "KPI 7-day deltas")
	if err := tt.Click("90 days"); err != nil {
		t.Fatalf("KPI 90 days: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("+9.8%") && tt.HasExactText("+6.4%") && tt.HasExactText("+2.7 pts") &&
			tt.HasExactText("-0.5 pts") && tt.HasExactText("+4.8%") && tt.HasExactText("+1.6 pts")
	}, "KPI 90-day deltas")
	if err := tt.Click("30 days"); err != nil {
		t.Fatalf("KPI 30 days: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("+3.3%") && tt.HasExactText("0.0 pts") && tt.HasExactText("-0.2 pts")
	}, "KPI 30-day deltas restored")

	// Drilldown overview card.
	if err := tt.Click("Monthly recurring revenue"); err != nil {
		t.Fatalf("open MRR drilldown: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, back := tt.Find("Back to overview")
		return back && tt.HasExactText("Monthly recurring revenue · 30 days") &&
			tt.HasExactText("Enable Compare to overlay the previous period") &&
			tt.HasExactText("KPI segment breakdown") &&
			tt.HasExactText("North America") && tt.HasExactText("€86.4k") &&
			tt.HasExactText("Europe") && tt.HasExactText("€59.2k") &&
			tt.HasExactText("Asia-Pacific") && tt.HasExactText("€26.1k") &&
			tt.HasExactText("Latin America") && tt.HasExactText("€12.6k")
	}, "KPI MRR drilldown")
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error on KPI drilldown: %v", err)
	}
	saveGalleryPng(t, tt, "kpi-drilldown-drilldown.png")

	// Compare overlay pill, chart title/subtitle and interactive legend.
	if err := tt.Click("Compare"); err != nil {
		t.Fatalf("toggle Compare: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, cur := tt.Find("Toggle Current (30 days)")
		_, prior := tt.Find("Toggle Prior period")
		return tt.HasExactText("Prior 30 days: €178.4k") &&
			tt.HasExactText("Monthly recurring revenue · Period comparison") &&
			tt.HasExactText("Click legend pills to isolate current vs prior baseline") &&
			cur && prior
	}, "KPI compare overlay")
	saveGalleryPng(t, tt, "kpi-drilldown-compare.png")

	// Select segment row and open drawer.
	clickKpiCell(t, tt, "Segment: Europe")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessNamed("Inspect segment")
		return ok && !info.Disabled
	}, "KPI segment selected")
	if err := tt.Click("Inspect segment"); err != nil {
		t.Fatalf("open segment drawer: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Segment detail drawer")
		return ok && tt.HasExactText("Segment breakdown") &&
			tt.HasExactText("Monthly recurring revenue · Europe") &&
			tt.HasExactText("Current period") && tt.HasExactText("Prior period") &&
			tt.HasExactText("Period delta") && tt.HasExactText("Portfolio share") &&
			tt.HasExactText("€59.2k") && tt.HasExactText("€57.6k") &&
			tt.HasExactText("+2.8%") && tt.HasExactText("32.1%") &&
			tt.HasExactText("6-month trend") && tt.HasExactText("Top contributing accounts") &&
			tt.HasExactText("1. Northstar Labs") && tt.HasExactText("42.0% share") &&
			tt.HasExactText("2. Boreal Analytics") && tt.HasExactText("30.5% share") &&
			tt.HasExactText("3. Kestrel Systems") && tt.HasExactText("19.0% share")
	}, "KPI segment breakdown drawer")
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error on KPI drawer: %v", err)
	}
	saveGalleryPng(t, tt, "kpi-drilldown-drawer.png")
	closeKpiDrawer(t, tt, ins)

	// Double-clicking a different segment row selects it and opens the drawer.
	latin, ok := tt.Find("Segment: Latin America")
	if !ok {
		t.Fatalf("Latin America segment cell missing; texts=%q", tt.Texts())
	}
	tt.ClickCount(latin.Center(), 1)
	tt.Frame()
	tt.ClickCount(latin.Center(), 2)
	waitGallery(t, tt, ins, func() bool {
		_, dialog := tt.AccessByRole(ui.RoleDialog, "Segment detail drawer")
		return dialog && tt.HasExactText("Monthly recurring revenue · Latin America") &&
			tt.HasExactText("6.8%")
	}, "KPI double-click row opens drawer")
	closeKpiDrawer(t, tt, ins)

	// Back to overview, then inspect churn's success-toned negative delta rows.
	if err := tt.Click("Back to overview"); err != nil {
		t.Fatalf("back to overview: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Overview") && tt.HasExactText("Trial conversion")
	}, "overview restored")
	// Compare stays on across drilldowns in the reference; switch it off here.
	if err := tt.Click("Compare"); err != nil {
		t.Fatalf("turn Compare off: %v", err)
	}
	if err := tt.Click("Logo churn"); err != nil {
		t.Fatalf("open Logo churn drilldown: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Logo churn · 30 days") &&
			tt.HasExactText("Starter tier") && tt.HasExactText("2.6%") &&
			tt.HasExactText("Growth tier") && tt.HasExactText("1.4%") &&
			tt.HasExactText("Enterprise") && tt.HasExactText("0.4%") &&
			tt.HasExactText("-0.2 pts") && tt.HasExactText("-0.3 pts")
	}, "Logo churn drilldown")
	if err := tt.Click("90 days"); err != nil {
		t.Fatalf("churn 90 days: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Logo churn · 90 days") && tt.HasExactText("-0.5 pts")
	}, "churn 90-day chart")
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error after KPI interactions: %v", err)
	}
}
