import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcNumberField } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const numberFieldMeta: ControlMeta = {
  summary: "Edit a bounded number with stepper buttons.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcNumberField } from "mygoui-tsx";',
    "",
    "const quantity = signal(2);",
    "",
    "<UIArcNumberField",
    '  label="Quantity"',
    "  value={quantity}",
    "  min={0} max={5} step={1}",
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Current bounded number." },
    { name: "min / max / step", type: "Reactive<number>", defaultValue: "unbounded / 1", description: "Range bounds and increment." },
    { name: "precision", type: "number", defaultValue: "step decimals", description: "Round adjusted values to this many digits." },
    { name: "format", type: "(value: number) => string", defaultValue: "String", description: "Formats the visible number text." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused Decrease or Increase button." },
    { keys: "Tab", description: "Move between steppers and direct text entry." },
  ],
  accessibility: "The group is named by the label; stepper buttons are labelled Decrease/Increase and the editor is a textbox.",
  related: ["Slider", "Input", "Number input (UIArc)"],
};

export function NumberFieldPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const quantity = signal(2);
  return (
    <Column style={{ w: "fill", maxW: 260, gap: 10, align: "start" }}>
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
}
