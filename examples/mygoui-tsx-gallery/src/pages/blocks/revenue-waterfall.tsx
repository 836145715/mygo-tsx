import { RevenueWaterfallBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Break recurring revenue into new business, expansion, churn and net totals per period.",
    code: "import { RevenueWaterfallBlock } from \"mygoui-tsx\";\n\n<RevenueWaterfallBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "period", type: "internal signal", defaultValue: "Monthly", description: "Switch between monthly MRR and quarterly ARR figures." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Move focus across Monthly / Quarterly." },
    { keys: "Enter / Space", description: "Switch the waterfall period." },
    ],
    accessibility: "Each contribution bar has a visible label and numeric readout; loss/gain states also use text badges.",
    related: ["Usage forecast", "Plan & billing", "Metrics dashboard"],
  },
  () => <RevenueWaterfallBlock />
);