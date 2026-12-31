import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDateRangePicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Date-range trigger opening a dual-month RangeCalendar popover with quick presets (7d, 30d, this month).",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDateRangePicker } from "mygoui-tsx";',
    "",
    'const range = signal({ start: "2026-12-10", end: "2026-12-14" });',
    "",
    '<UIArcDateRangePicker value={range} defaultMonth="2026-12" label="Reporting window" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<DateRangeValue>", defaultValue: "uncontrolled", description: "Range endpoints; closes when both ends are chosen." },
    { name: "open / defaultOpen / onOpenChange", type: "Reactive<boolean> / boolean / callback", defaultValue: "false", description: "Popup visibility state." },
    { name: "placeholder / formatRange", type: "Reactive<string> / formatter", defaultValue: '"Select date range"', description: "Trigger text and range formatter." },
    { name: "min / max / disabledDates", type: "same as Range calendar", defaultValue: "—", description: "Disabled date constraints." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the popup and begin a range." },
    { keys: "Arrow keys / PageUp / PageDown", description: "Move focus across the range grid." },
    { keys: "Escape", description: "Dismiss the popover popup." },
  ],
  accessibility: "Range endpoints expose selected state and interior days use the subtle accent fill; PopoverBase provides popup dismissal.",
  related: ["Range calendar", "Date picker", "Date range picker (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const range = signal({ start: "2026-12-10", end: "2026-12-14" });
  const open = signal(false);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcDateRangePicker
        value={range}
        open={open}
        defaultMonth="2026-12"
        label="Reporting window"
        placeholder="Pick a range"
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
