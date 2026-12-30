import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcCalendar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "300px token calendar card with circular 36px day discs in 38px cells, today dot, range bands and [< Today >] header.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCalendar } from "mygoui-tsx";',
    "",
    'const date = signal("2026-12-15");',
    "",
    '<UIArcCalendar value={date} defaultMonth="2026-12" label="Release date" />',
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
  const date = signal("2026-12-15");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcCalendar value={date} defaultMonth="2026-12" label="Release date" />
      <Text style={stateStyle}>{() => "calendar: " + (date.get() || "(none)")}</Text>
    </Column>
  );
});
