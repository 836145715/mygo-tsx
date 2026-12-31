import { Column, signal } from "@mygo-tsx/core";
import { UIArcFileUpload, type FileUploadItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Complete upload workflow combining FileDropzone with a reactive file queue, Progress bars, retry, and remove actions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFileUpload } from "mygoui-tsx";',
    "",
    "const files = signal([",
    '  { name: "design-tokens.json", size: "24 KB", status: "done", progress: 100 },',
    '  { name: "bundle-darwin-arm64.tar.gz", size: "8.0 MB", status: "uploading", progress: 62 },',
    '  { name: "oversized-video.mov", size: "90 MB", status: "error", error: "Exceeds 50 MB limit.", progress: 0 },',
    "]);",
    "",
    '<UIArcFileUpload label="Release assets" hint="Drop archives, manifests, or screenshots" files={files} />',
  ].join("\n"),
  api: [
    { name: "files / defaultValue", type: "Reactive<FileUploadItem[]> / FileUploadItem[]", defaultValue: "[]", description: "Upload queue with name, progress, status, size and error." },
    { name: "label / hint", type: "Reactive<string>", defaultValue: '"Upload files" / —', description: "Dropzone title and instruction text." },
    { name: "onAdd", type: "(paths: string[]) => void", defaultValue: "—", description: "Receives dropped or picked file paths." },
    { name: "onRemove / onRetry", type: "(name: string) => void", defaultValue: "—", description: "Notifies queue actions; retry leaves progress to the host." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused browse, retry or remove action." },
    { keys: "Tab", description: "Move through queue actions." },
  ],
  accessibility: "Each queue row exposes its filename and percentage; remove and retry actions include the filename in their name.",
  related: ["File dropzone", "Progress", "Action button"],
}, (_props: ControlPreviewProps): unknown => {
  const files = signal<FileUploadItem[]>([
    {
      name: "design-tokens.json",
      size: "24 KB",
      status: "done",
      progress: 100,
    },
    {
      name: "bundle-darwin-arm64.tar.gz",
      size: "8.0 MB",
      status: "uploading",
      progress: 62,
    },
    {
      name: "oversized-video.mov",
      size: "90 MB",
      status: "error",
      error: "Exceeds 50 MB limit.",
      progress: 0,
    },
  ]);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcFileUpload
        label="Release assets"
        hint="Drop archives, manifests, or screenshots"
        files={files}
      />
    </Column>
  );
});
