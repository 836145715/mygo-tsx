import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcRangeSlider, UIArcSlider, UIArcStepper } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Drag a thumb along a track, pick an interval, or step a compact numeric control.",
  code: [
    "const volume = signal(65);",
    "const low = signal(25), high = signal(75);",
    "",
    "<UIArcSlider label=\"Volume\" value={volume} min={0} max={100} step={1} />",
    "<UIArcRangeSlider label=\"Price range\" low={low} high={high} min={0} max={100} step={1} />",
    "<UIArcStepper label=\"Volume stepper\" value={volume} min={0} max={100} step={5} />",
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "min / 0", description: "Tracks the current value." },
    { name: "min / max", type: "number", defaultValue: "0 / 100", description: "Inclusive range bounds." },
    { name: "step", type: "number", defaultValue: "0", description: "Step increment; 0 uses range/100 for keyboard steps." },
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Track axis." },
    { name: "low / high", type: "Reactive<number>", defaultValue: "min / max", description: "RangeSlider interval endpoints." },
    { name: "format", type: "(value: number) => string", defaultValue: "String(value)", description: "Formats the accessible value text." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible slider name." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Adjust the active thumb by one step." },
    { keys: "Page Up / Page Down", description: "Adjust by a larger step." },
    { keys: "Home / End", description: "Move the active thumb to the minimum or maximum." },
  ],
  accessibility: "Sliders expose role=slider with a name, range and step; the compact Stepper names Decrease/Increase cells.",
  related: ["Number input", "Rating", "Meter"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);
  const low = signal(25);
  const high = signal(75);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcSlider
        label="Volume"
        value={signals.sliderVolume}
        min={0}
        max={100}
        step={1}
        format={(v: number) => Math.round(v) + "%"}
      />
      <Text style={stateStyle}>
        {() => "volume: " + Math.round(signals.sliderVolume.get()) + "%"}
      </Text>
      <UIArcRangeSlider
        label="Price range"
        low={low}
        high={high}
        min={0}
        max={100}
        step={1}
      />
      <Text style={stateStyle}>
        {() => "range: $" + Math.round(low.get()) + "–$" + Math.round(high.get())}
      </Text>
      <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween", gap: 12, w: "fill" }}>
        <Text style={stateStyle}>Volume stepper</Text>
        <UIArcStepper
          label="Volume stepper"
          value={signals.sliderVolume}
          min={0}
          max={100}
          step={5}
        />
      </Row>
    </Column>
  );
});
