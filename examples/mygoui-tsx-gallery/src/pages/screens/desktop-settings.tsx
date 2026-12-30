import { DesktopSettingsScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Desktop settings app with section nav, general/appearance/notifications/shortcuts panels and reset.",
    code: "import { DesktopSettingsScreen } from \"mygoui-tsx\";\n\n<DesktopSettingsScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "section", type: "internal signal", defaultValue: "General", description: "Switch settings sections; save or reset preferences." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Navigate sections, controls and actions." },
    { keys: "Arrow keys", description: "Adjust scale slider or theme radio group." },
    ],
    accessibility: "Section rows are named buttons; fields, selects, switches, radio group and slider all carry names and visible headings.",
    related: ["Workspace settings", "Desktop shell & inspector", "UIArc Switch"],
  },
  () => <DesktopSettingsScreen />
);