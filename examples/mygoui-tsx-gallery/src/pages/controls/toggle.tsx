import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcIcon, UIArcToggle } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Keep an action pressed until it is activated again.",
  code: [
    '<UIArcToggle label="Pin note" checked={pinned}>',
    '  <UIArcIcon name="Pin" size={14} accessHidden />',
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
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const pinned = signal(false);
    return (
      <Column style={{ w: "fill", gap: 12, align: "start" }}>
        <UIArcToggle label="Pin note" checked={pinned} style={{ alignSelf: "start" }}>
          <UIArcIcon name="Pin" size={14} accessHidden />
          <Text style={{ noWrap: true, shrink: 0 }}>Pin note</Text>
        </UIArcToggle>
      </Column>
    );
  }

  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcToggle label="Pin note" checked={signals.togglePinned} />
      <Text style={stateStyle}>
        {() => "toggle: " + (signals.togglePinned.get() ? "on" : "off")}
      </Text>
    </Column>
  );
});
