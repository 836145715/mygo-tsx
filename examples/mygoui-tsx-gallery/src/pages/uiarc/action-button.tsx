import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcActionButton, UIArcCheckbox } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Async-aware button with explicit Idle/Loading/Success/Error state machine, re-entry lock, and auto-reset.",
  code: [
    'import { UIArcActionButton } from "mygoui-tsx";',
    "",
    "<UIArcActionButton",
    '  label="Publish release"',
    "  variant=\"primary\"",
    "  action={async () => publishRelease()}",
    '  loadingLabel="Publishing..."',
    '  successLabel="Published"',
    '  errorLabel="Retry failed"',
    "/>",
  ].join("\n"),
  api: [
    { name: "action", type: "() => Promise<void> | void", defaultValue: "—", description: "Async callback driving Idle/Loading/Success/Error." },
    { name: "phase", type: "Reactive<ActionPhase>", defaultValue: "idle", description: "Optional external state machine signal." },
    { name: "loadingLabel / successLabel / errorLabel", type: "Reactive<string>", defaultValue: '— / "Done" / "Failed"', description: "Copy for each phase." },
    { name: "resetAfter", type: "number", defaultValue: "2200", description: "Auto-reset delay after completion (<=0 disables)." },
    { name: "minWidth", type: "number", defaultValue: "120", description: "Stable minimum width preventing layout jitter." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Trigger async callback when idle." },
  ],
  accessibility: "The label names the current phase action; icons are decorative and hidden from assistive technology.",
  related: ["Button", "Button group", "Copy button"],
}, (_props: ControlPreviewProps): unknown => {
  const shouldFail = signal(false);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
        <UIArcActionButton
          label="Publish release"
          text="Publish release"
          variant="primary"
          action={() =>
            new Promise<void>((resolve, reject) => {
              setTimeout(() => {
                if (shouldFail.get()) reject(new Error("upstream timeout"));
                else resolve();
              }, 350);
            })
          }
          loadingLabel="Publishing..."
          successLabel="Published"
          errorLabel="Retry failed"
        />
        <UIArcCheckbox label="Simulate error" checked={shouldFail} />
      </Row>
    </Column>
  );
});
