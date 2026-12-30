import { NotificationMatrixBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Configure per-event notification channels in a compact checkbox matrix.",
    code: "import { NotificationMatrixBlock } from \"mygoui-tsx\";\n\n<NotificationMatrixBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "channel matrix", type: "internal signals", defaultValue: "email / push / slack", description: "Each cell is a controlled checkbox with a unique accessible label." },
    ],
    keyboard: [
    { keys: "Tab", description: "Move between matrix checkboxes." },
    { keys: "Space / Enter", description: "Toggle the focused notification channel." },
    ],
    accessibility: "Every checkbox is labelled with event plus channel; compact windows abbreviate headers but keep full accessible names.",
    related: ["Workspace settings", "Command & notifications", "UIArc Checkbox"],
  },
  () => <NotificationMatrixBlock />
);