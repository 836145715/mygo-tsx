import { PricingCalculatorBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Estimate monthly plan pricing from plan tier and seat count with trial activation.",
    code: "import { PricingCalculatorBlock } from \"mygoui-tsx\";\n\n<PricingCalculatorBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "plan / seats", type: "internal signals", defaultValue: "Scale / 14", description: "Choose a plan and adjust seats; totals update reactively." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move plan focus and adjust seat slider." },
    { keys: "Home / End", description: "Jump seats to minimum or maximum." },
    ],
    accessibility: "The plan tray is a named group and the seat slider exposes range and formatted value; the total is text.",
    related: ["Plan & billing", "Invoice studio", "UIArc Slider"],
  },
  () => <PricingCalculatorBlock />
);