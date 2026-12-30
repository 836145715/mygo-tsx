import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcFileDropzone } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Browse and manage a list of attached files in a dropzone.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFileDropzone } from "mygoui-tsx";',
    "",
    'const files = signal(["spec.pdf", "logo.png"]);',
    "",
    '<UIArcFileDropzone label="Attachments" files={files} accept=".pdf,.png" />',
  ].join("\n"),
  api: [
    { name: "files / defaultFiles", type: "Reactive<string[]> / string[]", defaultValue: "[]", description: "Attached file names." },
    { name: "accept", type: "Reactive<string>", defaultValue: "—", description: "Hint text describing accepted file types." },
    { name: "onBrowse / onRemove / onClear", type: "callbacks", defaultValue: "—", description: "Hooks for host picker and list changes." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused browse zone or file action." },
    { keys: "Tab", description: "Move between browse, remove and clear controls." },
  ],
  accessibility: "The zone is a named button and each attached file has a Remove <name> action; files live in a named group.",
  related: ["File upload", "Form & Field", "Input group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const files = signal(["spec.pdf", "logo.png"]);
  const browsed = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcFileDropzone
        label="Attachments"
        files={files}
        accept=".pdf,.png"
        browseLabel="Browse files"
        clearLabel="Clear files"
        onBrowse={() => browsed.set(browsed.get() + 1)}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset files"
          text="Reset files"
          variant="ghost"
          size="small"
          onClick={() => files.set(["spec.pdf", "logo.png"])}
        />
        <Text style={stateStyle}>
          {() => "files: " + (files.get().join(",") || "(none)") + " / browse: " + browsed.get()}
        </Text>
      </Row>
    </Column>
  );
});
