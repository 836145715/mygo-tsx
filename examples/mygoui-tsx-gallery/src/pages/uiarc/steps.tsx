import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSteps } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const STEPS = [
  { id: "plan", label: "Workspace", description: "Name and region" },
  { id: "auth", label: "Access keys", description: "Token scopes" },
  { id: "ship", label: "Deploy", description: "Verify rollout" },
];

export default defineControlPage({
  summary: "Horizontal and vertical multi-step wizard indicator with completed checkmarks, current ring, and error states.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcButton, UIArcSteps } from "mygoui-tsx";',
    "",
    "const step = signal(1);",
    "",
    '<UIArcSteps label="Setup progress" steps={steps} current={step} onChange={step.set} />',
    '<UIArcButton label="Back" text="Back" variant="secondary" size="small" disabled={() => step.get() <= 0} onClick={() => step.set(Math.max(0, step.get() - 1))} />',
    '<UIArcButton label="Next step" text="Next step" variant="primary" size="small" disabled={() => step.get() >= 3} onClick={() => step.set(Math.min(3, step.get() + 1))} />',
  ].join("\n"),
  api: [
    { name: "steps", type: "Reactive<StepItem[]>", defaultValue: "—", description: "Steps with label, optional description and disabled flag." },
    { name: "current / defaultCurrent", type: "Reactive<number> / number", defaultValue: "0", description: "Zero-based current step index; len completes all." },
    { name: "onChange", type: "(index: number) => void", defaultValue: "—", description: "Reports clicked step changes." },
    { name: "clickable / orientation", type: "boolean / horizontal|vertical", defaultValue: "true / horizontal", description: "Enable step activation and choose layout." },
  ],
  keyboard: [
    { keys: "Arrows / Home / End", description: "Move focus between step triggers." },
    { keys: "Enter / Space", description: "Return to a completed step." },
  ],
  accessibility: "The step list is a named list of list items; clickable steps are buttons exposing selected state, completed steps use a check mark and disabled steps cannot activate.",
  related: ["Pagination", "Breadcrumb", "Tabs"],
}, (_props: ControlPreviewProps): unknown => {
  const current = signal(1);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcSteps
        label="Setup progress"
        steps={STEPS}
        current={current}
        onChange={(next: number) => current.set(next)}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <UIArcButton
          label="Back"
          text="Back"
          variant="secondary"
          size="small"
          disabled={() => current.get() <= 0}
          onClick={() => current.set(Math.max(0, current.get() - 1))}
        />
        <UIArcButton
          label="Next step"
          text="Next step"
          variant="primary"
          size="small"
          disabled={() => current.get() >= STEPS.length}
          onClick={() => current.set(Math.min(STEPS.length, current.get() + 1))}
        />
      </Row>
    </Column>
  );
});
