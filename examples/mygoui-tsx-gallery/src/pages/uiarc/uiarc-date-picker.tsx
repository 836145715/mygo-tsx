import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcDatePicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "44px trigger with calendar icon and rotating chevron opening a 20px-radius popup with bare calendar and Clear/Today footer.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcDatePicker } from "mygoui-tsx";',
    "",
    'const date = signal("2026-12-15");',
    'const open = signal(false);',
    "",
    '<UIArcDatePicker value={date} open={open} defaultMonth="2026-12" label="Due date" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "uncontrolled", description: "Selected date; commits and closes on selection." },
    { name: "open / defaultOpen / onOpenChange", type: "Reactive<boolean> / boolean / callback", defaultValue: "false", description: "Popup visibility state." },
    { name: "placeholder / format", type: "Reactive<string> / formatter", defaultValue: '"Select date"', description: "Trigger text and display formatter." },
    { name: "min / max / disabledDates", type: "same as Calendar", defaultValue: "—", description: "Disabled date constraints." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle/open the popup from the trigger." },
    { keys: "Arrow keys / PageUp / PageDown / Enter", description: "Navigate and commit a day." },
    { keys: "Escape", description: "Dismiss the popover popup." },
  ],
  accessibility: "Native PopoverBase supplies outside-press/Escape dismissal; trigger text shows the formatted date. Trigger visuals are text + anchorStyle (G31).",
  related: ["Calendar", "Date range picker", "Date picker (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const date = signal("2026-12-15");
  const open = signal(false);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcDatePicker
        value={date}
        open={open}
        defaultMonth="2026-12"
        label="Due date"
        placeholder="Pick a date"
      />
      <Text style={stateStyle}>
        {() => "date-picker: " + (date.get() || "(none)") + " / " + (open.get() ? "open" : "closed")}
      </Text>
    </Column>
  );
});
