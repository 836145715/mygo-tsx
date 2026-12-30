import { TeamDirectoryScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Team directory with search, department filter, people grid and profile detail panel.",
    code: "import { TeamDirectoryScreen } from \"mygoui-tsx\";\n\n<TeamDirectoryScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "query / department", type: "internal signals", defaultValue: "All / 6 people", description: "Filter people and select a profile card." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Focus and select a person card or action." },
    { keys: "Arrow keys", description: "Move across department filters." },
    ],
    accessibility: "Person cards are named buttons with avatar initials; status badges include text; detail labels are key/value text.",
    related: ["Team & access", "Account health", "UIArc Avatar"],
  },
  () => <TeamDirectoryScreen />
);