import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcRangeSlider, UIArcSlider, UIArcStepper } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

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
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "min / 0", description: "Tracks the current value." },
    { name: "min / max", type: "number", defaultValue: "0 / 100", description: "Inclusive range bounds." },
    { name: "step", type: "number", defaultValue: "0", description: "Step increment; 0 uses range/100 for keyboard steps." },
    { name: "low / high", type: "Reactive<number>", defaultValue: "min / max", description: "RangeSlider interval endpoints." },
    { name: "format", type: "(value: number) => string", defaultValue: "String(value)", description: "Formats the accessible value text." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible slider name." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Adjust the value by one step." },
    { keys: "Home / End", description: "Jump to the minimum or maximum." },
  ],
  accessibility: "Sliders expose role=slider with a name, range and step; the compact Stepper names Decrease/Increase cells.",
  related: ["Number input", "Rating", "Meter"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const volume = signal(64);
    const low = signal(25);
    const high = signal(75);
    const fmt = (v: number) => Math.round(v) + "%";
    return (
      <Column style={{ w: "fill", gap: 12, align: "start" }}>
        <UIArcSlider
          label="Master volume"
          value={volume}
          min={0}
          max={100}
          step={1}
          style={{ w: "fill" }}
          format={fmt}
        />
        <UIArcRangeSlider
          label="Price range"
          low={low}
          high={high}
          min={0}
          max={100}
          step={1}
          style={{ w: "fill" }}
        />
        <Row
          style={{
            direction: "horizontal",
            align: "center",
            justify: "spaceBetween",
            gap: 12,
            w: "fill",
          }}
        >
          <Text style={stateStyle}>
            {() =>
              "Volume: " +
              Math.round(volume.get()) +
              "% · Range: $" +
              Math.round(low.get()) +
              "–$" +
              Math.round(high.get())
            }
          </Text>
          <UIArcStepper
            label="Volume stepper"
            value={volume}
            min={0}
            max={100}
            step={5}
          />
        </Row>
      </Column>
    );
  }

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
    </Column>
  );
});
