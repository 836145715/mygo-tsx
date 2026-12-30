import { AiWorkbenchScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Multi-thread AI workbench with thread list, model select, conversation history and composer.",
    code: "import { AiWorkbenchScreen } from \"mygoui-tsx\";\n\n<AiWorkbenchScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "threads / model", type: "internal signals", defaultValue: "2 threads / Balanced", description: "Create chats, switch threads and send deterministic preview replies." },
    ],
    keyboard: [
    { keys: "Tab / Enter", description: "Select threads, New chat, model select and Run." },
    { keys: "Space", description: "Activate focused buttons." },
    ],
    accessibility: "Threads are named buttons; message bubbles include role text; composer is labelled and model select is a named combobox.",
    related: ["AI Copilot panel", "Prompt studio", "UIArc Select"],
  },
  () => <AiWorkbenchScreen />
);