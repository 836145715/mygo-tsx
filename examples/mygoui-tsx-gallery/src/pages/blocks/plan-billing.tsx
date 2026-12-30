import { PlanBillingBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Monthly/Annual AnimatedCounter pricing cards, quota UsageMeters, and recent invoices DataTable.",
    keywords: "plan billing pricing animatedcounter usagemeter invoices commerce",
    whenToUse: [
      "Present transparent self-serve plan selection alongside real-time quota consumption and downloadable invoice history.",
    ],
    code: `kit.SegmentedControl(billingCycle, kit.Choices{Items: []kit.Choice{{Label: "Monthly"}, {Label: "Annual (Save 20%)"}}})
kit.AnimatedCounter(priceVal, kit.AnimatedCounterOptions{Prefix: "$"})
kit.UsageMeter(19.0, kit.UsageMeterOptions{Label: "Active seats", Max: 25, Unit: "seats"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across cadence control, plan cards, invoice receipts and dialog fields." },
      { keys: "Enter / Space", description: "Switch plan, open invoice receipt or billing details, and confirm dialogs." },
      { keys: "Esc", description: "Close the receipt or billing details dialog." },
    ],
    accessibility: "Plan cards announce the current plan state, quota meters expose role=meter, and invoice rows are named grid cells with receipt buttons.",
    related: ["Pricing calculator", "Usage forecast", "Invoice studio"],
  },
  () => <PlanBillingBlock />
);
