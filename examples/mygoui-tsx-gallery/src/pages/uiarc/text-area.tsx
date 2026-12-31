import { Column, signal } from "@mygo-tsx/core";
import { UIArcTextArea } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Multi-line editor with generous 110px minimum height and crisp Focus border transition.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTextArea } from "mygoui-tsx";',
    "",
    'const bio = signal("Native desktop & WebAssembly UI kit built on MyGo.");',
    "",
    '<UIArcTextArea label="Description" placeholder="Write a concise summary..." value={bio} />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Reactive multi-line text buffer." },
    { name: "label / placeholder", type: "Reactive<string>", defaultValue: "—", description: "Accessible label and empty hint." },
    { name: "rows", type: "Reactive<number>", defaultValue: "3", description: "Initial visible line count." },
    { name: "maxLength / readOnly", type: "Reactive", defaultValue: "—", description: "Optional character limit and read-only mode." },
  ],
  keyboard: [
    { keys: "Enter", description: "Insert newline." },
  ],
  accessibility: "A native multiline textbox (TextArea) owns caret movement, selection and the label association.",
  related: ["Text input", "Field", "Input group"],
}, (_props: ControlPreviewProps): unknown => {
  const bio = signal("Native desktop & WebAssembly UI kit built on MyGo.");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcTextArea
        label="Description"
        placeholder="Write a concise summary..."
        value={bio}
        rows={3}
        style={{ w: "fill" }}
      />
    </Column>
  );
});
