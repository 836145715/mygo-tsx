import { UsageForecastBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Project metered usage against a growth assumption with horizon switching and forecast bars.",
    code: "import { UsageForecastBlock } from \"mygoui-tsx\";\n\n<UsageForecastBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "growth / horizon", type: "internal signals", defaultValue: "18% / 30d", description: "Drag the slider or switch horizon to update the projection." },
    ],
    keyboard: [
    { keys: "Arrow keys", description: "Adjust the growth assumption slider." },
    { keys: "Home / End", description: "Jump to minimum or maximum growth." },
    ],
    accessibility: "The growth slider is a named role=slider with min/max and formatted value; forecast totals are read as text.",
    related: ["Metric explorer", "Revenue waterfall", "UIArc Slider"],
  },
  () => <UsageForecastBlock />
);