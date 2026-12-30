import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessTimePicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";
import { timePreviewStyles } from "./picker-preview";

export default defineControlPage({
  summary: "Adjust hours, minutes and optional seconds/period with keyboard segments.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessTimePicker } from "mygoui-tsx";',
    "",
    'const time = signal("09:30");',
    "",
    '<HeadlessTimePicker value={time} showSeconds format="12h" label="Meeting time" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"09:00"', description: 'Time as "HH:MM" or "HH:MM:SS" (24-hour storage).' },
    { name: "showSeconds", type: "Reactive<boolean>", defaultValue: "false", description: "Show and preserve the seconds segment." },
    { name: "format / hourCycle", type: 'Reactive<"12h" | "24h"> / Reactive<number>', defaultValue: '"24h"', description: "Display-only hour cycle; 12h adds an AM/PM period segment." },
    { name: "minuteStep", type: "number", defaultValue: "1", description: "Increment applied to minutes/seconds." },
    { name: "onChange / onEscape", type: "callbacks", defaultValue: "—", description: "Value updates and Escape handling." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Increment/decrement the focused segment." },
    { keys: "PageUp / PageDown", description: "Step by five units." },
    { keys: "Home / End", description: "Jump to the segment minimum/maximum." },
    { keys: "Left / Right", description: "Move focus between hour, minute, second and period segments via refs." },
    { keys: "Enter / Space", description: "Step the segment (toggles AM/PM on the period)." },
  ],
  accessibility: "Each segment is a focusable named group with increment/decrement buttons; the root group carries the time label. Range/value ARIA is limited by G15.",
  related: ["Date picker", "Time picker (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const time = signal("09:30:00");
  const showSeconds = signal(true);
  const styles = timePreviewStyles(t);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessTimePicker
        value={time}
        showSeconds={showSeconds}
        format="12h"
        label="Meeting time"
        style={styles.style}
        valueStyle={styles.valueStyle}
        periodStyle={styles.periodStyle}
        buttonStyle={styles.buttonStyle}
        separatorStyle={styles.separatorStyle}
      />
      <Text style={stateStyle}>
        {() => "time-picker: " + time.get() + " (12h, seconds)"}
      </Text>
    </Column>
  );
});
