import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Single-line text editor with BorderStrong rest outline, Foreground focus border, and zero purple ring.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcInput } from "mygoui-tsx";',
    "",
    'const slug = signal("mygoui-studio");',
    "",
    '<UIArcInput label="Workspace slug" placeholder="workspace-slug" value={slug} />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Receives text edits (signal, getter or controlled string)." },
    { name: "defaultValue", type: "string", defaultValue: '""', description: "Initial value for uncontrolled usage." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the native textbox." },
    { name: "placeholder", type: "Reactive<string>", defaultValue: "—", description: "Hint shown while the field is empty." },
    { name: "onSubmit", type: "(value: string) => void", defaultValue: "—", description: "Runs on Enter from the editor." },
  ],
  keyboard: [
    { keys: "Tab", description: "Focus or blur the input." },
    { keys: "Cmd+A / Cmd+C", description: "Standard native text selection and clipboard." },
  ],
  accessibility: "Native TextInput owns role=textbox, caret, selection and IME; keep the label stable after typing.",
  related: ["Field", "Password input", "Search input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const slug = signal("mygoui-studio");
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcInput
          label="Workspace slug"
          placeholder="workspace-slug"
          value={slug}
          style={{ w: "fill" }}
        />
        <Text style={stateStyle}>Current value updates reactively on every keystroke.</Text>
      </Column>
    );
  }

  const name = signal("Coastal trails");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
});
