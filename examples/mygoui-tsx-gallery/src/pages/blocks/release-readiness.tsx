import { ReleaseReadinessBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Pre-flight deployment checklist with gate status badges, blocker inspection, re-run remediation, and guarded ship dialog.",
    keywords: "release readiness checklist gates blocker deploy progress dialog",
    whenToUse: [
      "Enforce automated and manual release checks before unlocking production deployment sign-off.",
    ],
    code: `kit.ProgressWith(completionPct, kit.ProgressOptions{Label: "Gate completion", ShowValue: true})
kit.Dialog(shipDialogOpen, kit.ModalOptions{Title: "Confirm production release"}, formFn)`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across release select, progress, gate controls and ship dialog." },
      { keys: "Enter / Space", description: "Inspect a gate, approve or re-run a blocker, and confirm shipping." },
      { keys: "Esc", description: "Close the ship confirmation dialog." },
    ],
    accessibility: "Gate completion is a progressbar, gate statuses use semantic pill badges, the detail panel reads the active gate, and the ship dialog is named.",
    related: ["Uptime status", "Code review", "UIArc Progress"],
  },
  () => <ReleaseReadinessBlock />
);
