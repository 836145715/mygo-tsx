import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcInput } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const inputMeta: ControlMeta = {
  summary: "Edit a single line of text using a native editor.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcInput } from "mygoui-tsx";',
    "",
    'const name = signal("Coastal trails");',
    "",
    "<UIArcInput",
    '  label="Playlist name"',
    '  placeholder="Untitled playlist"',
    "  value={name}",
    "/>",
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Receives text edits (signal, getter or controlled string)." },
    { name: "defaultValue", type: "string", defaultValue: '""', description: "Initial value for uncontrolled usage." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the native textbox." },
    { name: "placeholder", type: "Reactive<string>", defaultValue: "—", description: "Hint shown while the field is empty." },
    { name: "multiline / password / maxLength", type: "Reactive", defaultValue: "native flags", description: "Native editor modes: text area, masked bullets, character limit." },
    { name: "onSubmit", type: "(value: string) => void", defaultValue: "—", description: "Runs on Enter from the editor." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move the caret." },
    { keys: "Enter", description: "Submit the editor." },
  ],
  accessibility: "Native TextInput owns role=textbox, caret, selection and IME; keep the label stable after typing.",
  related: ["Field", "Password Field", "Text input (UIArc)"],
};

export function InputPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const name = signal("Coastal trails");
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <UIArcInput
        label="Playlist name"
        placeholder="Untitled playlist"
        value={name}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear name"
          text="Clear name"
          variant="ghost"
          size="small"
          onClick={() => name.set("")}
        />
        <Text style={stateStyle}>{() => "input: " + name.get()}</Text>
      </Row>
    </Column>
  );
}
