import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcRangeCalendar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDay(value: string): string {
  const date = new Date(value + "T00:00:00Z");
  return MONTHS[date.getUTCMonth()] + " " + date.getUTCDate();
}

function formatRange(start: string, end: string): string {
  if (!start) return "Range: none";
  const endDate = end ? new Date(end + "T00:00:00Z") : null;
  return "Range: " + formatDay(start) + " → " + (end && endDate ? formatDay(end) + ", " + endDate.getUTCFullYear() : "…");
}

export default defineControlPage({
  summary: "Two-month calendar grid with circular endpoints and subtle range pill bridging intermediate days.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcRangeCalendar } from "mygoui-tsx";',
    "",
    'const period = signal({ start: "2026-12-14", end: "2026-12-20" });',
    "",
    '<UIArcRangeCalendar value={period} defaultMonth="2026-12" label="Sprint window" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<DateRangeValue>", defaultValue: "uncontrolled", description: "Start/end endpoints; third activation starts a new range." },
    { name: "min / max / disabledDates", type: "Reactive<string> / Reactive<string[]>", defaultValue: "—", description: "Disabled bounds and date list." },
    { name: "label / defaultMonth", type: "Reactive<string> / string", defaultValue: '"Calendar"', description: "Accessible label and initial visible month." },
    { name: "onChange / onEscape", type: "callbacks", defaultValue: "—", description: "Range updates on completion; first pick previews; Escape handling." },
  ],
  keyboard: [
    { keys: "Arrow keys / PageUp / PageDown", description: "Move focus across days and months." },
    { keys: "Enter / Space", description: "Pick range start then end." },
    { keys: "Escape", description: "Consumed and reported through onEscape." },
  ],
  accessibility: "Endpoints expose checked button state; in-range days get the accent-subtle token fill. Days use the same labels and disabled semantics as Calendar.",
  related: ["Calendar", "Date range picker", "Range calendar (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const range = signal({ start: "2026-12-14", end: "2026-12-20" });
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcRangeCalendar value={range} defaultMonth="2026-12" label="Sprint window" />
      <Text style={stateStyle}>
        {() => {
          const r = range.get();
          return formatRange(r.start, r.end);
        }}
      </Text>
    </Column>
  );
});
