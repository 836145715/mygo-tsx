import { DeploymentsLogsBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Environment deployment cards with Snippet commit refs, ConfirmMorph rollbacks, LogViewer, and DiffViewer tabs.",
    keywords: "deployments logs diffviewer logviewer confirmmorph snippet",
    whenToUse: [
      "Combine release status and guarded rollback controls with live-filterable log streams and config diffs.",
    ],
    code: `kit.ConfirmMorph("Rollback", rollbackFn, kit.ConfirmMorphOptions{Destructive: true})
kit.LogViewer(logs, kit.LogViewerOptions{MaxHeight: 220})
kit.DiffViewer(oldCfg, newCfg, kit.DiffViewerOptions{Filename: "deploy.yaml"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across deployment cards, rollback actions, tabs and log output." },
      { keys: "Enter / Space", description: "Select a deployment environment, copy a commit ref, roll back or redeploy." },
    ],
    accessibility: "Deployment cards are named radios with status pills, the inspector tabs expose selected state, and logs announce timestamp, level and message rows.",
    related: ["Release readiness", "Code review", "UIArc Log viewer"],
  },
  () => <DeploymentsLogsBlock />
);
