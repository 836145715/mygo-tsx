import { AiCopilotPanelBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Model and mode switcher, starter prompt chips, Two-Lane AIChatThread with tool approval gates, and DiffViewer + CodeBlock context.",
    keywords: "ai copilot aichatthread chatthread markdownview codeblock diffviewer approval prompt",
    whenToUse: [
      "Embed an interactive developer assistant with human-in-the-loop tool approvals, structured code diffs, and one-click diagnostic prompts.",
    ],
    code: `chat := ai.UseChat(transport, ai.SessionOptions{Model: model.Peek(), Tools: []ai.Tool{patchTool}})
kit.AIChatThread(chat, kit.AIChatOptions{Height: 268, OnSend: sendPrompt})
kit.DiffViewer(baseCode, candidateCode, kit.DiffViewerOptions{Filename: "health.go"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across model select, mode control, prompt chips, message composer and approval buttons." },
      { keys: "Enter / Space", description: "Send a prompt, pick a starter chip, or approve/reject the proposed patch." },
      { keys: "Arrow keys", description: "Change model option or copilot mode." },
    ],
    accessibility: "The chat thread is a named log with author-labelled messages, tool approval actions are buttons, and the context artifact renders markdown and a named diff viewer.",
    related: ["Prompt studio", "Code review", "UIArc Chat thread"],
  },
  () => <AiCopilotPanelBlock />
);
