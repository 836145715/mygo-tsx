import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcGauge } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Display a single value against a range with a 270-degree arc, range labels and tone states.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcGauge } from "mygoui-tsx";',
    "",
    "const load = signal(72);",
    "",
    '<UIArcGauge value={load} min={0} max={100} label="CPU load" format={(v) => Math.round(v) + "%"} />',
  ].join("\n"),
  api: [
    { name: "value / min / max", type: "Reactive<number>", defaultValue: "required / 0 / 100", description: "Gauge value and range bounds." },
    { name: "size / stroke", type: "Reactive<number>", defaultValue: "180 / auto", description: "Gauge diameter and arc stroke thickness." },
    { name: "label / title / subtitle", type: "Reactive<string>", defaultValue: "Gauge / — / —", description: "Center caption, heading and accessible name." },
    { name: "tone / color", type: "FeedbackTone / Reactive<string>", defaultValue: "accent / —", description: "Semantic arc color state or explicit token/hex color." },
    { name: "format / unit", type: "function / string", defaultValue: "compact number / —", description: "Center value formatter and suffix." },
    { name: "showRange", type: "boolean", defaultValue: "true", description: "Show the min/max endpoint labels." },
  ],
  keyboard: [{ keys: "Tab", description: "Gauges expose role=meter; use the surrounding buttons to change the value." }],
  accessibility: "The gauge exposes role=meter named by label; the centered value, caption and range endpoints are visible text.",
  related: ["Sparkline", "Progress & Meter", "Progress circle & Spinner"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const value = signal(72);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 14, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 20, wrap: true }}>
        <UIArcGauge
          value={value}
          min={0}
          max={100}
          label="CPU load"
          title="Cluster CPU"
          format={(v) => Math.round(v) + "%"}
        />
        <UIArcGauge
          value={86}
          min={0}
          max={100}
          size={140}
          label="Cache hit rate"
          tone="success"
          format={(v) => Math.round(v) + "%"}
        />
      </Row>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        <UIArcButton
          label="Add load"
          text="Add load"
          variant="secondary"
          size="small"
          onClick={() => value.update((v) => Math.min(100, v + 12))}
        />
        <UIArcButton
          label="Reset load"
          text="Reset load"
          variant="ghost"
          size="small"
          onClick={() => value.set(72)}
        />
        <Text style={stateStyle}>{() => "value: " + value.get()}</Text>
      </Row>
    </Column>
  );
});
