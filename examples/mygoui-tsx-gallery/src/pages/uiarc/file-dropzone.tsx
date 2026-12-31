import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcFileDropzone } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Dashed upload zone with live dragged-filename offer preview and native open-file dialog picker.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFileDropzone } from "mygoui-tsx";',
    "",
    'const picked = signal("No files selected yet");',
    "",
    '<UIArcFileDropzone',
    '  label="Drop files or click to browse"',
    '  hint="Supports PNG, SVG, Go, and JSON files"',
    "  showList={false}",
    "  onAdd={(paths) => picked.set(paths.length + ' file(s): ' + paths.join(', '))}",
    "/>",
  ].join("\n"),
  api: [
    { name: "label / hint", type: "Reactive<string>", defaultValue: "—", description: "Primary title and secondary instruction text." },
    { name: "files / defaultFiles", type: "Reactive<string[]> / string[]", defaultValue: "[]", description: "Attached file names." },
    { name: "accept", type: "Reactive<string>", defaultValue: "—", description: "File extension filter passed to the host picker." },
    { name: "pickOptions", type: "Record<string, unknown>", defaultValue: "—", description: "Native open dialog filters and multi-select configuration." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the file picker dialog." },
  ],
  accessibility: "The zone is a named button; dropped or picked paths flow through onAdd and preview as filename chips.",
  related: ["File upload", "Form & Field", "Input group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const picked = signal("No files selected yet");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcFileDropzone
        label="Drop files or click to browse"
        hint="Supports PNG, SVG, Go, and JSON files"
        showList={false}
        onAdd={(paths: string[]) =>
          picked.set(paths.length + " file(s): " + paths.join(", "))
        }
      />
      <Text style={stateStyle}>{() => picked.get()}</Text>
    </Column>
  );
});
