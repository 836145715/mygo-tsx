import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcInlineEdit } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Edit a value in place with explicit save and cancel actions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcInlineEdit } from "mygoui-tsx";',
    "",
    'const title = signal("Draft title");',
    "",
    "<UIArcInlineEdit",
    '  label="Inline title"',
    "  value={title}",
    '  editLabel="Edit title"',
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Committed text value." },
    { name: "editing / defaultEditing", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controlled or initial edit mode." },
    { name: "editLabel / saveLabel / cancelLabel", type: "Reactive<string>", defaultValue: '"Edit" / "Save" / "Cancel"', description: "Labels for the edit, save and cancel actions." },
    { name: "onSubmit", type: "(value: string) => void", defaultValue: "—", description: "Runs after a save commits the draft." },
  ],
  keyboard: [
    { keys: "Enter", description: "Save the draft from the inline editor." },
    { keys: "Tab", description: "Move between editor, Save and Cancel." },
  ],
  accessibility: "The display button is labelled by editLabel; the active editor uses label and exposes Save/Cancel buttons.",
  related: ["Input", "Field", "Text input (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const title = signal("Draft title");
  return (
    <Column style={{ w: "fill", maxW: 340, gap: 10, align: "start" }}>
      <UIArcInlineEdit
        label="Inline title"
        value={title}
        placeholder="Untitled"
        editLabel="Edit title"
        saveLabel="Save"
        cancelLabel="Cancel"
        showActions
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset title"
          text="Reset title"
          variant="ghost"
          size="small"
          onClick={() => title.set("Draft title")}
        />
        <Text style={stateStyle}>{() => "title: " + title.get()}</Text>
      </Row>
    </Column>
  );
});
