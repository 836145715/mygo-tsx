import { NotificationMatrixBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Event-by-channel permission grid with bulk column toggles, per-row muting, and dirty-state save bar with Undo.",
    keywords: "notification matrix preferences permissions channels slack email webhook",
    whenToUse: [
      "Present granular event-to-channel routing permissions with bulk column toggling and explicit save/discard controls.",
    ],
    code: `kit.Button("Mute non-critical", kit.ButtonOptions{Variant: kit.Secondary, Size: kit.Small})
galleryDirtyBar(dirtyCfg)`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across category select, bulk buttons, channel header toggles and matrix cells." },
      { keys: "Enter / Space", description: "Toggle a channel checkbox, column or row mute state." },
      { keys: "Arrow keys", description: "Change event category option in the select." },
    ],
    accessibility: "Matrix cells are named checkboxes with channel index, header buttons announce bulk toggles, and the dirty save bar reports sync state.",
    related: ["Workspace settings", "Command & notifications", "UIArc Dialog"],
  },
  () => <NotificationMatrixBlock />
);
