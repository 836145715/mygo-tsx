import { Column, Text, signal } from "@mygo-tsx/core";
import {
  UIArcCheckbox,
  UIArcTriStateCheckbox,
  type HeadlessCheckState,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Binary and tri-state selection control with optional supporting description and top-aligned optical mark.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCheckbox, UIArcTriStateCheckbox } from "mygoui-tsx";',
    "",
    "const agree = signal(true);",
    'const tri = signal<HeadlessCheckState>("mixed");',
    "",
    '<UIArcCheckbox label="Enable automatic backups" checked={agree}',
    '  description="Snapshots are encrypted before upload." />',
    '<UIArcTriStateCheckbox label="Workspace permissions (mixed)" state={tri} />',
  ].join("\n"),
  api: [
    { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks the checked state (controlled, signal or uncontrolled)." },
    { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
    { name: "mixed", type: "Reactive<boolean>", defaultValue: "false", description: "Exposes aria-checked=mixed; pair with UIArcTriStateCheckbox." },
    { name: "state", type: "Reactive<HeadlessCheckState>", defaultValue: '"off"', description: "Tri-state value: off, on or mixed." },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Optional muted helper line under the label." },
    { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
  ],
  keyboard: [{ keys: "Space", description: "Toggle the check mark." }],
  accessibility: "Use UIArcTriStateCheckbox to announce a mixed selection.",
  related: ["Checkbox Group", "Switch", "Toggle"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcCheckbox
          label="Email release summaries"
          description="Sent once a week with build and dependency notes."
          checked={signal(true)}
        />
        <UIArcCheckbox label="Require hardware security key" checked={signal(false)} />
        <UIArcTriStateCheckbox
          label="Workspace permissions (mixed)"
          state={signal<HeadlessCheckState>("mixed")}
        />
      </Column>
    );
  }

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
});
