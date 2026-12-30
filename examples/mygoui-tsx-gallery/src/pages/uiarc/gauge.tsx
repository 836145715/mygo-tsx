import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcGauge, type UIArcGaugeThreshold } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const THRESHOLDS: UIArcGaugeThreshold[] = [
  { from: 0, tone: "success", label: "Healthy" },
  { from: 70, tone: "warning", label: "Elevated" },
  { from: 88, tone: "danger", label: "Critical" },
];

export default defineControlPage({
  summary: "Animated 270deg or 180deg vector arc gauge with Oklab threshold coloring, round track caps, tabular-nums readout, and ReduceMotion support.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcGauge } from "mygoui-tsx";',
    "",
    "const cpuPct = signal(64);",
    "",
    "<UIArcGauge",
    "  value={cpuPct}",
    '  label="CPU Utilization"',
    "  thresholds={[",
    '    { from: 0, tone: "success", label: "Healthy" },',
    '    { from: 70, tone: "warning", label: "Elevated" },',
    '    { from: 90, tone: "danger", label: "Critical" },',
    "  ]}",
    "/>",
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "required", description: "Static number, getter or reactive signal." },
    { name: "min / max / unit", type: "number / string", defaultValue: '0 / 100 / "%"', description: "Domain bounds and suffix unit." },
    { name: "semicircle / thresholds", type: "boolean / UIArcGaugeThreshold[]", defaultValue: "false / []", description: "180deg semicircle mode and threshold tone/label rules." },
    { name: "label / detail", type: "string", defaultValue: '""', description: "Caption and secondary detail below the ring." },
    { name: "size / stroke / tone / format", type: "number / string / function", defaultValue: "168 / 11 / info", description: "Geometry, base tone and optional value formatter." },
  ],
  keyboard: [
    { keys: "Tab", description: "Gauges expose role=progressbar; use surrounding controls to change the value." },
  ],
  accessibility: "The arc ring exposes role=progressbar named by label; value, threshold status, label and detail render as visible text.",
  related: ["Sparkline", "Progress & Meter", "Progress circle & Spinner"],
}, (_props: ControlPreviewProps): unknown => {
  const val = signal(64);
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 14, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 20, wrap: true }}>
        <UIArcGauge value={val} label="Cluster Load" detail="16 cores allocated" thresholds={THRESHOLDS} />
        <UIArcGauge value={84} label="Memory Quota" detail="Semicircle mode" semicircle thresholds={THRESHOLDS} />
      </Row>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        {[38, 76, 94].map((target) => (
          <UIArcButton
            key={target}
            label={target + "%"}
            text={target + "%"}
            variant="secondary"
            size="small"
            onClick={() => val.set(target)}
          />
        ))}
      </Row>
    </Column>
  );
});
