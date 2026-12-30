import { AuthOnboardingBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Step through account creation and workspace setup with validation and completion summary.",
    code: "import { AuthOnboardingBlock } from \"mygoui-tsx\";\n\n<AuthOnboardingBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "step", type: "internal signal", defaultValue: "1", description: "Account → Workspace → Done with validation errors." },
    ],
    keyboard: [
    { keys: "Tab", description: "Move through email, password, select and buttons." },
    { keys: "Enter", description: "Submit inputs or activate Continue." },
    ],
    accessibility: "Steps are shown as text badges; validation errors use role=alert and password input supports reveal toggle.",
    related: ["Team & access", "Workspace settings", "UIArc Password Field"],
  },
  () => <AuthOnboardingBlock />
);