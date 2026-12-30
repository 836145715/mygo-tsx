import { RevenueWaterfallBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Quarterly MRR bridge with net new inflows, contraction/churn BarChart, and unit-economics PropertyList.",
    keywords: "revenue waterfall mrr arr finance barchart propertylist",
    whenToUse: [
      "Break down ending recurring revenue into new, expansion, reactivation, contraction, and churn movements.",
    ],
    code: `kit.BarChart(bars, kit.BarChartOptions{Title: "Q2 2026 MRR components", Unit: "€k"})
kit.PropertyList(func() { kit.KeyValue("SaaS quick ratio", "4.8x", kit.Override{}) })`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across quarter control, category pills and ledger rows." },
      { keys: "Arrow keys", description: "Move within the quarter segmented control and ledger cells." },
      { keys: "Enter / Space", description: "Select a fiscal quarter or filter pill." },
    ],
    accessibility: "Bar chart exposes its title and legend, filter pills are named radios, and the ledger is a named grid with account and driver text.",
    related: ["KPI drilldown", "Plan & billing", "UIArc Bar chart"],
  },
  () => <RevenueWaterfallBlock />
);
