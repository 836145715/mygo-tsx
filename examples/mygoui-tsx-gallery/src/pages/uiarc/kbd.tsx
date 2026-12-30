import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcKbd } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Display keyboard shortcuts as flat keycaps or subtle inline hints.",
  code: [
    'import { UIArcKbd } from "mygoui-tsx";',
    "",
    '<UIArcKbd>Ctrl K</UIArcKbd>',
    '<UIArcKbd subtle>Esc</UIArcKbd>',
  ].join("\n"),
  api: [
    { name: "children / text", type: "string | number", defaultValue: "—", description: "Keycap label such as Ctrl K or Esc." },
    { name: "subtle", type: "boolean", defaultValue: "false", description: "Render as a muted inline shortcut hint." },
  ],
  keyboard: [{ keys: "Tab", description: "Keycaps are descriptive, not interactive." }],
  accessibility: "Keycaps announce their shortcut text as a label; they are not focusable.",
  related: ["Badge", "Slot text", "Foundations"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
        <UIArcKbd>Ctrl</UIArcKbd>
        <UIArcKbd>Shift</UIArcKbd>
        <UIArcKbd>K</UIArcKbd>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <Text style={bodyStyle}>Open command palette</Text>
        <UIArcKbd>Ctrl K</UIArcKbd>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <Text style={bodyStyle}>Close dialog</Text>
        <UIArcKbd subtle>Esc</UIArcKbd>
      </Row>
      <Text style={stateStyle}>{() => "kbd: Ctrl + Shift + K"}</Text>
    </Column>
  );
});
