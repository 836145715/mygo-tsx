import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcInlineEdit } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Click-to-edit text transforming in place into a neutral Foreground-focused input with Enter commit and Escape revert.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcInlineEdit } from "mygoui-tsx";',
    "",
    'const title = signal("Edge Gateway v2");',
    "",
    "<UIArcInlineEdit",
    '  label="Service title"',
    '  placeholder="Untitled service"',
    '  variant="title"',
    "  showActions",
    '  validate={(v) => (v.trim() === "" ? "Service title cannot be empty." : "")}',
    "/>",
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Committed text value." },
    { name: "editing / defaultEditing", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controlled or initial edit mode." },
    { name: "variant", type: '"body" | "title"', defaultValue: "body", description: "Body or title typography and minimum height." },
    { name: "showActions", type: "boolean", defaultValue: "true", description: "Display Check/X quick action buttons while editing." },
    { name: "validate / error", type: "fn / Reactive<string>", defaultValue: "—", description: "Inline validation error and commit callback." },
  ],
  keyboard: [
    { keys: "Enter / Space / F2", description: "Enter edit mode." },
    { keys: "Enter", description: "Commit draft and exit edit mode." },
    { keys: "Escape", description: "Discard draft and restore previous value." },
  ],
  accessibility: "The display button is labelled by the field label (or editLabel override) and exposes the committed value; the active editor reuses the label and exposes keep-focus Save/Cancel buttons.",
  related: ["Input", "Field", "Text input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const title = signal("Edge Gateway v2");
    const desc = signal("Click to edit this environment summary in place.");
    return (
      <Column style={{ w: "fill", gap: 14, align: "start" }}>
        <UIArcInlineEdit
          label="Service title"
          value={title}
          placeholder="Untitled service"
          variant="title"
          showActions
          validate={(v: string) =>
            v.trim() === "" ? "Service title cannot be empty." : ""
          }
        />
        <UIArcInlineEdit
          label="Service description"
          value={desc}
          placeholder="Add a description..."
        />
      </Column>
    );
  }

  const title = signal("Draft title");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
