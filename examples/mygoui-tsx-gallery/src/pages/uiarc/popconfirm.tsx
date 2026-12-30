import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcPopconfirm } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Confirm a destructive action in an inline popover.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcPopconfirm } from "mygoui-tsx";',
    "",
    'const last = signal("none");',
    "",
    '<UIArcPopconfirm triggerLabel="Delete draft" title="Delete draft?" destructive',
    '  message="This cannot be undone." confirmLabel="Delete"',
    '  onConfirm={() => last.set("confirmed")} onCancel={() => last.set("cancelled")} />',
  ].join("\n"),
  api: [
    { name: "triggerLabel", type: "Reactive<string>", defaultValue: "—", description: "Trigger button caption and accessible name." },
    { name: "title / message", type: "Reactive<string>", defaultValue: "—", description: "Confirmation heading and detail copy." },
    { name: "confirmLabel / cancelLabel", type: "Reactive<string>", defaultValue: "Confirm / Cancel", description: "Action button captions." },
    { name: "destructive", type: "boolean", defaultValue: "false", description: "Danger styling for the trigger and confirm button." },
    { name: "onConfirm / onCancel", type: "() => void", defaultValue: "—", description: "Runs before the popconfirm closes." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls popconfirm visibility." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open from the trigger; activate confirm or cancel." },
    { keys: "Escape", description: "Dismiss the popconfirm without confirming." },
    { keys: "Tab", description: "Reach Confirm and Cancel inside the panel." },
  ],
  accessibility: "The anchored panel uses the native popover layer with role=dialog named by its title, Escape and outside-press dismissal; the trigger and action buttons are named buttons and destructive styling uses the danger token.",
  related: ["Alert Dialog", "Popover", "Split Button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const last = signal("none");
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcPopconfirm
        triggerLabel="Delete draft"
        title="Delete draft?"
        message="This cannot be undone."
        destructive
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={() => last.set("confirmed")}
        onCancel={() => last.set("cancelled")}
      />
      <Text style={stateStyle}>{() => "popconfirm: " + last.get()}</Text>
    </Column>
  );
});
