import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcSwitch } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Borderless pill toggle using Control tokens with smooth spring thumb translation.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSwitch } from "mygoui-tsx";',
    "",
    "const enabled = signal(true);",
    "",
    '<UIArcSwitch label="Live reload" checked={enabled}',
    '  description="Rebuild views automatically on save." />',
  ].join("\n"),
  api: [
    { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Drives the switch state." },
    { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
    { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new on/off value." },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Optional secondary explanation below the label." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible name." },
  ],
  keyboard: [{ keys: "Space / Enter", description: "Toggle the switch." }],
  accessibility: "Keep the name stable as the value changes; role=switch reports on/off.",
  related: ["Checkbox", "Toggle"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const sync = signal(true);
    const telemetry = signal(false);
    return (
      <Column style={{ w: "fill", gap: 14, align: "start" }}>
        <UIArcSwitch
          label="Sync preferences across devices"
          description="Theme, density, and pinned shortcuts stay synchronized."
          checked={sync}
        />
        <UIArcSwitch
          label="Diagnostic telemetry"
          checked={telemetry}
        />
      </Column>
    );
  }

  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcSwitch
        label="Auto-save drafts"
        checked={signals.switchOn}
        trackLabel="switch-track"
      />
      <Text style={stateStyle}>
        {() => "switch: " + (signals.switchOn.get() ? "on" : "off")}
      </Text>
    </Column>
  );
});
