import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcProgress } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const progressMeta: ControlMeta = {
  summary: "Report completion of an ongoing task.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcProgress } from "mygoui-tsx";',
    "",
    "const progress = signal(0.35);",
    "",
    '<UIArcProgress label="Uploading build" value={progress} format={(v) => Math.round(v * 100) + "%"} />',
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<number>", defaultValue: "0", description: "Completion fraction within min..max." },
    { name: "min / max", type: "Reactive<number>", defaultValue: "0 / 1", description: "Range bounds; values clamp visually to 0..1." },
    { name: "format", type: "(value, ratio) => string", defaultValue: "percentage", description: "Formats the visible progress text." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the task independently of its percentage." },
  ],
  keyboard: [
    { keys: "Tab", description: "Progress bars are informational and not focusable by default." },
  ],
  accessibility: "The root exposes role=progressbar named by the label; visible percentage text carries the value. Native value/range binding is pending (G15).",
  related: ["Meter", "Spinner", "Progress & Meter (UIArc)"],
};

export function ProgressPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const progress = signal(0.35);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcProgress
        label="Uploading build"
        value={progress}
        format={(v: number) => Math.round(v * 100) + "%"}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Advance progress"
          text="Advance progress"
          variant="secondary"
          size="small"
          onClick={() => progress.update((v) => Math.min(1, v + 0.25))}
        />
        <UIArcButton
          label="Reset progress"
          text="Reset progress"
          variant="ghost"
          size="small"
          onClick={() => progress.set(0)}
        />
        <Text style={stateStyle}>
          {() => "progress: " + Math.round(progress.get() * 100) + "%"}
        </Text>
      </Row>
    </Column>
  );
}
