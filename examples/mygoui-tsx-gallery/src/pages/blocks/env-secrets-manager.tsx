import { EnvSecretsManagerBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Scoped Dev/Staging/Prod secret table with masked reveal, clipboard copy, Undo delete, and bulk .env paste importer.",
    keywords: "environment variables secrets dotenv mask copy table dialog",
    whenToUse: [
      "Manage per-environment runtime configuration secrets safely with masked display and bulk .env onboarding.",
    ],
    code: `kit.SegmentedControl(envTab, kit.Choices{Items: []kit.Choice{{Label: "Development"}, {Label: "Staging"}, {Label: "Production"}}})
kit.CopyButton("Copy", valFn, kit.CopyOptions{NotifyToast: true})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across environment control, search, table cells and dialog fields." },
      { keys: "Arrow keys", description: "Move within the environment control and table cells." },
      { keys: "Enter / Space", description: "Toggle value reveal, copy or delete a variable, or submit dialogs." },
      { keys: "Esc", description: "Close the add variable or import dialog." },
    ],
    accessibility: "Secrets render masked until toggled, keys and values are named table cells, copy and delete actions name their target key, and dialogs include inline validation errors.",
    related: ["API keys & webhooks", "Workspace settings", "Data table"],
  },
  () => <EnvSecretsManagerBlock />
);
