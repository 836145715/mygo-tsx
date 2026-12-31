import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcShortcutRecorder } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Native ShortcutRecorder wrapped in flat centered Kbd keycaps with recording status and clear button.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcShortcutRecorder } from "mygoui-tsx";',
    "",
    'const hotkey = signal("Ctrl+Shift+P");',
    "",
    '<UIArcShortcutRecorder label="Quick action shortcut" value={hotkey} />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Canonical shortcut label such as Ctrl+Shift+P." },
    { name: "placeholder / recordingLabel", type: "Reactive<string>", defaultValue: '"Record shortcut" / "Press shortcut..."', description: "Idle and active recording prompt text." },
    { name: "validate", type: "(shortcut: string) => string | void", defaultValue: "—", description: "Reject conflicting or reserved key chords." },
    { name: "onRecordingChange", type: "(recording: boolean) => void", defaultValue: "—", description: "Notified when recording starts or ends." },
  ],
  keyboard: [
    { keys: "Click / Enter / Space", description: "Start recording next key chord." },
    { keys: "Escape", description: "Cancel recording without changing the shortcut." },
    { keys: "Backspace / Delete", description: "Clear recorded shortcut." },
  ],
  accessibility: "The trigger is a focusable button that reports expanded while recording; shortcuts render as flat Kbd keycaps.",
  related: ["Kbd", "Keyboard Hint", "Button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const shortcut = signal("Ctrl+Shift+P");
    const status = signal("");
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcShortcutRecorder
          label="Quick action shortcut"
          value={shortcut}
          style={{ w: "fill" }}
          onRecordingChange={(on: boolean) => {
            status.set(on ? "Listening for shortcut (Esc to cancel)..." : "");
          }}
        />
        <Text style={stateStyle}>
          {() => {
            const s = status.get();
            if (s !== "") return s;
            const k = shortcut.get();
            if (k !== "") return "Accelerator: " + k;
            return "No shortcut bound";
          }}
        </Text>
      </Column>
    );
  }

  const shortcut = signal("");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
