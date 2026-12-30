import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcCopyButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Copy a value to the clipboard and confirm with a copied label.",
  code: [
    'import { UIArcCopyButton } from "mygoui-tsx";',
    "",
    "<UIArcCopyButton",
    '  text="docs.example/guide"',
    '  onCopy={(text) => console.log("copied", text)}',
    "/>",
  ].join("\n"),
  api: [
    { name: "text", type: "Reactive<string>", defaultValue: "—", description: "Value handed to the copy callback." },
    { name: "label / copiedLabel", type: "Reactive<string>", defaultValue: '"Copy" / "Copied"', description: "Action copy before and after copying." },
    { name: "onCopy", type: "(text: string) => void", defaultValue: "—", description: "Invoked with the text when the action is activated." },
    { name: "onCopiedChange", type: "(copied: boolean) => void", defaultValue: "—", description: "Observes copied confirmation state." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused copy button." },
  ],
  accessibility: "The button announces its current label (Copy or Copied) and supports native keyboard activation.",
  related: ["Button", "Action button", "Code block"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const copied = signal("(none)");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcCopyButton text="docs.example/guide" onCopy={(text) => copied.set(text)} />
        <UIArcButton
          label="Reset copy"
          text="Reset copy"
          variant="ghost"
          size="small"
          onClick={() => copied.set("(none)")}
        />
      </Row>
      <Text style={stateStyle}>{() => "copied: " + copied.get()}</Text>
    </Column>
  );
});
