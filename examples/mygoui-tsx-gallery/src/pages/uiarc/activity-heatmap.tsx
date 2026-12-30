import { Column, signal } from "@mygo-tsx/core";
import { UIArcActivityHeatmap, type UIArcHeatmapDay } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

function sampleActivityDays(): UIArcHeatmapDay[] {
  const start = Date.UTC(2025, 0, 5);
  const totalDays = 168;
  const days: UIArcHeatmapDay[] = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(start + i * 86400000);
    const wd = dt.getUTCDay();
    let cnt = ((i * 7 + wd * 3 + Math.floor(i / 11) * 5) % 14) - 3;
    if (wd === 0 || wd === 6) cnt -= 3;
    if (cnt < 0) cnt = 0;
    const year = dt.getUTCFullYear();
    const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const day = String(dt.getUTCDate()).padStart(2, "0");
    days.push({ date: year + "-" + month + "-" + day, value: cnt });
  }
  return days;
}

const SAMPLE_DAYS = sampleActivityDays();

export default defineControlPage({
  summary: "GitHub/Linear-style contribution grid with 5-tier Oklab Accent scaling, month/weekday labels, hover/keyboard cell selection, and Less-More legend.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcActivityHeatmap } from "mygoui-tsx";',
    "",
    'const selected = signal("2025-04-16");',
    "",
    "<UIArcActivityHeatmap",
    "  data={days}",
    '  title="Commit Activity"',
    '  period="the last 24 weeks"',
    '  unit="commit"',
    "  selected={selected}",
    "/>",
  ].join("\n"),
  api: [
    { name: "data", type: "UIArcHeatmapDay[]", defaultValue: "[]", description: "Date (YYYY-MM-DD) and count/value entries; same-day entries are summed and invalid dates ignored." },
    { name: "color / weekStartsOn", type: "string / weekday name", defaultValue: "accent / sunday", description: "Optional custom peak color and first day of the week." },
    { name: "selected / onSelect", type: "Signal<string> / (date, count) => void", defaultValue: "uncontrolled / —", description: "Selected date ring and click/Enter callback." },
    { name: "period / unit / cellSize", type: "string / number", defaultValue: 'this period / contribution / 12', description: "Summary copy noun/period and cell diameter." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move cell focus across days and weeks." },
    { keys: "Enter / Space", description: "Select focused date." },
    { keys: "Escape", description: "Clear hovered cell focus." },
  ],
  accessibility: "The chart shell is a labelled group; the grid exposes role=grid named by the summary text and the legend uses an activity intensity scale group.",
  related: ["Line chart", "Bar chart", "Calendar"],
}, (_props: ControlPreviewProps): unknown => {
  const selected = signal("2025-04-16");
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 14, align: "start" }}>
      <UIArcActivityHeatmap
        label="Workspace Activity"
        title="Workspace Activity"
        data={SAMPLE_DAYS}
        period="the last 24 weeks"
        unit="commit"
        selected={selected}
      />
    </Column>
  );
});
