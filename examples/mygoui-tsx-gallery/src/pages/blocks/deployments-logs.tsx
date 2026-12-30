import { DeploymentsLogsBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Browse deployments, filter failed releases and inspect monospace build logs.",
    code: "import { DeploymentsLogsBlock } from \"mygoui-tsx\";\n\n<DeploymentsLogsBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "filter / selection", type: "internal signals", defaultValue: "All / v2.8.1", description: "Filter to failed deployments and select a row to view logs." },
    ],
    keyboard: [
    { keys: "Enter / Space", description: "Select a deployment row." },
    { keys: "Arrow keys", description: "Move across the All / Failed filter." },
    ],
    accessibility: "Deployment rows are named buttons; log lines are plain readable text with semantic added/removed colors plus +/− markers.",
    related: ["Release readiness", "Code review", "UIArc Toggle group"],
  },
  () => <DeploymentsLogsBlock />
);