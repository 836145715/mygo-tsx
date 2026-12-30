import { UptimeStatusBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Monitor thirty-day service health with per-region history segments and active incident views.",
    code: "import { UptimeStatusBlock } from \"mygoui-tsx\";\n\n<UptimeStatusBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "view", type: "internal signal", defaultValue: "Checks", description: "Switches between service checks and active incidents." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across Checks / Incidents." },
    { keys: "Enter / Space", description: "Switch the uptime view." },
    ],
    accessibility: "Service rows expose names, regions and status badges as text; the view toggle is a named group.",
    related: ["Metric explorer", "Release readiness", "UIArc Badge"],
  },
  () => <UptimeStatusBlock />
);