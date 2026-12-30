import { CohortRetentionBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Interactive weekly retention heatmap with segment switching, curve view toggle, and cell-level retained count breakdown.",
    keywords: "cohort retention heatmap curve analytics segments",
    whenToUse: [
      "Compare weekly or monthly signup cohort stickiness across segments and inspect drop-off inflection points.",
    ],
    code: `kit.SegmentedControl(viewMode, kit.Choices{Items: []kit.Choice{{Label: "Heatmap"}, {Label: "Curve"}}})
kit.LineChart(points, series, kit.LineChartOptions{Title: "Retention curve", Unit: "%", Height: 220})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move between segment/view controls and cohort cells." },
      { keys: "Arrow keys", description: "Move inside segmented controls; horizontal scrolling reveals week columns." },
      { keys: "Enter / Space", description: "Select a cohort retention cell radio." },
    ],
    accessibility: "Each retention cell is a radio button named with cohort, week and percentage; the selected cell border and footer summary expose the same values as text.",
    related: ["KPI drilldown", "Usage forecast", "UIArc Line chart"],
  },
  () => <CohortRetentionBlock />
);
