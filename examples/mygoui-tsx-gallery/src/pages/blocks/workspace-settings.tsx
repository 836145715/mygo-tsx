import { WorkspaceSettingsBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Edit workspace identity, locale and security preferences with save and reset actions.",
    code: "import { WorkspaceSettingsBlock } from \"mygoui-tsx\";\n\n<WorkspaceSettingsBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "preferences", type: "internal signals", defaultValue: "Acme Studio", description: "Text fields and switches edit controlled signals." },
    ],
    keyboard: [
    { keys: "Tab", description: "Move between inputs, select trigger, switches and buttons." },
    { keys: "Enter / Space", description: "Toggle switches and activate actions." },
    ],
    accessibility: "Each field renders a visible label, selects are named comboboxes and switches expose checked state.",
    related: ["Team & access", "Desktop settings", "UIArc Switch"],
  },
  () => <WorkspaceSettingsBlock />
);