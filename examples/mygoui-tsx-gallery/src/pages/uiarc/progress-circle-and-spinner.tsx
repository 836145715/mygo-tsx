import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcProgressCircle, UIArcSpinner } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Combine a circular completion ring with native spinners for pending work.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcProgressCircle, UIArcSpinner } from "mygoui-tsx";',
    "",
    "const value = signal(0.65);",
    "",
    '<UIArcProgressCircle value={value} label="Upload progress" />',
    '<UIArcSpinner label="Syncing" />',
  ].join("\n"),
  api: [
    { name: "value / min / max", type: "Reactive<number>", defaultValue: "0 / 0 / 1", description: "Ring completion value." },
    { name: "size / stroke", type: "number", defaultValue: "72 / 6", description: "Ring diameter and stroke width." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Accessible progressbar name." },
  ],
  keyboard: [{ keys: "Tab", description: "Progress indicators are passive; spinners expose progress semantics." }],
  accessibility: "The ring exposes role=progressbar named by label; spinners expose native progress semantics.",
  related: ["Progress & Meter", "Skeleton & Loading", "Foundations"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const value = signal(0.65);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 14, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 20, align: "center", wrap: true }}>
        <UIArcProgressCircle value={value} label="Upload progress" />
        <Column style={{ gap: 10, align: "start" }}>
          <Row style={{ gap: 10, align: "center" }}>
            <UIArcSpinner size="small" label="Loading small" />
            <UIArcSpinner size="medium" label="Loading medium" />
            <UIArcSpinner size="large" label="Loading large" />
          </Row>
          <Text style={stateStyle}>{() => "circle: " + Math.round(value.get() * 100) + "%"}</Text>
        </Column>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Advance progress"
          text="Advance progress"
          variant="secondary"
          size="small"
          onClick={() => value.update((v) => Math.min(1, v + 0.25))}
        />
        <UIArcButton label="Reset progress" text="Reset progress" variant="ghost" size="small" onClick={() => value.set(0)} />
      </Row>
    </Column>
  );
});
