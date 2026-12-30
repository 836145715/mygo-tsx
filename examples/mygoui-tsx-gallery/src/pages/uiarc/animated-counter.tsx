import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcAnimatedCounter, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Highlight a live metric whose value and rail transition natively.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcAnimatedCounter } from "mygoui-tsx";',
    "",
    "const users = signal(1280);",
    "",
    '<UIArcAnimatedCounter value={users} min={0} max={2000} caption="Active users" trend="up" />',
  ].join("\n"),
  api: [
    { name: "value / min / max", type: "Reactive<number> / number", defaultValue: "0 / 0 / 100", description: "Metric value and rail span." },
    { name: "prefix / suffix / decimals", type: "string / number", defaultValue: "— / 0", description: "Number formatting options." },
    { name: "trend / tone / duration", type: '"up" | "down" | "flat" / FeedbackTone / number', defaultValue: "— / accent / 480", description: "Trend chip and native transition duration." },
  ],
  keyboard: [{ keys: "Tab", description: "Counters are read-only metric readouts." }],
  accessibility: "Caption and value are rendered as text; updates announce through normal reading order.",
  related: ["Progress & Meter", "Card & Surface", "Text reveal"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const value = signal(1280);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 12, align: "start" }}>
      <UIArcAnimatedCounter value={value} min={0} max={2000} caption="Active users" trend="up" suffix=" users" />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Increment" text="Increment" variant="secondary" size="small" onClick={() => value.update((v) => Math.min(2000, v + 120))} />
        <UIArcButton label="Reset counter" text="Reset counter" variant="ghost" size="small" onClick={() => value.set(1280)} />
        <Text style={stateStyle}>{() => "counter: " + value.get()}</Text>
      </Row>
    </Column>
  );
});
