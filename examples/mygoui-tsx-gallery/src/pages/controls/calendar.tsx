import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessCalendar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { calendarPreviewStyles } from "./picker-preview";

export default defineControlPage({
  summary: "Pick a single date from a keyboard-navigable month grid.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessCalendar } from "mygoui-tsx";',
    "",
    'const date = signal("2026-12-15");',
    "",
    '<HeadlessCalendar value={date} defaultMonth="2026-12" label="Publish date" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "uncontrolled", description: 'Selected date "YYYY-MM-DD"; empty string means none.' },
    { name: "month / defaultMonth", type: "Reactive<string> / string", defaultValue: "selected month", description: 'Controlled or initial visible month as "YYYY-MM".' },
    { name: "min / max / disabledDates / disabledDate", type: "Reactive<string> / Reactive<string[]> / predicate", defaultValue: "—", description: "Disable dates outside bounds, listed dates or a predicate." },
    { name: "weekStartsOn", type: "0 | 1", defaultValue: "0", description: "Sunday-first (0) or Monday-first (1) week." },
    { name: "onChange / onMonthChange / onEscape", type: "callbacks", defaultValue: "—", description: "Date selection, month navigation and Escape handling." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move the focused day by day or week; disabled dates are skipped." },
    { keys: "PageUp / PageDown", description: "Previous/next month; hold Shift for previous/next year." },
    { keys: "Home / End", description: "Jump to the start/end of the focused week." },
    { keys: "Enter / Space", description: "Select the focused date." },
    { keys: "Escape", description: "Reported through onEscape and consumed." },
  ],
  accessibility: "The calendar exposes group/grid/row/cell roles, full-date accessible names, aria-selected on the selected day and disabled state for unavailable dates.",
  related: ["Range calendar", "Date picker", "Calendar (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const date = signal("2026-12-15");
  const styles = calendarPreviewStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessCalendar
        value={date}
        defaultMonth="2026-12"
        label="Publish date"
        headerLayout="centered"
        showToday={false}
        style={styles.style}
        titleStyle={styles.titleStyle}
        navButtonStyle={styles.navButtonStyle}
        weekdayStyle={styles.weekdayStyle}
        dayStyle={styles.dayStyle}
      />
      <Text style={stateStyle}>{() => "calendar: " + (date.get() || "(none)")}</Text>
    </Column>
  );
});
