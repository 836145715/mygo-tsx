import { CommandNotificationsBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Search a command palette, run commands and review the inline notification tray.",
    code: "import { CommandNotificationsBlock } from \"mygoui-tsx\";\n\n<CommandNotificationsBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "query / notices", type: "internal signals", defaultValue: "2 notices", description: "Filtering narrows commands; Run appends a new notification." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Move to the search input, command rows and Run command." },
    { keys: "Space", description: "Activate focused buttons." },
    ],
    accessibility: "Search input is labelled; command rows are named buttons with Kbd hints; notification list is plain readable text with tones.",
    related: ["Desktop shell & inspector", "AI Copilot panel", "Kbd"],
  },
  () => <CommandNotificationsBlock />
);