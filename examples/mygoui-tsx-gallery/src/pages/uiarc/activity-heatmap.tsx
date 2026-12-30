import { Column, Text } from "@mygo-tsx/core";
import { UIArcActivityHeatmap } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

function isoDay(offset: number): string {
  const date = new Date(Date.UTC(2026, 0, 5 + offset));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function buildHeatDays(): Array<{ date: string; value: number }> {
  const out: Array<{ date: string; value: number }> = [];
  for (let i = 0; i < 126; i++) {
    const date = isoDay(i);
    let value = Math.round(10 + 8 * Math.sin(i / 9) + ((i * 37) % 17) / 2);
    if ((i * 13) % 19 === 0) value = 0;
    if (date === "2026-03-15") value = 14;
    out.push({ date, value: Math.max(0, value) });
  }
  return out;
}

const HEAT_DAYS = buildHeatDays();

export default defineControlPage({
  summary: "Visualize daily activity intensity across calendar weeks with legend and cell tooltip.",
  code: [
    'import { UIArcActivityHeatmap } from "mygoui-tsx";',
    "",
    "<UIArcActivityHeatmap",
    '  label="Contribution activity"',
    "  data={[",
    '    { date: "2026-01-05", value: 14 },',
    '    { date: "2026-01-06", value: 6 },',
    '    { date: "2026-01-07", value: 0 },',
    "  ]}",
    "  formatValue={(v) => v + \" sessions\"}",
    "/>",
  ].join("\n"),
  api: [
    { name: "data", type: "Reactive<UIArcHeatmapDay[]>", defaultValue: "[]", description: "Dated activity values laid out in Monday-first calendar weeks when dates parse as YYYY-MM-DD." },
    { name: "cellSize / gap / levels", type: "number", defaultValue: "11 / 3 / 4", description: "Cell geometry and intensity bucket count." },
    { name: "tone / colors / max", type: "FeedbackTone / Reactive<string[]> / Reactive<number>", defaultValue: "accent / palette / data max", description: "Intensity base color, explicit level colors and scale maximum." },
    { name: "showLegend / showWeekdayLabels / showTooltip", type: "boolean", defaultValue: "true", description: "Legend, weekday labels and selection tooltip." },
    { name: "formatValue / formatDay", type: "function", defaultValue: "compact number / short date", description: "Tooltip value and day formatters." },
  ],
  keyboard: [{ keys: "Pointer click", description: "Select a cell to pin its tooltip; hover previews another cell." }],
  accessibility: "The heatmap exposes role=group named by label; each cell has a dated label and the tooltip readout states the selected day and value.",
  related: ["Line chart", "Bar chart", "Calendar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 12, align: "start" }}>
      <Text style={stateStyle}>range: 18 weeks</Text>
      <UIArcActivityHeatmap
        label="Contribution activity"
        title="Contribution activity"
        subtitle="Daily sessions across 18 weeks"
        data={HEAT_DAYS}
        formatValue={(v) => v + " sessions"}
      />
    </Column>
  );
});
