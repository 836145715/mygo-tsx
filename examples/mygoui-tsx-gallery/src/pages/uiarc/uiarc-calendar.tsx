import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcCalendar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatSelected(value: string): string {
  if (!value) return "Selected: none";
  const date = new Date(value + "T00:00:00Z");
  return (
    "Selected: " +
    WEEKDAYS[date.getUTCDay()] +
    ", " +
    MONTHS[date.getUTCMonth()] +
    " " +
    date.getUTCDate() +
    ", " +
    date.getUTCFullYear()
  );
}

export default defineControlPage({
  summary: "Circular 6×7 day grid with today dot marker, keyboard month stepping, and neutral or accent selection.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCalendar } from "mygoui-tsx";',
    "",
    'const day = signal("2026-12-14");',
    "",
    '<UIArcCalendar value={day} defaultMonth="2026-12" label="Release calendar" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "uncontrolled", description: 'Selected date "YYYY-MM-DD".' },
    { name: "min / max / disabledDates", type: "Reactive<string> / Reactive<string[]>", defaultValue: "—", description: "Disabled bounds and date list." },
    { name: "label / month / defaultMonth", type: "Reactive<string> / string", defaultValue: '"Calendar"', description: "Accessible label and controlled/initial visible month." },
    { name: "onChange / onMonthChange / onEscape", type: "callbacks", defaultValue: "—", description: "Selection, navigation and Escape callbacks." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move focus by day or week." },
    { keys: "PageUp / PageDown", description: "Previous/next month (Shift = year)." },
    { keys: "Home / End", description: "Start/end of the focused week." },
    { keys: "Enter / Space", description: "Select the focused day." },
  ],
  accessibility: "Grid/cell roles, full-date accessible names, selected and disabled states; UIArc adds accent selection and token surfaces.",
  related: ["Range calendar", "Date picker", "Calendar (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const date = signal("2026-12-14");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcCalendar value={date} defaultMonth="2026-12" label="Release calendar" />
      <Text style={stateStyle}>{() => formatSelected(date.get())}</Text>
    </Column>
  );
});
