import { Column, Text } from "@mygo-tsx/core";
import { UIArcCheckbox, UIArcTriStateCheckbox } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const checkboxMeta: ControlMeta = {
  summary: "Bind a custom check mark to a boolean signal.",
  code: [
    '<UIArcCheckbox',
    '  label="Include attachments"',
    "  checked={checked}",
    "  description=\"Attach the current draft to the email\"",
    "/>",
    "",
    '<UIArcTriStateCheckbox label="Partial selection" state={mixedState} />',
  ].join("\n"),
  api: [
    { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks the checked state (controlled, signal or uncontrolled)." },
    { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
    { name: "mixed", type: "Reactive<boolean>", defaultValue: "false", description: "Exposes aria-checked=mixed; pair with UIArcTriStateCheckbox." },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Optional muted helper line under the label." },
    { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
  ],
  keyboard: [{ keys: "Space / Enter", description: "Toggle the check mark." }],
  accessibility: "Use UIArcTriStateCheckbox to announce a mixed selection.",
  related: ["Checkbox Group", "Switch", "Toggle"],
};

export function CheckboxPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcCheckbox
        label="Include attachments"
        checked={signals.checkbox}
        markLabel="checkbox-box"
      />
      <Text style={stateStyle}>
        {() => "checkbox: " + (signals.checkbox.get() ? "on" : "off")}
      </Text>
      <UIArcTriStateCheckbox
        label="Partial selection"
        state={signals.checkboxTri}
        markLabel="tristate-box"
      />
      <Text style={stateStyle}>
        {() => "tri-state: " + signals.checkboxTri.get()}
      </Text>
    </Column>
  );
}
