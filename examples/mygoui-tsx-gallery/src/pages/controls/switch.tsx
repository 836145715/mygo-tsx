import { Column, Text } from "@mygo-tsx/core";
import { UIArcSwitch } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const switchMeta: ControlMeta = {
  summary: "Turn a setting on or off with a custom track and thumb.",
  code: [
    '<UIArcSwitch',
    '  label="Auto-save drafts"',
    "  checked={on}",
    "/>",
  ].join("\n"),
  api: [
    { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Drives the switch state." },
    { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
    { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new on/off value." },
    { name: "description", type: "Reactive<string>", defaultValue: "—", description: "Optional secondary explanation below the label." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible name." },
  ],
  keyboard: [{ keys: "Space / Enter", description: "Change the setting." }],
  accessibility: "Keep the name stable as the value changes; role=switch reports on/off.",
  related: ["Checkbox", "Toggle"],
};

export function SwitchPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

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
}
