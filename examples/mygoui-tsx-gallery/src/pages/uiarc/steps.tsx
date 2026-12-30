import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcSteps } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const STEPS = [
  { id: "details", label: "Details", description: "Name and owner" },
  { id: "payment", label: "Payment", description: "Billing method" },
  { id: "review", label: "Review", description: "Confirm and publish" },
];

export default defineControlPage({
  summary: "Track multi-step progress with numbered markers, completion states and clickable steps.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSteps } from "mygoui-tsx";',
    "",
    "const step = signal(0);",
    "",
    '<UIArcSteps steps={steps} current={step} onChange={step.set} />',
  ].join("\n"),
  api: [
    { name: "steps", type: "Reactive<StepItem[]>", defaultValue: "—", description: "Steps with label, optional description and disabled flag." },
    { name: "current / defaultCurrent", type: "Reactive<number> / number", defaultValue: "0", description: "Zero-based current step index." },
    { name: "onChange", type: "(index: number) => void", defaultValue: "—", description: "Reports clicked step changes." },
    { name: "clickable / orientation", type: "boolean / horizontal|vertical", defaultValue: "true / horizontal", description: "Enable step activation and choose layout." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across clickable step buttons." },
    { keys: "Enter / Space", description: "Select the focused step." },
  ],
  accessibility: "The step list is a named list of list items; clickable steps are buttons exposing selected state, completed steps use a check mark and disabled steps cannot activate.",
  related: ["Pagination", "Breadcrumb", "Tabs"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const current = signal(0);
  const name = () => STEPS[current.get()]?.label || "";
  return (
    <Column style={{ w: "fill", maxW: 600, gap: 10, align: "start" }}>
      <UIArcSteps
        label="Checkout steps"
        steps={STEPS}
        current={current}
        onChange={(next) => current.set(next)}
      />
      <Text style={stateStyle}>{() => "step: " + current.get() + " / " + name()}</Text>
    </Column>
  );
});
