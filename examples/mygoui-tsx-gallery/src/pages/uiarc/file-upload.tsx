import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcFileUpload, type FileUploadItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Track upload progress with retry and remove actions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFileUpload } from "mygoui-tsx";',
    "",
    "const files = signal([",
    '  { name: "brief.pdf", progress: 100, status: "done" },',
    '  { name: "archive.zip", progress: 0, status: "error" },',
    "]);",
    "",
    '<UIArcFileUpload label="Uploads" files={files} onRetry={(name) => retry(name)} />',
  ].join("\n"),
  api: [
    { name: "files / defaultValue", type: "Reactive<FileUploadItem[]> / FileUploadItem[]", defaultValue: "[]", description: "Upload queue with name, progress and status." },
    { name: "onBrowse", type: "() => void", defaultValue: "—", description: "Invoked by the Browse files action." },
    { name: "onRemove / onRetry", type: "(name: string) => void", defaultValue: "—", description: "Notifies queue actions; retry leaves progress to the host." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused browse, retry or remove action." },
    { keys: "Tab", description: "Move through queue actions." },
  ],
  accessibility: "Each queue row exposes its filename and percentage; remove and retry actions include the filename in their name.",
  related: ["File dropzone", "Progress", "Action button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const initial: FileUploadItem[] = [
    { name: "brief.pdf", progress: 100, status: "done" },
    { name: "archive.zip", progress: 0, status: "error" },
  ];
  const files = signal<FileUploadItem[]>(initial.map((item) => ({ ...item })));
  const browsed = signal(0);
  const retried = signal("(none)");
  const reset = () => {
    files.set(initial.map((item) => ({ ...item })));
    browsed.set(0);
    retried.set("(none)");
  };
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcFileUpload
        label="Uploads"
        files={files}
        browseLabel="Browse files"
        onBrowse={() => browsed.set(browsed.get() + 1)}
        onRetry={(name) => {
          retried.set(name);
          files.set(
            files.get().map((item) =>
              item.name === name
                ? { ...item, status: "uploading" as const, progress: 25 }
                : item
            )
          );
        }}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset uploads"
          text="Reset uploads"
          variant="ghost"
          size="small"
          onClick={reset}
        />
        <Text style={stateStyle}>
          {() =>
            "files: " +
            (files.get().map((f) => f.name).join(",") || "(none)") +
            " / browse: " +
            browsed.get() +
            " / retried: " +
            retried.get()
          }
        </Text>
      </Row>
    </Column>
  );
});
