import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcRangeCalendar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Multi-month circular range calendar with hover preview, pill AccentSubtle bands and Control.On/Glyph endpoints.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcRangeCalendar } from "mygoui-tsx";',
    "",
    'const range = signal({ start: "2026-12-10", end: "2026-12-14" });',
    "",
    '<UIArcRangeCalendar value={range} defaultMonth="2026-12" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<DateRangeValue>", defaultValue: "uncontrolled", description: "Start/end endpoints; third activation starts a new range." },
    { name: "min / max / disabledDates", type: "Reactive<string> / Reactive<string[]>", defaultValue: "—", description: "Disabled bounds and date list." },
    { name: "label / defaultMonth", type: "Reactive<string> / string", defaultValue: '"Calendar"', description: "Accessible label and initial visible month." },
    { name: "onChange / onEscape", type: "callbacks", defaultValue: "—", description: "Range updates and Escape handling." },
  ],
  keyboard: [
    { keys: "Arrow keys / PageUp / PageDown", description: "Move focus across days and months." },
    { keys: "Enter / Space", description: "Pick range start then end." },
    { keys: "Escape", description: "Consumed and reported through onEscape." },
  ],
  accessibility: "Endpoints expose selected state; in-range days get the accent-subtle token fill. Same grid/cell roles as Calendar.",
  related: ["Calendar", "Date range picker", "Range calendar (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const range = signal({ start: "2026-12-10", end: "2026-12-14" });
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcRangeCalendar value={range} defaultMonth="2026-12" label="Trip dates" />
      <Text style={stateStyle}>
        {() => {
          const r = range.get();
          return "range: " + (r.start || "…") + " → " + (r.end || "…");
        }}
      </Text>
    </Column>
  );
});
