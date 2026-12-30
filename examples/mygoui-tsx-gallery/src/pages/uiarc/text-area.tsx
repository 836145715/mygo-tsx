import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTextArea } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Edit multiple lines with a comfortable multiline text area.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTextArea } from "mygoui-tsx";',
    "",
    'const notes = signal("Rough notes");',
    "",
    '<UIArcTextArea label="Notes" rows={3} value={notes} />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Current multiline text." },
    { name: "rows", type: "Reactive<number>", defaultValue: "3", description: "Initial visible line count." },
    { name: "maxLength / readOnly", type: "Reactive", defaultValue: "—", description: "Optional character limit and read-only mode." },
  ],
  keyboard: [
    { keys: "Enter", description: "Insert a new line in the text area." },
    { keys: "Tab", description: "Move focus to the next control." },
  ],
  accessibility: "A native multiline textbox (TextArea) owns caret movement, selection and the label association.",
  related: ["Text input (UIArc)", "Field", "Input group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const notes = signal("Rough notes");
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcTextArea label="Notes" rows={3} placeholder="Write notes..." value={notes} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear notes"
          text="Clear notes"
          variant="ghost"
          size="small"
          onClick={() => notes.set("")}
        />
        <Text style={stateStyle}>{() => "notes: " + (notes.get() || "(empty)")}</Text>
      </Row>
    </Column>
  );
});
