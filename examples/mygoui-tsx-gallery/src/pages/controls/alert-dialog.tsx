import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcAlertDialog } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Ask for an explicit decision before a consequential action.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcAlertDialog } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    'const result = signal("none");',
    "",
    "<UIArcAlertDialog",
    '  triggerLabel="Delete project" title="Delete project?"',
    '  message="This action cannot be undone."',
    '  confirmLabel="Delete" cancelLabel="Cancel" destructive',
    '  open={open} onConfirm={() => result.set("confirmed")} onCancel={() => result.set("cancelled")}',
    "/>",
  ].join("\n"),
  api: [
    { name: "title / message", type: "Reactive<string>", defaultValue: "—", description: "Question heading and consequence explanation." },
    { name: "confirmLabel / cancelLabel", type: "Reactive<string>", defaultValue: "Confirm / Cancel", description: "Action button captions." },
    { name: "destructive", type: "boolean", defaultValue: "false", description: "Styles the confirm action with the danger token." },
    { name: "onConfirm / onCancel", type: "() => void", defaultValue: "—", description: "Run before closing the alert." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports open and Escape dismissal." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss choosing no action." },
    { keys: "Tab / Shift+Tab", description: "Move between Cancel and Confirm." },
    { keys: "Enter / Space", description: "Activate the focused decision button." },
  ],
  accessibility: "The Overlay modal exposes role=alertdialog named by the title; the w420 r24 p22 panel autofocuses Cancel for destructive decisions, uses token destructive ink and closes on Escape without confirming.",
  related: ["Dialog", "Drawer", "Alert dialog (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  const result = signal("none");
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcAlertDialog
        triggerLabel="Delete project"
        title="Delete project?"
        message="This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        open={open}
        onConfirm={() => result.set("confirmed")}
        onCancel={() => result.set("cancelled")}
      />
      <Text style={stateStyle}>{() => "alert: " + result.get()}</Text>
    </Column>
  );
});
