import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcNumberField } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Unified stepper capsule with tabular-nums centered readout and concentric minus/plus buttons.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcNumberField } from "mygoui-tsx";',
    "",
    "const workers = signal(8);",
    "",
    '<UIArcNumberField label="Replicas" value={workers} min={1} max={64} step={1} />',
    '<UIArcNumberField label="Timeout" defaultValue={30} min={5} max={120} step={5} suffix="s" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Current bounded number." },
    { name: "min / max / step", type: "Reactive<number>", defaultValue: "unbounded / 1", description: "Range bounds and increment." },
    { name: "prefix / suffix", type: "string", defaultValue: "—", description: "Optional unit label rendered inside the capsule." },
    { name: "format", type: "(value: number) => string", defaultValue: "String", description: "Formats the visible number text." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Increment or decrement by Step." },
  ],
  accessibility: "The group is named by the label; stepper buttons are labelled Decrease/Increase and the editor is a textbox.",
  related: ["Slider", "Decimal input", "Scrub input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const replicas = signal(8);
    const timeout = signal(30);
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
          <UIArcNumberField
            label="Replicas"
            value={replicas}
            min={1}
            max={64}
            step={1}
          />
          <UIArcNumberField
            label="Timeout"
            value={timeout}
            min={5}
            max={120}
            step={5}
            suffix="s"
          />
        </Row>
      </Column>
    );
  }

  const quantity = signal(2);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcNumberField
        label="Quantity"
        value={quantity}
        min={0}
        max={5}
        step={1}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset quantity"
          text="Reset quantity"
          variant="ghost"
          size="small"
          onClick={() => quantity.set(2)}
        />
        <Text style={stateStyle}>{() => "quantity: " + quantity.get()}</Text>
      </Row>
    </Column>
  );
});
