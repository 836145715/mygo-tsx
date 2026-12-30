import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcDecimalInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Edit a decimal number with fixed precision steppers.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDecimalInput } from "mygoui-tsx";',
    "",
    "const price = signal(1.5);",
    "",
    "<UIArcDecimalInput",
    '  label="Price"',
    "  value={price}",
    "  step={0.25} decimals={2} min={0} max={10}",
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Current decimal value." },
    { name: "decimals", type: "number", defaultValue: "2", description: "Fixed decimal places used for display and rounding." },
    { name: "step / min / max", type: "Reactive<number>", defaultValue: "0.01 / unbounded", description: "Stepper increment and bounds." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused Decrease or Increase button." },
    { keys: "Tab", description: "Move between steppers and the decimal editor." },
  ],
  accessibility: "The bounded number editor uses named Decrease/Increase steppers and a labelled textbox.",
  related: ["Number input (UIArc)", "Scrub input (UIArc)", "Input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const price = signal(1.5);
  return (
    <Column style={{ w: "fill", maxW: 280, gap: 10, align: "start" }}>
      <UIArcDecimalInput
        label="Price"
        value={price}
        min={0}
        max={10}
        step={0.25}
        decimals={2}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset price"
          text="Reset price"
          variant="ghost"
          size="small"
          onClick={() => price.set(1.5)}
        />
        <Text style={stateStyle}>{() => "price: " + price.get().toFixed(2)}</Text>
      </Row>
    </Column>
  );
});
