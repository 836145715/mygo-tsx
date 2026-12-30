import { MarketTerminalScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Simulated market terminal with watchlist, chart ranges and a simulated buy ticket.",
    code: "import { MarketTerminalScreen } from \"mygoui-tsx\";\n\n<MarketTerminalScreen />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "symbol / range", type: "internal signals", defaultValue: "NVDA / 1D", description: "Select a watchlist row, switch range and simulate a buy order." },
    ],
    keyboard: [
    { keys: "Enter / Space", description: "Select a watchlist symbol or run the simulated order." },
    { keys: "Arrow keys", description: "Switch chart range." },
    ],
    accessibility: "Watchlist rows are named buttons; numeric fields are labelled; simulated-order feedback is shown as text.",
    related: ["Metrics dashboard", "Invoice studio", "UIArc Number Field"],
  },
  () => <MarketTerminalScreen />
);