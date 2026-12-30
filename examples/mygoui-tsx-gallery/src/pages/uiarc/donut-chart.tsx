import { Column } from "@mygo-tsx/core";
import { UIArcDonutChart } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const CHANNELS = [
  { key: "direct", label: "Direct", value: 4820 },
  { key: "organic", label: "Organic search", value: 3190 },
  { key: "referral", label: "Referral", value: 1640 },
  { key: "social", label: "Social", value: 950 },
];

export default defineControlPage({
  summary: "Proportional ring chart powered by ui/chart Pie, Sector, and SliceAt with centered tabular-nums readout, hover lift, and interactive legend.",
  code: [
    'import { UIArcDonutChart } from "mygoui-tsx";',
    "",
    "<UIArcDonutChart",
    "  data={slices}",
    '  title="Traffic by channel"',
    '  totalLabel="Visits"',
    "/>",
  ].join("\n"),
  api: [
    { name: "data", type: "UIArcDonutSegment[]", defaultValue: "[]", description: "Named slices with positive values; non-positive slices stay in the legend with 0 share." },
    { name: "size / thickness", type: "number", defaultValue: "196 / 24", description: "Ring outer diameter and stroke thickness." },
    { name: "totalLabel / unit", type: "string", defaultValue: 'Total / ""', description: "Center resting label and value suffix." },
    { name: "hideLegend / formatValue", type: "boolean / (value) => string", defaultValue: "false / grouped number", description: "Hide the interactive breakdown list or customise value formatting." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between legend toggle buttons." },
    { keys: "Enter / Space", description: "Toggle a focused legend slice on or off." },
  ],
  accessibility: "Role=group chart shell; the ring is labelled, and legend rows are buttons with checked state exposing slice values and shares.",
  related: ["Line chart", "Bar chart", "Progress circle & Spinner"],
}, (_props: ControlPreviewProps): unknown => (
  <Column style={{ w: "fill", maxW: 620, gap: 14, align: "start" }}>
    <UIArcDonutChart
      label="Acquisition Channels"
      title="Acquisition Channels"
      subtitle="Hover a slice or click legend rows to toggle"
      data={CHANNELS}
      totalLabel="Sessions"
    />
  </Column>
));
