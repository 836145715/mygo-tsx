import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcConfirmMorph } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Morph a destructive action into an inline confirm and cancel choice.",
  code: [
    'import { UIArcConfirmMorph } from "mygoui-tsx";',
    "",
    "<UIArcConfirmMorph",
    '  label="Delete workspace"',
    '  confirmLabel="Confirm delete"',
    '  cancelLabel="Cancel"',
    "  onConfirm={() => remove()}",
    "/>",
  ].join("\n"),
  api: [
    { name: "label / confirmLabel / cancelLabel", type: "Reactive<string>", defaultValue: '"Delete" / "Confirm" / "Cancel"', description: "Copy for idle, confirm and cancel actions." },
    { name: "armed / defaultArmed", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Whether the confirm choice is revealed." },
    { name: "onArm / onCancel / onConfirm", type: "() => void", defaultValue: "—", description: "Lifecycle callbacks for arming, cancelling and confirming." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between confirm and cancel choices." },
    { keys: "Enter / Space", description: "Activate the focused action." },
  ],
  accessibility: "The idle button and armed confirm/cancel buttons use clear action labels; arming is announced through the changed button set.",
  related: ["Alert dialog", "Button", "Confirm button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const status = signal("idle");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcConfirmMorph
        label="Delete workspace"
        confirmLabel="Confirm delete"
        cancelLabel="Cancel"
        onArm={() => status.set("armed")}
        onCancel={() => status.set("idle")}
        onConfirm={() => status.set("confirmed")}
      />
      <Text style={stateStyle}>{() => "confirm: " + status.get()}</Text>
    </Column>
  );
});
