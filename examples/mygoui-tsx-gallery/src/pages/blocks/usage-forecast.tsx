import { UsageForecastBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Metered billing spend forecast with interactive budget cap slider, growth scenarios, overage date prediction, and alert testing.",
    keywords: "usage forecast spend budget slider overage linechart usagemeter",
    whenToUse: [
      "Let billing owners model spend ceilings against live consumption trajectories and configure proactive threshold alerts.",
    ],
    code: `kit.Slider(budgetCap, kit.NumberOptions{Label: "Monthly spend ceiling", Min: 1000, Max: 5000, Step: 100})
kit.UsageMeter(projected, kit.UsageMeterOptions{Label: "Projected spend", Max: 5000})
kit.LineChart(points, series, kit.LineChartOptions{Title: "30-day cumulative spend projection", Unit: "$"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across trajectory segmented control, budget slider, alert switch, destination select and test button." },
      { keys: "Arrow keys", description: "Adjust the monthly spend ceiling slider or change segmented selection." },
      { keys: "Enter / Space", description: "Toggle alert switch, dispatch a test alert, or activate controls." },
    ],
    accessibility: "The budget slider exposes role=slider with its label and value; the usage meter exposes role=meter; alerts and the dispatched test message are announced as text.",
    related: ["Metric explorer", "Plan & billing", "Slider"],
  },
  () => <UsageForecastBlock />
);
