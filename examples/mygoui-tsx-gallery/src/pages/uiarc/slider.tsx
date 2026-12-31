import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { TypeScale, UIArcRangeSlider, UIArcSlider, UIArcStepper, themedTokens } from "mygoui-tsx";
import { defineControlPage } from "../controls/types";

export default defineControlPage({
  summary: "Custom-drawn 6px tracks, 22px circular thumbs with 3-layer ring shadows, RangeSlider, and Stepper.",
  code: [
    'const volume = signal(64);',
    "const low = signal(25), high = signal(75);",
    "",
    '<UIArcSlider label="Master volume" value={volume} min={0} max={100} step={1} />',
    '<UIArcRangeSlider label="Price range" low={low} high={high} min={0} max={100} step={1} />',
    '<UIArcStepper label="Volume stepper" value={volume} min={0} max={100} step={5} />',
  ].join("\n"),
  whenToUse: ["Choose a continuous value or a bounded interval with the pointer or keyboard."],
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "min / 0", description: "Current single-thumb slider or stepper value." },
    { name: "low / high", type: "Reactive<number>", defaultValue: "min / max", description: "RangeSlider interval endpoints." },
    { name: "min / max", type: "number", defaultValue: "0 / 100", description: "Inclusive range bounds." },
    { name: "step", type: "number", defaultValue: "0", description: "Step increment for sliders; 0 uses range/100 for arrow keys." },
    { name: "sliderAppearance", type: "Reactive<SliderAppearance>", defaultValue: "UIArc theme", description: "Overrides native painting on the single-thumb Slider." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Adjust the value by one step." },
    { keys: "Home / End", description: "Jump to the minimum or maximum." },
  ],
  accessibility: "Sliders expose a name, range, and step. The compact Stepper names its Decrease and Increase buttons.",
  related: ["Number input", "Rating", "Meter"],
}, ({ app }) => {
  const volume = signal(64);
  const low = signal(25);
  const high = signal(75);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcSlider label="Master volume" value={volume} min={0} max={100} step={1}
        format={(v) => Math.round(v) + "%"} />
      <UIArcRangeSlider label="Price range" low={low} high={high} min={0} max={100} step={1} />
      <Row style={{ align: "center", justify: "spaceBetween", gap: 12, w: "fill" }}>
        <Text style={() => ({ fg: themedTokens(app).foreground, fontSize: TypeScale.xs, fontFeatures: "tnum" })}>
          {() => `Volume: ${Math.round(volume.get())}% · Range: $${Math.round(low.get())}–$${Math.round(high.get())}`}
        </Text>
        <UIArcStepper label="Volume stepper" value={volume} min={0} max={100} step={5} />
      </Row>
    </Column>
  );
});
