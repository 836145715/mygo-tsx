import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessDateRangePicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { calendarPreviewStyles, popupPreviewStyle, triggerPreviewStyle } from "./picker-preview";

export default defineControlPage({
  summary: "Open a range calendar popup and pick a start and end date.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessDateRangePicker } from "mygoui-tsx";',
    "",
    'const range = signal({ start: "2026-12-10", end: "2026-12-14" });',
    "",
    '<HeadlessDateRangePicker value={range} defaultMonth="2026-12" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<DateRangeValue>", defaultValue: "uncontrolled", description: "Range endpoints; closes automatically when both ends are set." },
    { name: "open / defaultOpen / onOpenChange", type: "Reactive<boolean> / boolean / callback", defaultValue: "false", description: "Controlled or uncontrolled popup visibility." },
    { name: "placeholder / formatRange", type: "Reactive<string> / (range) => string", defaultValue: '"Select date range"', description: "Trigger text and display formatter." },
    { name: "min / max / disabledDates", type: "same as Range calendar", defaultValue: "—", description: "Bounds and disabled dates forwarded to the range calendar." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the popup, then set start and end on the focused days." },
    { keys: "Arrow keys / PageUp / PageDown", description: "Move focus across days and months inside the range grid." },
    { keys: "Escape", description: "Dismiss the popup without committing a new range." },
  ],
  accessibility: "PopoverBase handles outside press and Escape; the range grid exposes selected endpoints and disabled dates through the same calendar cells.",
  related: ["Range calendar", "Date picker", "Date range picker (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const range = signal({ start: "2026-12-10", end: "2026-12-14" });
  const open = signal(false);
  const styles = calendarPreviewStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Text style={{ fontSize: 13, fontWeight: 500, noWrap: true }}>Reporting period</Text>
      <HeadlessDateRangePicker
        value={range}
        open={open}
        defaultMonth="2026-12"
        label="Report dates"
        placeholder="Pick a range"
        headerLayout="centered"
        showToday={false}
        style={popupPreviewStyle(t)}
        anchorStyle={triggerPreviewStyle(t)}
        titleStyle={styles.titleStyle}
        navButtonStyle={styles.navButtonStyle}
        weekdayStyle={styles.weekdayStyle}
        dayStyle={styles.dayStyle}
      />
      <Text style={stateStyle}>
        {() => {
          const r = range.get();
          return (
            "date-range-picker: " +
            (r.start || "…") +
            " → " +
            (r.end || "…") +
            " / " +
            (open.get() ? "open" : "closed")
          );
        }}
      </Text>
    </Column>
  );
});
