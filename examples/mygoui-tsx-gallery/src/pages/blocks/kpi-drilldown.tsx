import { KpiDrilldownBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back.",
    keywords: "kpi drilldown analytics sparkline compare chart table",
    whenToUse: [
      "Present executive metrics as scannable Sparkline cards while preserving one-click drilldown to time-series comparison and segment breakdowns.",
    ],
    code: `period := ui.NewSignal(1) // 0=7d, 1=30d, 2=90d
compare := ui.NewSignal(false)
selectedKPI := ui.NewSignal("")

ui.Show(func() bool { return selectedKPI.Get() == "" }, func() {
	for _, card := range specs {
		kit.Sparkline(card.Periods[1].Spark, kit.SparklineOptions{Area: true, Height: 54})
	}
}, func() {
	kit.LineChart(points, series, kit.LineChartOptions{Title: "Period comparison", Height: 230})
	kit.DataTable(rows, keyFn, cols, cellFn, kit.TableOptions{Label: "Breakdown"})
})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move through KPI cards, Compare toggle, period segments, breakdown table and footer." },
      { keys: "Arrow keys", description: "Move across the segmented period control and breakdown table cells." },
      { keys: "Enter / Space", description: "Open the focused KPI card, toggle Compare, select a breakdown row or open the segment drawer." },
      { keys: "Esc", description: "Close the segment breakdown drawer." },
    ],
    accessibility: "KPI cards are named buttons with value and delta text; Compare is a toggle button; the period control is a labelled toggle group; the breakdown is a named sortable grid; the segment drawer is a labelled dialog.",
    related: ["Metrics dashboard", "Metric explorer", "UIArc Line chart", "UIArc Data table"],
  },
  () => <KpiDrilldownBlock />
);
