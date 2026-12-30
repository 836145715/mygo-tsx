import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcBarChart, UIArcToggleGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const SERIES = [
  { name: "Product", values: [48, 56, 62, 58, 71, 80] },
  { name: "Services", values: [30, 34, 38, 44, 46, 52] },
  { name: "Partners", values: [18, 22, 26, 24, 30, 34] },
];

export default defineControlPage({
  summary: "Compare categories with grouped or stacked vertical and horizontal bars, labels and legend.",
  code: [
    'import { UIArcBarChart } from "mygoui-tsx";',
    "",
    '<UIArcBarChart',
    '  labels={["Jan", "Feb", "Mar", "Apr"]}',
    "  series={[",
    '    { name: "Product", values: [48, 56, 62, 58] },',
    '    { name: "Services", values: [30, 34, 38, 44] },',
    "  ]}",
    '  orientation="vertical"',
    "  label=\"Revenue by channel\"",
    "/>",
  ].join("\n"),
  api: [
    { name: "series", type: "Reactive<UIArcBarChartSeries[]>", defaultValue: "[]", description: "Named category series rendered as grouped or stacked bars." },
    { name: "labels / colors", type: "Reactive<string[]>", defaultValue: "— / palette", description: "Category labels and optional token/hex palette." },
    { name: "orientation", type: 'Reactive<"vertical" | "horizontal">', defaultValue: "vertical", description: "Bar direction." },
    { name: "stacked", type: "Reactive<boolean>", defaultValue: "false", description: "Stack series values per category instead of grouping them." },
    { name: "width / height", type: "Reactive<number>", defaultValue: "responsive / 230", description: "Chart dimensions; width follows the window by default." },
    { name: "showValues / showGrid / showLegend", type: "boolean", defaultValue: "false / true / true", description: "Value labels, grid lines and legend toggles." },
    { name: "formatValue / formatLabel", type: "function", defaultValue: "compact number", description: "Axis/value formatting callbacks." },
  ],
  keyboard: [{ keys: "Tab", description: "Bar charts are read-only; use the surrounding controls to change mode or orientation." }],
  accessibility: "The chart exposes role=group named by label with a visible legend and axis labels rendered as SVG text.",
  related: ["Line chart", "Donut chart", "Gauge"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const orientation = signal<"vertical" | "horizontal">("vertical");
  const mode = signal<"grouped" | "stacked">("grouped");
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 12, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        <UIArcToggleGroup
          label="Bar mode"
          items={[
            { value: "grouped", label: "Grouped" },
            { value: "stacked", label: "Stacked" },
          ]}
          value={mode}
          style={{ w: "fit" }}
        />
        <UIArcToggleGroup
          label="Bar orientation"
          items={[
            { value: "vertical", label: "Vertical" },
            { value: "horizontal", label: "Horizontal" },
          ]}
          value={orientation}
          style={{ w: "fit" }}
        />
      </Row>
      <Text style={stateStyle}>{() => "mode: " + mode.get() + " · " + orientation.get()}</Text>
      <UIArcBarChart
        label="Revenue by channel"
        title="Revenue by channel"
        subtitle="Quarterly bookings by segment (k)"
        labels={LABELS}
        series={SERIES}
        orientation={() => orientation.get()}
        stacked={() => mode.get() === "stacked"}
        formatValue={(v) => "$" + Math.round(v) + "k"}
      />
    </Column>
  );
});
