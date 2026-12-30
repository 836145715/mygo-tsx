import { MetricExplorerBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Interactive telemetry workspace switching between metrics, Line/Bar visualizations, time ranges, and sortable bucket rows.",
    keywords: "metric explorer telemetry linechart barchart statcard datatable",
    whenToUse: [
      "Give engineers a self-serve slice of throughput, latency, and error metrics without navigating across separate dashboards.",
    ],
    code: `kit.Select(metric, metrics, kit.SelectOptions{Label: "Select metric"})
kit.SegmentedControl(chartMode, kit.Choices{Items: []kit.Choice{{Label: "Line"}, {Label: "Bar"}}})
kit.LineChart(points, series, kit.LineChartOptions{Title: "Throughput", Height: 210})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across metric select, toggles, chart and table cells." },
      { keys: "Arrow keys", description: "Navigate table cells or change segmented-control selection." },
      { keys: "Enter / Space", description: "Select a bucket row or activate a control." },
    ],
    accessibility: "Chart plots share labels with their titles, table headers are sortable column headers, and the trace insight panel is announced as text.",
    related: ["KPI drilldown", "Uptime status", "UIArc Line chart"],
  },
  () => <MetricExplorerBlock />
);
