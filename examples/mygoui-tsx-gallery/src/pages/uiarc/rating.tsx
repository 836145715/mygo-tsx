import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcRating } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Crisp 24px vector star rating with hover preview, keyboard stepping, and amber fill.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcRating } from "mygoui-tsx";',
    "",
    "const score = signal(4);",
    "",
    '<UIArcRating label="Product rating" value={score} max={5} />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "0", description: "Selected star count (0..maximum)." },
    { name: "max", type: "Reactive<number>", defaultValue: "5", description: "Total stars rendered (typically 5)." },
    { name: "allowClear", type: "boolean", defaultValue: "false", description: "Activating the current value clears it to 0." },
    { name: "readOnly", type: "boolean", defaultValue: "false", description: "Displays the rating without allowing edits." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Decrease or increase star rating." },
    { keys: "Home / End", description: "Clear the rating or set it to maximum." },
  ],
  accessibility: "One focusable role=slider row carries the label, range, value and step; star cells are pointer-hit visuals only.",
  related: ["Slider", "Radio cards", "Meter"],
}, (_props: ControlPreviewProps): unknown => {
  const rating = signal(4);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <UIArcRating label="Product rating" value={rating} max={5} allowClear />
        <Text style={{ fontSize: 14, fontFeatures: "tnum" }}>
          {() => rating.get() + " / 5"}
        </Text>
      </Row>
    </Column>
  );
});
