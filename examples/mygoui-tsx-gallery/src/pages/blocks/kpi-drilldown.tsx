import { KpiDrilldownBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Drill into workspace KPIs across time ranges with metric selection and breakdown bars.",
    code: "import { KpiDrilldownBlock } from \"mygoui-tsx\";\n\n<KpiDrilldownBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "range / metric selection", type: "internal signals", defaultValue: "30d / New signups", description: "Users switch the reporting window and inspect a metric." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across the range toggle group." },
    { keys: "Enter / Space", description: "Activate a range, toggle or metric row." },
    ],
    accessibility: "The range control is a named toggle group; metric rows are named buttons and chart values are duplicated in readable text.",
    related: ["Metric explorer", "Usage forecast", "UIArc Toggle group"],
  },
  () => <KpiDrilldownBlock />
);