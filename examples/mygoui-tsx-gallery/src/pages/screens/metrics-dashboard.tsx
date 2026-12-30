import { MetricsDashboardScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Full analytics dashboard with period switching, KPI tiles, trend chart and recent signals.",
    code: "import { MetricsDashboardScreen } from \"mygoui-tsx\";\n\n<MetricsDashboardScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "period", type: "internal signal", defaultValue: "7d", description: "Switches KPI values, chart series and alerts." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across 24h / 7d / 30d." },
    { keys: "Enter / Space", description: "Select the dashboard period." },
    ],
    accessibility: "KPI tiles use strong labels and numeric values; the period is a named toggle group; chart values are summarized by tiles.",
    related: ["KPI drilldown", "Market terminal", "Cohort retention"],
  },
  () => <MetricsDashboardScreen />
);