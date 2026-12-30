import { ReleaseReadinessBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Track a release checklist with progress, gated publish action and readiness status.",
    code: "import { ReleaseReadinessBlock } from \"mygoui-tsx\";\n\n<ReleaseReadinessBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "checklist", type: "internal signals", defaultValue: "2 / 4 done", description: "Checking all items enables Publish release." },
    ],
    keyboard: [
    { keys: "Space / Enter", description: "Toggle checklist items." },
    { keys: "Tab", description: "Move to the publish and reset actions." },
    ],
    accessibility: "Checklist items are named checkboxes with descriptions; progress reports completion text and publish disables until ready.",
    related: ["Deployments & logs", "Code review", "UIArc Progress"],
  },
  () => <ReleaseReadinessBlock />
);