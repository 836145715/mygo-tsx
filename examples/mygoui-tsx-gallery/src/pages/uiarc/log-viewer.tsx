import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcLogViewer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const INITIAL = [
  { time: "09:41:02", level: "info" as const, message: "Server listening on :8080" },
  { time: "09:41:05", level: "success" as const, message: "Connected to build cache" },
  { time: "09:41:09", level: "warning" as const, message: "Retrying asset upload (1/3)" },
];

export default defineControlPage({
  summary: "Stream structured log entries with levels, timestamps and scrolling.",
  code: [
    'import { UIArcLogViewer } from "mygoui-tsx";',
    "",
    'const lines = [{ time: "09:41:02", level: "info", message: "Server listening" }];',
    "",
    '<UIArcLogViewer title="Deploy logs" lines={lines} />',
  ].join("\n"),
  api: [
    { name: "lines", type: "Reactive<LogEntry[]>", defaultValue: "[]", description: "Entries with time, level and message." },
    { name: "title", type: "Reactive<string>", defaultValue: "Logs", description: "Console header title." },
    { name: "maxHeight", type: "number", defaultValue: "220", description: "Scrollable viewport height." },
  ],
  keyboard: [{ keys: "Tab", description: "Log content is read-only; the scroll region can be scrolled with keyboard." }],
  accessibility: "The entry list exposes role=log and level labels are written as text next to color.",
  related: ["JSON viewer", "Diff viewer", "Timeline"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const logs = signal<Array<{ time: string; level: string; message: string }>>([...INITIAL]);
  return (
    <Column style={{ w: "fill", maxW: 480, gap: 10, align: "start" }}>
      <UIArcLogViewer title="Deploy logs" lines={logs} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Add error"
          text="Add error"
          variant="secondary"
          size="small"
          onClick={() => {
            const n = logs.get().length + 1;
            logs.set(
              logs.get().concat([
                { time: "09:42:0" + (n % 10), level: "error", message: "Disk almost full — cleanup required" },
              ])
            );
          }}
        />
        <UIArcButton label="Reset logs" text="Reset logs" variant="ghost" size="small" onClick={() => logs.set([...INITIAL])} />
        <Text style={stateStyle}>{() => "logs: " + logs.get().length}</Text>
      </Row>
    </Column>
  );
});
