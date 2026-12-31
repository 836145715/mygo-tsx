import { AiWorkbenchScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Three-pane AI engineering studio with per-thread Sessions, Two-Lane AIChatThread, code artifacts, and real Tool trace / Token budget.",
    keywords: "ai workbench assistant aichatthread usesession chatthread jsonviewer usagemeter markdown codeblock trace",
    whenToUse: [
      "Deliver desktop AI engineering workflows combining multi-session chat, structured tool traces, and token budget observability.",
    ],
    code: `chat := ai.UseSession(threadSession, ai.WithStateSignal(persistedSnap))
kit.Scaffold(kit.ScaffoldOptions{
\tEmbedded:          true,
\tFullWidthTitleBar: true,
\tSidebarWidth:      ui.NewSignal[float32](190),
\tSidebar:           func() { kit.SidebarWith(threadID, "AI sessions", kit.SidebarOptions{Borderless: true}, threadsFn) },
\tTitleBar:          kit.TitleBarOptions{Embedded: true, Title: "AI Workbench", Trailing: modelSelectFn},
\tContent:           func() { kit.AIChatThread(chat, kit.AIChatOptions{Height: 292, OnSend: sendFn}) },
})`,
    api: [],
    keyboard: [],
    accessibility: "AI Workbench with session sidebar/search, model select, two-lane conversation, prompt suggestions, context Markdown, code/diff artifact, patch approval, tool trace/token budget inspector and rename dialog.",
    related: ["AI Copilot panel", "Prompt studio", "UIArc JSON viewer"],
  },
  () => <AiWorkbenchScreen />
);
