import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessRangeCalendar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { calendarPreviewStyles } from "./picker-preview";

export default defineControlPage({
  summary: "Choose a start and end date from one keyboard-navigable grid.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessRangeCalendar } from "mygoui-tsx";',
    "",
    'const range = signal({ start: "2026-12-10", end: "2026-12-14" });',
    "",
    '<HeadlessRangeCalendar value={range} defaultMonth="2026-12" label="Team availability" />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<DateRangeValue>", defaultValue: "uncontrolled", description: 'Range endpoints { start, end } as "YYYY-MM-DD"; empty string is pending/unset.' },
    { name: "defaultValue", type: "DateRangeValue", defaultValue: "{ start: '', end: '' }", description: "Initial range for uncontrolled usage." },
    { name: "min / max / disabledDates", type: "same as Calendar", defaultValue: "—", description: "Bounds and disabled dates shared with the single calendar." },
    { name: "onChange", type: "(range) => void", defaultValue: "—", description: "Fires when the range completes; the first pick previews a pending span; reversed clicks are sorted." },
  ],
  keyboard: [
    { keys: "Arrow keys / PageUp / PageDown / Home / End", description: "Move focus across days, months, years and weeks." },
    { keys: "Enter / Space", description: "Set the range start, then complete the range on the second activation." },
    { keys: "Escape", description: "Reported through onEscape and consumed." },
  ],
  accessibility: "Range endpoints expose checked button state; interior days are styled in range. Days use the same labels and disabled semantics as Calendar.",
  related: ["Calendar", "Date range picker", "Range calendar (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const range = signal({ start: "2026-12-10", end: "2026-12-14" });
  const styles = calendarPreviewStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessRangeCalendar
        value={range}
        defaultMonth="2026-12"
        label="Team availability"
        headerLayout="centered"
        showToday={false}
        style={styles.style}
        titleStyle={styles.titleStyle}
        navButtonStyle={styles.navButtonStyle}
        weekdayStyle={styles.weekdayStyle}
        dayStyle={styles.dayStyle}
      />
      <Text style={stateStyle}>
        {() => {
          const r = range.get();
          return "range: " + (r.start || "…") + " → " + (r.end || "…");
        }}
      </Text>
    </Column>
  );
});
