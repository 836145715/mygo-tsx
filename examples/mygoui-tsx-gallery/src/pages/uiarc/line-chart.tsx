import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcLineChart, UIArcToggleGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const TRENDS: Record<string, { revenue: number[]; forecast: number[] }> = {
  "30d": {
    revenue: [42, 48, 45, 52, 61, 58, 66, 72, 70, 78, 84, 90],
    forecast: [40, 44, 47, 50, 55, 60, 63, 68, 72, 76, 80, 86],
  },
  "90d": {
    revenue: [120, 128, 135, 130, 142, 150, 158, 154, 168, 176, 184, 196],
    forecast: [118, 124, 130, 136, 140, 148, 152, 160, 166, 172, 180, 188],
  },
};

export default defineControlPage({
  summary: "Compare multiple time series with lines, optional area fill, axes, legend and point selection.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcLineChart } from "mygoui-tsx";',
    "",
    "const series = signal([",
    '  { name: "Revenue", values: [42, 48, 45, 52, 61], area: true },',
    '  { name: "Forecast", values: [40, 44, 47, 50, 55] },',
    "]);",
    "",
    '<UIArcLineChart series={series} labels={["Jan", "Feb", "Mar", "Apr", "May"]} label="Revenue trend" />',
  ].join("\n"),
  api: [
    { name: "series", type: "Reactive<UIArcLineChartSeries[]>", defaultValue: "[]", description: "Named numerical series; set area true per series to fill below the line." },
    { name: "labels / colors", type: "Reactive<string[]>", defaultValue: "— / palette", description: "X-axis category labels and optional token/hex series palette." },
    { name: "width / height", type: "Reactive<number>", defaultValue: "responsive / 230", description: "Chart dimensions; width follows the window by default." },
    { name: "area / showGrid / showPoints / showLegend", type: "boolean", defaultValue: "false / true / true / true", description: "Visual feature toggles." },
    { name: "tooltip / onSelect", type: "boolean / (index) => void", defaultValue: "true / —", description: "Pointer selection readout and callback." },
    { name: "formatValue / formatLabel", type: "function", defaultValue: "compact number", description: "Axis and tooltip formatters." },
  ],
  keyboard: [{ keys: "Pointer move", description: "Hover across the plot to select the nearest point." }],
  accessibility: "The chart exposes role=group named by label; the legend lists series names and the selection readout states index values.",
  related: ["Bar chart", "Sparkline", "Donut chart"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const range = signal("30d");
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 12, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
        <UIArcToggleGroup
          label="Trend range"
          items={[
            { value: "30d", label: "30d" },
            { value: "90d", label: "90d" },
          ]}
          value={range}
          style={{ w: "fit" }}
        />
        <Text style={stateStyle}>{() => "range: " + range.get()}</Text>
      </Row>
      <UIArcLineChart
        label="Revenue trend"
        title="Revenue vs forecast"
        subtitle="Monthly recurring revenue (k)"
        series={() => {
          const data = TRENDS[range.get()] || TRENDS["30d"];
          return [
            { name: "Revenue", values: data.revenue, area: true },
            { name: "Forecast", values: data.forecast },
          ];
        }}
        labels={LABELS}
        formatValue={(v) => "$" + Math.round(v) + "k"}
      />
    </Column>
  );
});
