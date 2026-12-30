import { CohortRetentionBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Compare weekly retention and revenue cohorts in a token-tinted heatmap grid.",
    code: "import { CohortRetentionBlock } from \"mygoui-tsx\";\n\n<CohortRetentionBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "metric", type: "internal signal", defaultValue: "Retention", description: "Switches between retention and net revenue cohorts." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across Retention / Revenue." },
    { keys: "Enter / Space", description: "Switch cohort metric." },
    ],
    accessibility: "Each heatmap cell renders its percentage as text; the metric control is a named toggle group with a caption.",
    related: ["Metrics dashboard", "KPI drilldown", "UIArc Toggle group"],
  },
  () => <CohortRetentionBlock />
);