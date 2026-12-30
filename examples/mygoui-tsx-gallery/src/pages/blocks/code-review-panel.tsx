import { CodeReviewPanelBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Multi-file PR review panel with file tabs, Unified/Split DiffViewer, inline comment replies, thread resolution, and approval gate.",
    keywords: "code review diffviewer pr threads resolve approve comments",
    whenToUse: [
      "Review multi-file code diffs alongside inline discussion threads and resolution-gated approval controls.",
    ],
    code: `kit.DiffViewer(oldCode, newCode, kit.DiffViewerOptions{Filename: "router.go", LayoutSignal: diffLayout})
kit.ProgressWith(reviewedPct, kit.ProgressOptions{Label: "Files reviewed", ShowValue: true})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across file pills, layout control, diff viewer, threads and inline comment input." },
      { keys: "Enter / Space", description: "Select a file, toggle reviewed, resolve/reopen a thread, post a comment, or approve the PR." },
      { keys: "Arrow keys", description: "Move within file pills and diff layout control." },
    ],
    accessibility: "File pills are named radios with active state, the diff viewer is labelled per active file, review threads are grouped cards, and the approval button is disabled while unresolved threads remain.",
    related: ["AI Copilot panel", "Deployments & logs", "UIArc Diff viewer"],
  },
  () => <CodeReviewPanelBlock />
);
