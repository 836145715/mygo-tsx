import { MetricsDashboardScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Product analytics app with site sidebar, clickable KPI cards, baseline comparison chart, and breakdown tabs.",
    keywords: "metrics dashboard analytics halden visitors pageviews linechart kpi",
    whenToUse: [
      "Compose multi-metric product analytics workspaces where KPI cards drive the primary time-series chart and tabular breakdowns.",
    ],
    code: `kit.Scaffold(kit.ScaffoldOptions{
\tEmbedded:     true,
\tSidebarWidth: ui.NewSignal[float32](188),
\tSidebar:      func() { kit.SidebarWith(nav, "Analytics navigation", kit.SidebarOptions{Borderless: true}, sidebarFn) },
\tTitleBar:     kit.TitleBarOptions{Embedded: true, Leading: leadingFn, Trailing: trailingFn},
\tContent:      func() { kit.LineChart(points, series, kit.LineChartOptions{Height: 210}) },
})`,
    api: [],
    keyboard: [],
    accessibility: "halden.io analytics workspace with labelled sidebar navigation, clickable KPI radio cards, time-window segmented control, comparison toggle, breakdown tabs, export dialog and segment drawer.",
    related: ["Market terminal", "KPI drilldown", "Cohort retention"],
  },
  () => <MetricsDashboardScreen />
);
