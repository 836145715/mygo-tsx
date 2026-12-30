import { Column, signal } from "@mygo-tsx/core";
import { UIArcMeter, UIArcProgressWith, UIArcSlider } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Linear ProgressWith readout and threshold-aware UsageMeter for storage and quota gauges.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcProgressWith, UIArcMeter } from "mygoui-tsx";',
    "",
    "const val = signal(0.68);",
    "const storage = signal(84);",
    "",
    '<UIArcProgressWith value={val} label="Uploading bundle" showValue />',
    '<UIArcMeter value={storage} min={0} max={100} label="Storage" format={(v) => Math.round(v) + " GB"} />',
  ].join("\n"),
  api: [
    { name: "ProgressWith", type: "value, options", defaultValue: "—", description: "Shows label and percentage readout" },
    { name: "UsageMeter", type: "value, options", defaultValue: "max 100", description: "Transitions color at WarnAt and DangerAt thresholds" },
  ],
  keyboard: [{ keys: "Tab", description: "Meters and progress bars are read-only displays and not focusable by default." }],
  accessibility: "Progress exposes role=progressbar and meters expose role=meter, each named by its label.",
  related: ["Meter", "Progress circle & Spinner", "Slider"],
}, (_props: ControlPreviewProps): unknown => {
  const p = signal(0.65);
  const meter = signal(82);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 12, align: "start" }}>
      <UIArcProgressWith value={p} label="Asset upload" showValue />
      <UIArcSlider
        label="Adjust progress"
        value={p}
        min={0}
        max={1}
        step={0.05}
        format={(v: number) => Math.round(v * 100) + "%"}
      />
      <UIArcMeter
        label="Disk quota"
        value={meter}
        min={0}
        max={100}
        format={(v: number) => Math.round(v) + " GB"}
      />
    </Column>
  );
});
