import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessDatePicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { calendarPreviewStyles, popupPreviewStyle, triggerPreviewStyle } from "./picker-preview";

export default defineControlPage({
  summary: "Open a calendar popup from a trigger and commit one date.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessDatePicker } from "mygoui-tsx";',
    "",
    'const date = signal("2026-12-15");',
    'const open = signal(false);',
    "",
    '<HeadlessDatePicker value={date} open={open} defaultMonth="2026-12" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "uncontrolled", description: "Selected date; selecting a day commits and closes the popup." },
    { name: "open / defaultOpen / onOpenChange", type: "Reactive<boolean> / boolean / callback", defaultValue: "false", description: "Controlled or uncontrolled popup visibility." },
    { name: "placeholder / format", type: "Reactive<string> / (value) => string", defaultValue: '"Select date" / "Mon D, YYYY"', description: "Trigger text while empty and display formatter." },
    { name: "style / anchorStyle / calendarStyle", type: "StyleSpec", defaultValue: "—", description: "Popup panel, trigger and calendar root styles." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the popup from the trigger." },
    { keys: "Arrow keys / PageUp / PageDown / Enter", description: "Navigate and select a date inside the calendar." },
    { keys: "Escape", description: "Dismiss the popup; selecting a date also closes it." },
  ],
  accessibility: "The popup uses the native PopoverBase layer; the calendar keeps grid/cell semantics and the trigger announces the formatted date or placeholder.",
  related: ["Calendar", "Date range picker", "Date picker (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const date = signal("2026-12-15");
  const open = signal(false);
  const styles = calendarPreviewStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Text style={{ fontSize: 13, fontWeight: 500, noWrap: true }}>Scheduled publication</Text>
      <HeadlessDatePicker
        value={date}
        open={open}
        defaultMonth="2026-12"
        label="Publish date"
        placeholder="Pick a date"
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
        {() => "date-picker: " + (date.get() || "(none)") + " / " + (open.get() ? "open" : "closed")}
      </Text>
    </Column>
  );
});
