import { Column, Text } from "@mygo-tsx/core";
import { UIArcToggle } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toggleMeta: ControlMeta = {
  summary: "Keep a button pressed until the next activation.",
  code: [
    '<UIArcToggle label="Pin note" checked={pinned}>',
    "  <Text>Pin note</Text>",
    "</UIArcToggle>",
  ].join("\n"),
  api: [
    { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks whether the button is pressed." },
    { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new pressed state." },
    { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
  ],
  keyboard: [{ keys: "Space / Enter", description: "Change the pressed state." }],
  accessibility: "Use a stable label so the pressed state (role=togglebutton) carries the change.",
  related: ["Toggle Group", "Button", "Toolbar"],
};

export function TogglePreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcToggle label="Pin note" checked={signals.togglePinned} />
      <Text style={stateStyle}>
        {() => "toggle: " + (signals.togglePinned.get() ? "on" : "off")}
      </Text>
    </Column>
  );
}
