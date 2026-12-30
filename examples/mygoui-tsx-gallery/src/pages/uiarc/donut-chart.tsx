import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcDonutChart, UIArcToggleGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const DATASETS: Record<string, Array<{ label: string; value: number }>> = {
  devices: [
    { label: "Desktop", value: 54.2 },
    { label: "Mobile", value: 38.6 },
    { label: "Tablet", value: 12.4 },
    { label: "Other", value: 4.8 },
  ],
  regions: [
    { label: "North America", value: 46.5 },
    { label: "Europe", value: 34.2 },
    { label: "Asia Pacific", value: 21.8 },
    { label: "Latin America", value: 7.5 },
  ],
};

export default defineControlPage({
  summary: "Break a total into proportional ring segments with a centered value and legend.",
  code: [
    'import { UIArcDonutChart } from "mygoui-tsx";',
    "",
    '<UIArcDonutChart',
    '  label="Traffic mix"',
    '  centerLabel="Sessions"',
    '  data={[',
    '    { label: "Desktop", value: 54.2 },',
    '    { label: "Mobile", value: 38.6 },',
    '    { label: "Tablet", value: 12.4 },',
    "  ]}",
    '  formatValue={(v) => v.toFixed(1) + "k"}',
    "/>",
  ].join("\n"),
  api: [
    { name: "data", type: "Reactive<UIArcDonutSegment[]>", defaultValue: "[]", description: "Named segments; non-positive values are omitted." },
    { name: "size / thickness / gap", type: "number", defaultValue: "180 / 26 / 1.5", description: "Outer diameter, ring thickness and gap between segments in degrees." },
    { name: "centerLabel / centerValue", type: "Reactive<string>", defaultValue: "Total / formatted sum", description: "Center overlay copy." },
    { name: "colors", type: "Reactive<string[]>", defaultValue: "palette", description: "Optional token/hex segment palette." },
    { name: "showLegend / showValues / showCenter", type: "boolean", defaultValue: "true", description: "Legend, legend values and center readout toggles." },
    { name: "formatValue", type: "(value) => string", defaultValue: "compact number", description: "Formats legend values and the default center total." },
  ],
  keyboard: [{ keys: "Tab", description: "Donut charts are read-only; switch datasets with the surrounding controls." }],
  accessibility: "The chart exposes role=group named by label; the center total and legend values are visible text nodes.",
  related: ["Line chart", "Bar chart", "Progress circle & Spinner"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const dataset = signal("devices");
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 12, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
        <UIArcToggleGroup
          label="Donut dataset"
          items={[
            { value: "devices", label: "Devices" },
            { value: "regions", label: "Regions" },
          ]}
          value={dataset}
          style={{ w: "fit" }}
        />
        <Text style={stateStyle}>{() => "dataset: " + dataset.get()}</Text>
      </Row>
      <UIArcDonutChart
        label="Traffic mix"
        title="Traffic mix"
        subtitle="Sessions by segment (k)"
        data={() => DATASETS[dataset.get()] || DATASETS.devices}
        centerLabel="Sessions"
        formatValue={(v) => v.toFixed(1) + "k"}
      />
    </Column>
  );
});
