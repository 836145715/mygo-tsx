import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcShortcutRecorder } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Record a keyboard shortcut from the next focused keypress.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcShortcutRecorder } from "mygoui-tsx";',
    "",
    'const shortcut = signal("");',
    "",
    "<UIArcShortcutRecorder",
    '  label="Shortcut"',
    "  value={shortcut}",
    "  clearable",
    '  recordLabel="Record shortcut"',
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Canonical shortcut label such as Ctrl+Shift+P." },
    { name: "recordLabel / recordingLabel", type: "Reactive<string>", defaultValue: '"Record shortcut" / "Press keys"', description: "Trigger copy while idle and while recording." },
    { name: "recording / onRecordingChange", type: "Reactive<boolean> / callback", defaultValue: "false", description: "Controlled or observed recording state." },
    { name: "clearable / clearLabel", type: "boolean / Reactive<string>", defaultValue: 'false / "Clear shortcut"', description: "Shows a clear action while a shortcut is set." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Toggle recording when the trigger is focused." },
    { keys: "Modifier + key", description: "Capture the next shortcut combination." },
    { keys: "Escape", description: "Cancel recording without changing the value." },
  ],
  accessibility: "The trigger is a focusable button that reports expanded while recording; the current shortcut is plain text.",
  related: ["Kbd", "Keyboard Hint", "Button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const shortcut = signal("");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcShortcutRecorder
        label="Shortcut"
        value={shortcut}
        clearable
        clearLabel="Clear shortcut"
        recordLabel="Record shortcut"
        recordingLabel="Press keys"
        placeholder="Not set"
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset shortcut"
          text="Reset shortcut"
          variant="ghost"
          size="small"
          onClick={() => shortcut.set("")}
        />
        <Text style={stateStyle}>{() => "shortcut: " + (shortcut.get() || "(none)")}</Text>
      </Row>
    </Column>
  );
});
