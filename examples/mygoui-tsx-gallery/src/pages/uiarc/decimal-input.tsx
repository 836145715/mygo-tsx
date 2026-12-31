import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcDecimalInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Exact string-backed decimal and currency input with prefix/suffix slots and zero floating-point drift.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDecimalInput } from "mygoui-tsx";',
    "",
    'const price = signal("49.50");',
    "",
    "<UIArcDecimalInput",
    '  label="Monthly budget" value={price} min="0.00" max="10000.00" step="1.00" prefix="$"',
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string | number> / string", defaultValue: '""', description: "Exact decimal string value." },
    { name: "min / max / step", type: "Reactive<string | number>", defaultValue: "— / 0.01", description: "Exact string bounds and step scale." },
    { name: "prefix / suffix", type: "Reactive<string> | string", defaultValue: "—", description: "Currency symbol or unit suffix." },
    { name: "decimals / precision", type: "number", defaultValue: "step decimals", description: "Fixed decimal scale." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Step exact decimal value." },
  ],
  accessibility: "The bounded number editor uses named Decrease/Increase steppers and a labelled textbox.",
  related: ["Number input", "Scrub input", "Text input"],
}, (_props: ControlPreviewProps): unknown => {
  const budget = signal("49.50");
  const tax = signal("8.25");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
        <UIArcDecimalInput
          label="Monthly budget"
          value={budget}
          min="0.00"
          max="10000.00"
          step="1.00"
          prefix="$"
        />
        <UIArcDecimalInput
          label="Tax rate"
          value={tax}
          min="0.00"
          max="30.00"
          step="0.25"
          suffix="%"
        />
      </Row>
    </Column>
  );
});
