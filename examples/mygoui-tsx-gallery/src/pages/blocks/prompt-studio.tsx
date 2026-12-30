import { PromptStudioBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Compose prompt templates with model choice, temperature slider and local preview output.",
    code: "import { PromptStudioBlock } from \"mygoui-tsx\";\n\n<PromptStudioBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "template / prompt", type: "internal signals", defaultValue: "Release notes", description: "Choosing a template loads its default system prompt." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Adjust temperature slider." },
    { keys: "Enter / Space", description: "Run preview or pick a template." },
    ],
    accessibility: "Multiline prompt has a visible label; selects and slider are named; preview output is text with a status caption.",
    related: ["AI Copilot panel", "AI Workbench", "UIArc Input"],
  },
  () => <PromptStudioBlock />
);