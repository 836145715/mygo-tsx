import { PlanBillingBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Summarize the current subscription, usage limits and plan changes in a modal flow.",
    code: "import { PlanBillingBlock } from \"mygoui-tsx\";\n\n<PlanBillingBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "Change plan dialog", type: "UIArcDialog + RadioGroup", defaultValue: "closed", description: "Open the dialog, choose a plan and apply it." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move selection within the plan radio group." },
    { keys: "Esc", description: "Close the plan dialog via the native layer." },
    ],
    accessibility: "The dialog traps focus while open and returns focus to the trigger; plan options are a named radio group.",
    related: ["Pricing calculator", "Invoice studio", "UIArc Dialog"],
  },
  () => <PlanBillingBlock />
);