import { MetricExplorerBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Inspect request rate, error rate and latency series with granularity controls and summary tiles.",
    code: "import { MetricExplorerBlock } from \"mygoui-tsx\";\n\n<MetricExplorerBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "metric / granularity", type: "internal signals", defaultValue: "Request rate / 5m", description: "Select metric and bucket size; values re-scale reactively." },
    ],
    keyboard: [
    { keys: "Enter / Space", description: "Open the metric select and choose an option." },
    { keys: "Arrow keys", description: "Move focus across granularity buttons." },
    ],
    accessibility: "The metric trigger is a named combobox and the granularity control is a named toggle group; readouts repeat units.",
    related: ["KPI drilldown", "Usage forecast", "UIArc Select"],
  },
  () => <MetricExplorerBlock />
);