import { PricingCalculatorBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Interactive seat and event-volume sliders, add-on switches, live AnimatedCounter tier pricing, and quote confirmation dialog.",
    keywords: "pricing calculator slider seats usage animatedcounter billing quote",
    whenToUse: [
      "Help prospective teams model monthly or annual costs from usage sliders and compliance add-ons before checkout.",
    ],
    code: `kit.Slider(seats, kit.NumberOptions{Label: "Team seats", Min: 1, Max: 120, Step: 1})
kit.AnimatedCounter(monthlyCost, kit.AnimatedCounterOptions{Prefix: "$"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across cadence control, sliders, add-on switches and tier buttons." },
      { keys: "Arrow keys", description: "Adjust the team seats and monthly events sliders." },
      { keys: "Enter / Space", description: "Toggle add-ons, choose a tier, or confirm the quote." },
      { keys: "Esc", description: "Close the quote summary dialog." },
    ],
    accessibility: "Sliders expose role=slider with current values, add-ons are named switches, tier cards announce Recommended state, and the quote dialog is labelled.",
    related: ["Plan & billing", "Usage forecast", "Slider"],
  },
  () => <PricingCalculatorBlock />
);
