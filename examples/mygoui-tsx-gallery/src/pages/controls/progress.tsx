import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcCheckbox, UIArcProgress } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Report completion of an ongoing task.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcProgress } from "mygoui-tsx";',
    "",
    'const progress = signal(1 / 3);',
    "",
    '<UIArcProgress label="Newsletter" value={progress} showValue />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "0", description: "Completion fraction within min..max." },
    { name: "min / max", type: "Reactive<number>", defaultValue: "0 / 1", description: "Range bounds; values clamp visually to 0..1." },
    { name: "showValue / format", type: "boolean / (value, ratio) => string", defaultValue: "false / percentage", description: "Show the header row and format its visible value." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the task independently of its percentage." },
  ],
  keyboard: [
    { keys: "Tab", description: "Progress bars are informational and not focusable by default." },
  ],
  accessibility: "The root exposes role=progressbar named by the label; visible percentage text carries the value. Native value/range binding is pending (G15).",
  related: ["Meter", "Spinner", "Progress & Meter (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const writeDraft = signal(true);
  const addPhotos = signal(false);
  const reviewCopy = signal(false);
  const count = () => Number(writeDraft.get()) + Number(addPhotos.get()) + Number(reviewCopy.get());
  const progress = () => count() / 3;
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcProgress label="Newsletter" value={progress} showValue />
      <Column style={{ gap: 6, align: "start" }}>
        <UIArcCheckbox label="Write draft" checked={writeDraft} onChange={(next: boolean) => writeDraft.set(next)} />
        <UIArcCheckbox label="Add photos" checked={addPhotos} onChange={(next: boolean) => addPhotos.set(next)} />
        <UIArcCheckbox label="Review copy" checked={reviewCopy} onChange={(next: boolean) => reviewCopy.set(next)} />
      </Column>
      <Text style={stateStyle}>{() => "progress: " + Math.round(progress() * 100) + "%"}</Text>
    </Column>
  );
});
