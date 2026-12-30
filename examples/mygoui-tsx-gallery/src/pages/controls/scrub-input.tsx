import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcScrubInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Adjust a bounded number by typing, dragging the grip, or arrow keys.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcScrubInput } from "mygoui-tsx";',
    "",
    "const opacity = signal(40);",
    "",
    "<UIArcScrubInput",
    '  label="Opacity"',
    "  value={opacity}",
    "  min={0} max={100} step={1}",
    '  format={(v) => Math.round(v) + "%"}',
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Current numeric value." },
    { name: "min / max / step", type: "Reactive<number>", defaultValue: "unbounded / 1", description: "Range bounds and increment." },
    { name: "precision", type: "number", defaultValue: "step decimals", description: "Round adjusted values to this many digits." },
    { name: "format", type: "(value: number) => string", defaultValue: "String", description: "Formats the visible number text." },
    { name: "gripLabel", type: "Reactive<string>", defaultValue: '"Scrub value"', description: "Accessible name for the scrub grip." },
  ],
  keyboard: [
    { keys: "Arrow Left / Right", description: "Decrement or increment the focused scrub grip." },
    { keys: "Home / End", description: "Jump to the minimum or maximum on the grip." },
    { keys: "Enter", description: "Submit direct text entry in the editor." },
  ],
  accessibility: "The field is a textbox with a named scrub grip (role=slider); both expose the same numeric value.",
  related: ["Number input (UIArc)", "Decimal input (UIArc)", "Slider"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const opacity = signal(40);
  return (
    <Column style={{ w: "fill", maxW: 280, gap: 10, align: "start" }}>
      <UIArcScrubInput
        label="Opacity"
        gripLabel="Scrub opacity"
        value={opacity}
        min={0}
        max={100}
        step={1}
        format={(v) => Math.round(v) + "%"}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset opacity"
          text="Reset opacity"
          variant="ghost"
          size="small"
          onClick={() => opacity.set(40)}
        />
        <Text style={stateStyle}>{() => "opacity: " + Math.round(opacity.get()) + "%"}</Text>
      </Row>
    </Column>
  );
});
