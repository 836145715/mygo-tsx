import { Column, Row, Show, signal } from "@mygo-tsx/core";
import { UIArcBarChart, UIArcSwitch } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const FOCUS_MINUTES = [
  { label: "Mon", value: 42 },
  { label: "Tue", value: 68 },
  { label: "Wed", value: 54 },
  { label: "Thu", value: 86 },
  { label: "Fri", value: 74 },
  { label: "Sat", value: 38 },
  { label: "Sun", value: 61 },
];

const CLUSTER_SPEND = [
  { label: "Q1", values: { compute: 420, storage: 180 } },
  { label: "Q2", values: { compute: 510, storage: 210 } },
  { label: "Q3", values: { compute: 640, storage: 260 } },
  { label: "Q4", values: { compute: 720, storage: 295 } },
];

const SPEND_SERIES = [
  { key: "compute", label: "Compute" },
  { key: "storage", label: "Storage" },
];

export default defineControlPage({
  summary: "Grouped and stacked bar chart powered by ui/chart Band, Linear, Stack, and top-rounded Painter.FillRadii bars with average line and hover readout.",
  code: [
    'import { UIArcBarChart } from "mygoui-tsx";',
    "",
    "<UIArcBarChart",
    "  data={bars}",
    '  title="Daily active minutes"',
    "  showAverage",
    '  unit="min"',
    "/>",
  ].join("\n"),
  api: [
    { name: "data / series", type: "UIArcBarDatum[] / UIArcBarChartSeries[]", defaultValue: "single value series", description: "Category slots with value or per-series values map, and optional series definitions." },
    { name: "stacked / showAverage", type: "boolean", defaultValue: "false", description: "Stack multiple series via chart.Stack or draw a dashed mean rule." },
    { name: "unit / formatValue", type: "string / (value) => string", defaultValue: '"" / grouped number', description: "Tooltip value suffix and custom formatter." },
    { name: "height / title / subtitle / hideLegend", type: "number / Reactive<string> / boolean", defaultValue: "200 / — / false", description: "Plot height, card shell heading and legend visibility." },
  ],
  keyboard: [
    { keys: "Left / Right / Home / End", description: "Move active bar highlight across categories." },
    { keys: "Escape", description: "Clear active bar highlight." },
  ],
  accessibility: "The chart exposes role=group named by label; legend pills toggle series visibility and bars dim non-hovered categories.",
  related: ["Line chart", "Donut chart", "Gauge"],
}, (_props: ControlPreviewProps): unknown => {
  const stacked = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 12, align: "start" }}>
      <Show
        when={() => !stacked.get()}
        fallback={
          <UIArcBarChart
            label="Cluster Spend"
            title="Cluster Spend"
            subtitle="Stacked compute and storage cost"
            data={CLUSTER_SPEND}
            series={SPEND_SERIES}
            stacked
            unit="USD"
            height={200}
          />
        }
      >
        <UIArcBarChart
          label="Focus Minutes"
          title="Focus Minutes"
          subtitle="Weekly distribution with mean reference line"
          data={FOCUS_MINUTES}
          showAverage
          unit="min"
          height={200}
        />
      </Show>
      <Row style={{ w: "fill", direction: "horizontal", align: "center", gap: 8 }}>
        <UIArcSwitch
          label="Stacked multi-series mode"
          checked={stacked}
          onChange={(checked) => stacked.set(Boolean(checked))}
        />
      </Row>
    </Column>
  );
});
