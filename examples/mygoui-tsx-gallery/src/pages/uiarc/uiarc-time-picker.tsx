import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcTimePicker } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Segmented hour/minute time editor with BorderStrong rest border and crisp Foreground focus.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTimePicker } from "mygoui-tsx";',
    "",
    'const time = signal("09:30");',
    "",
    '<UIArcTimePicker value={time} showSeconds format="12h" label="Publish time" />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '"09:00"', description: 'Time stored as "HH:MM" or "HH:MM:SS".' },
    { name: "showSeconds", type: "Reactive<boolean>", defaultValue: "false", description: "Show the seconds segment and preserve seconds." },
    { name: "format / hourCycle", type: "Reactive<string> / Reactive<number>", defaultValue: '"24h"', description: "Display cycle; 12h adds an AM/PM segment." },
    { name: "minuteStep", type: "number", defaultValue: "1", description: "Minute/second increment step." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Adjust the focused segment." },
    { keys: "PageUp / PageDown", description: "Step by five units." },
    { keys: "Home / End", description: "Segment minimum/maximum." },
    { keys: "Left / Right / Enter / Space", description: "Move focus between segments and step/toggle period." },
  ],
  accessibility: "Segments are named groups with increment/decrement buttons; root carries the time label. UIArc adds surface, accent period and focus border tokens.",
  related: ["Date picker", "Time picker (Headless)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const time = signal("09:30:00");
  const showSeconds = signal(true);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcTimePicker
        value={time}
        showSeconds={showSeconds}
        format="12h"
        label="Publish time"
      />
      <Text style={stateStyle}>{() => "time-picker: " + time.get() + " (12h, seconds)"}</Text>
    </Column>
  );
});
