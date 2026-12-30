import { AiCopilotPanelBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Embed a contextual assistant with suggestions, conversation history and prompt input.",
    code: "import { AiCopilotPanelBlock } from \"mygoui-tsx\";\n\n<AiCopilotPanelBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "messages", type: "internal signal", defaultValue: "2 seeded turns", description: "Sending appends a deterministic preview reply." },
    ],
    keyboard: [
    { keys: "Enter / Space", description: "Activate a suggestion or Send." },
    { keys: "Tab", description: "Move to the prompt input and suggestions." },
    ],
    accessibility: "Bubbles are readable text; the prompt input is named and suggestion buttons carry their visible label.",
    related: ["Prompt studio", "AI Workbench", "UIArc Input"],
  },
  () => <AiCopilotPanelBlock />
);