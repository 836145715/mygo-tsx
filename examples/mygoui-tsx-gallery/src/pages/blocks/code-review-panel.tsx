import { CodeReviewPanelBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Review a pull request diff, approve or request changes and append review comments.",
    code: "import { CodeReviewPanelBlock } from \"mygoui-tsx\";\n\n<CodeReviewPanelBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "decision / comments", type: "internal signals", defaultValue: "Review pending", description: "Actions update decision badge; comment field appends a comment." },
    ],
    keyboard: [
    { keys: "Tab", description: "Move between diff actions, comment input and Add comment." },
    { keys: "Enter / Space", description: "Activate Approve, Request changes or Add comment." },
    ],
    accessibility: "Diff lines are readable monospace text with +/− prefixes; decision status uses badge text and comment list is labelled.",
    related: ["Deployments & logs", "Release readiness", "UIArc Field"],
  },
  () => <CodeReviewPanelBlock />
);