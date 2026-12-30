import { DesktopShellInspectorBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Preview desktop window chrome with toolbar tabs and a collapsible property inspector.",
    code: "import { DesktopShellInspectorBlock } from \"mygoui-tsx\";\n\n<DesktopShellInspectorBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "tab / inspector", type: "internal signals", defaultValue: "Inspector / open", description: "Switch Canvas, Inspector and Console tabs; hide/show the panel." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across shell tabs." },
    { keys: "Enter / Space", description: "Activate tabs and inspector toggle." },
    ],
    accessibility: "Window chrome uses a descriptive title; tabs are a named toggle group and property rows are key/value text pairs.",
    related: ["Command & notifications", "Desktop settings", "UIArc Toggle group"],
  },
  () => <DesktopShellInspectorBlock />
);