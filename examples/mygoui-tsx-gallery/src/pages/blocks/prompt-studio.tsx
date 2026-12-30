import { PromptStudioBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Interactive prompt template editor with model/temperature controls, variable interpolation, v1/v2 DiffViewer, and UseChat streaming output.",
    keywords: "prompt studio ai usechat template variables diffviewer streaming temperature",
    whenToUse: [
      "Iterate on system and user prompt templates with live variable binding, version diffs, and streaming test runs.",
    ],
    code: `chat := ai.UseChat(transport, ai.SessionOptions{Params: map[string]any{"temperature": 0.3, "max_tokens": 1024}})
kit.Slider(temperature, kit.NumberOptions{Label: "Temperature", Min: 0, Max: 1, Step: 0.1})
ui.Text(chat.StreamingText().Get)`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across version tabs, temperature slider, max tokens, variables and output actions." },
      { keys: "Arrow keys", description: "Adjust temperature slider or max-token stepper." },
      { keys: "Enter / Space", description: "Run or stop the prompt stream, promote v2, or switch version tabs." },
    ],
    accessibility: "Sliders and number fields expose named values, the prompt textareas are labelled, variable interpolation updates the compiled prompt text, and stream output is readable text.",
    related: ["AI Copilot panel", "UIArc Diff viewer", "Slider"],
  },
  () => <PromptStudioBlock />
);
