package main

import (
	"testing"
)

// TestAcceptPageSummaryParsesTargetPages locks the batch harness page-body
// wait lookup used by the Wave 3D target pages.
func TestAcceptPageSummaryParsesTargetPages(t *testing.T) {
	cases := []struct {
		section string
		pageID  string
		want    string
	}{
		{"blocks", "metric-explorer", "Interactive telemetry workspace switching between metrics, Line/Bar visualizations, time ranges, and sortable bucket rows."},
		{"blocks", "usage-forecast", "Metered billing spend forecast with interactive budget cap slider, growth scenarios, overage date prediction, and alert testing."},
		{"blocks", "plan-billing", "Monthly/Annual AnimatedCounter pricing cards, quota UsageMeters, and recent invoices DataTable."},
		{"screens", "market-terminal", "Brokerage trading desk where the watchlist switches tickers, updating the dual-series chart and live order ticket."},
		{"screens", "project-overview", "Project workspace combining live milestone completion, interactive task checkboxes, Timeline, and team roster."},
	}
	for _, tc := range cases {
		if got := acceptPageSummary(t, tc.section, tc.pageID, nil); got != tc.want {
			t.Errorf("acceptPageSummary(%q, %q) = %q, want %q", tc.section, tc.pageID, got, tc.want)
		}
	}
}

// TestVisualAcceptanceBatchNavWaitsForPageBody reproduces the batch navigation
// sequence where the previous page's Related list already contains the target
// title: the title-count wait alone was satisfied before navigation applied,
// so the batch captured the previous page under the new page's name.
func TestVisualAcceptanceBatchNavWaitsForPageBody(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 900)
	defer func() { _ = ins.Close() }()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("MyGo") }, "gallery mount")

	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("click tab-Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Filter blocks") }, "Blocks dataset")

	uptimeSummary := acceptPageSummary(t, "blocks", "uptime-status", nil)
	metricSummary := acceptPageSummary(t, "blocks", "metric-explorer", nil)
	if uptimeSummary == "" || metricSummary == "" {
		t.Fatalf("missing page summaries: uptime=%q metric=%q", uptimeSummary, metricSummary)
	}
	if err := tt.Click("nav-uptime-status"); err != nil {
		t.Fatalf("click nav-uptime-status: %v", err)
	}
	acceptWait(t, tt, ins, "uptime-status page", func() bool {
		_, titleOK := tt.Find("page-title")
		return titleOK && tt.HasExactText(uptimeSummary)
	})
	acceptWaitStable(t, tt, ins, "uptime-status page")

	if err := tt.Focus("Filter blocks"); err != nil {
		t.Fatalf("focus Filter blocks: %v", err)
	}
	tt.Type("metric-explorer")
	acceptWait(t, tt, ins, "filter metric-explorer", func() bool {
		_, navOK := tt.Find("nav-metric-explorer")
		_, clearOK := tt.Find("Clear filter")
		return navOK && clearOK
	})
	acceptWaitStable(t, tt, ins, "filter metric-explorer")

	// Uptime status links to Metric explorer, so the old title-only condition
	// was already true before the click and passed immediately.
	if _, titleOK := tt.Find("page-title"); !titleOK || acceptExactTextCount(tt.Texts(), "Metric explorer") < 3 {
		t.Fatalf("expected previous page titles to satisfy old wait; texts=%q", tt.Texts())
	}
	if tt.HasExactText(metricSummary) {
		t.Fatalf("target page body already rendered before navigation")
	}

	if err := tt.Click("nav-metric-explorer"); err != nil {
		t.Fatalf("click nav-metric-explorer: %v", err)
	}
	acceptWait(t, tt, ins, "metric-explorer page body", func() bool {
		_, titleOK := tt.Find("page-title")
		return titleOK && tt.HasExactText(metricSummary)
	})
	acceptWaitStable(t, tt, ins, "metric-explorer page body")
	if !tt.HasExactText(metricSummary) {
		t.Fatalf("metric-explorer summary not rendered: texts=%q", tt.Texts())
	}
}
