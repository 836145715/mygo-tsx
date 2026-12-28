import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcMeter } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const meterMeta: ControlMeta = {
  summary: "Show a measured quantity within a known range.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcMeter } from "mygoui-tsx";',
    "",
    "const used = signal(72);",
    "",
    '<UIArcMeter label="Storage used" value={used} min={0} max={100} format={(v) => Math.round(v) + " GB"} />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "0", description: "Current measured value." },
    { name: "min / max", type: "Reactive<number>", defaultValue: "0 / 100", description: "Known range bounds." },
    { name: "format", type: "(value, ratio) => string", defaultValue: "rounded value", description: "Formats the visible measurement." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the meter and its role." },
  ],
  keyboard: [
    { keys: "Tab", description: "Meters are read-only displays and not focusable by default." },
  ],
  accessibility: "The root exposes role=meter named by the label; the visible text carries value and unit. Native numeric range binding is pending (G15).",
  related: ["Progress", "Slider", "Progress & Meter (UIArc)"],
};

export function MeterPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const used = signal(72);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcMeter
        label="Storage used"
        value={used}
        min={0}
        max={100}
        format={(v: number) => Math.round(v) + " GB"}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Add 10"
          text="Add 10"
          variant="secondary"
          size="small"
          onClick={() => used.update((v) => Math.min(100, v + 10))}
        />
        <UIArcButton
          label="Reset meter"
          text="Reset meter"
          variant="ghost"
          size="small"
          onClick={() => used.set(72)}
        />
        <Text style={stateStyle}>{() => "meter: " + used.get()}</Text>
      </Row>
    </Column>
  );
}
