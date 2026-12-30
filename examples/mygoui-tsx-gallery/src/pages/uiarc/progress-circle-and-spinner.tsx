import { Row, signal } from "@mygo-tsx/core";
import { UIArcProgressCircle, UIArcSpinner } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Vector ring ProgressCircle with optional center percentage and fluid rotating Spinner.",
  code: [
    'import { UIArcProgressCircle, UIArcSpinner } from "mygoui-tsx";',
    "",
    '<UIArcProgressCircle value={0.75} label="Syncing" showValue />',
    '<UIArcSpinner size="medium" label="Loading data" />',
  ].join("\n"),
  api: [
    { name: "ProgressCircle", type: "value, label, options", defaultValue: "44 / 4", description: "Configurable Size, Stroke, Tone, ShowValue" },
    { name: "SpinnerWith", type: "func(Size, label)", defaultValue: "medium", description: "Small, Medium, or Large rotating spinner" },
  ],
  keyboard: [{ keys: "Tab", description: "Progress indicators are passive; spinners expose progress semantics." }],
  accessibility: "The ring exposes role=progressbar named by label; spinners expose native progress semantics.",
  related: ["Progress & Meter", "Skeleton & Loading", "Foundations"],
}, (_props: ControlPreviewProps): unknown => {
  const buildPct = signal(0.72);
  const memPct = signal(0.4);
  return (
    <Row style={{ direction: "horizontal", gap: 20, align: "center", wrap: true }}>
      <UIArcProgressCircle
        value={buildPct}
        label="Build progress"
        size={56}
        stroke={5}
        showValue
        tone="success"
      />
      <UIArcProgressCircle
        value={memPct}
        label="Memory"
        size={56}
        stroke={5}
        showValue
        tone="sky"
      />
      <UIArcSpinner size="small" label="Small spinner" />
      <UIArcSpinner size="medium" label="Medium spinner" />
      <UIArcSpinner size="large" label="Large spinner" />
    </Row>
  );
});
