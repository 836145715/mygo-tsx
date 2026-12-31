import { Column, Row } from "@mygo-tsx/core";
import { UIArcConfirmMorph } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "In-place morphing confirmation pill that expands smoothly into Confirm/Cancel without a modal dialog.",
  code: [
    'import { UIArcConfirmMorph } from "mygoui-tsx";',
    "",
    "<UIArcConfirmMorph",
    '  label="Delete workspace"',
    '  prompt="Delete?"',
    '  confirmLabel="Delete"',
    '  doneLabel="Deleted"',
    "  destructive",
    "  onConfirm={() => deleteWorkspace()}",
    "/>",
  ].join("\n"),
  api: [
    { name: "label / confirmLabel / cancelLabel", type: "Reactive<string>", defaultValue: '"Delete" / "Confirm" / "Cancel"', description: "Copy for idle, confirm and cancel actions." },
    { name: "prompt / doneLabel", type: "Reactive<string>", defaultValue: "—", description: "Inline prompt and completion copy." },
    { name: "destructive", type: "boolean", defaultValue: "false", description: "Uses the high-contrast danger confirm face." },
    { name: "onArm / onCancel / onConfirm", type: "() => void", defaultValue: "—", description: "Lifecycle callbacks for arming, cancelling and confirming." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open confirmation pill or activate focused choice." },
    { keys: "Escape", description: "Cancel confirmation and return focus to trigger." },
  ],
  accessibility: "The idle button and armed confirm/cancel buttons use clear action labels; arming is announced through the changed button set.",
  related: ["Alert dialog", "Button", "Confirm button"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
        <UIArcConfirmMorph
          label="Delete workspace"
          icon="Trash2"
          prompt="Delete?"
          confirmLabel="Delete"
          doneLabel="Deleted"
          destructive
          onConfirm={() =>
            new Promise<void>((resolve) => {
              setTimeout(resolve, 280);
            })
          }
        />
        <UIArcConfirmMorph
          label="Reset tokens"
          icon="RotateCcw"
          prompt="Reset to defaults?"
          confirmLabel="Reset"
        />
      </Row>
    </Column>
  );
});
