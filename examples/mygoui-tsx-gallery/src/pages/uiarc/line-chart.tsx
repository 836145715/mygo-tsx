import { Column } from "@mygo-tsx/core";
import { UIArcLineChart } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const POINTS = [
  { label: "Mon, May 5", axisLabel: "May 5", values: { requests: 1420, cached: 980 } },
  { label: "Tue, May 6", axisLabel: "May 6", values: { requests: 1860, cached: 1240 } },
  { label: "Wed, May 7", axisLabel: "May 7", values: { requests: 1690, cached: 1180 } },
  { label: "Thu, May 8", axisLabel: "May 8", values: { requests: 2340, cached: 1620 } },
  { label: "Fri, May 9", axisLabel: "May 9", values: { requests: 2780, cached: 2050 } },
  { label: "Sat, May 10", axisLabel: "May 10", values: { requests: 2190, cached: 1710 } },
  { label: "Sun, May 11", axisLabel: "May 11", values: { requests: 2950, cached: 2290 } },
];

const SERIES = [
  { key: "requests", label: "Total traffic" },
  { key: "cached", label: "Cache hits", dashed: true },
];

export default defineControlPage({
  summary: "Multi-series line and gradient area chart built on native beta.13 ui/chart Plot, Monotone curves, Oklab palette, interactive legend, and TooltipFollowsPointer.",
  code: [
    'import { UIArcLineChart } from "mygoui-tsx";',
    "",
    "const points = [",
    '  { label: "Mon, May 5", axisLabel: "May 5", values: { requests: 1420, cached: 980 } },',
    '  { label: "Tue, May 6", axisLabel: "May 6", values: { requests: 1860, cached: 1240 } },',
    "];",
    "",
    "<UIArcLineChart",
    "  data={points}",
    "  series={[",
    '    { key: "requests", label: "Total traffic" },',
    '    { key: "cached", label: "Cache hits", dashed: true },',
    "  ]}",
    '  title="Gateway Throughput"',
    '  subtitle="Last 7 days across global edge PoPs"',
    '  unit="req/s"',
    "  height={220}",
    "/>",
  ].join("\n"),
  api: [
    { name: "data / series", type: "UIArcLinePoint[] / UIArcLineChartSeries[]", defaultValue: "[]", description: "Time points with per-series values and series definitions (key, label, dashed, area, color)." },
    { name: "curve", type: '"monotone" | "linear"', defaultValue: "monotone for >2 points", description: "Monotone cubic curve (default) or straight linear segments." },
    { name: "hideLegend / onHover", type: "boolean / (index) => void", defaultValue: "false / —", description: "Hide series toggle pills or observe the scrubbed point index." },
    { name: "unit / formatValue", type: "string / (value) => string", defaultValue: '"" / grouped number', description: "Tooltip value unit suffix and custom formatter." },
    { name: "height / width / title / subtitle", type: "number / Reactive<string>", defaultValue: "220 / responsive", description: "Plot height, card width and chart shell heading copy." },
  ],
  keyboard: [
    { keys: "Left / Right / Home / End", description: "Scrub data points across the plot area." },
    { keys: "Escape", description: "Clear active scrub selection." },
  ],
  accessibility: "The chart exposes role=group named by label; legend pills are buttons with checked state and the plot area scrubs points with a floating tooltip.",
  related: ["Bar chart", "Sparkline", "Donut chart"],
}, (_props: ControlPreviewProps): unknown => (
  <Column style={{ w: "fill", maxW: 620, gap: 14, align: "start" }}>
    <UIArcLineChart
      label="Gateway Throughput"
      title="Gateway Throughput"
      subtitle="Last 7 days across global edge PoPs"
      data={POINTS}
      series={SERIES}
      unit="req/s"
      height={220}
    />
  </Column>
));
