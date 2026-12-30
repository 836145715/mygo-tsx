import { Column, Row } from "@mygo-tsx/core";
import { UIArcKbd } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Flat, vertically centered keycaps (Kbd) and borderless inline shortcut hints (KbdSubtle).",
  code: [
    'import { UIArcKbd } from "mygoui-tsx";',
    "",
    '<UIArcKbd>Ctrl K</UIArcKbd>',
    '<UIArcKbd subtle>Ctrl K</UIArcKbd>',
  ].join("\n"),
  api: [
    { name: "Kbd", type: "func(shortcut, override)", defaultValue: "—", description: "Flat 1px bordered keycap" },
    { name: "KbdSubtle", type: "func(shortcut, override)", defaultValue: "—", description: "Minimal borderless muted hint" },
    { name: "KbdText", type: "func(string, options)", defaultValue: "—", description: "Renders arbitrary shortcut string" },
  ],
  keyboard: [{ keys: "Tab", description: "Keycaps are descriptive, not interactive." }],
  accessibility: "Keycaps announce their shortcut text as a label; they are not focusable.",
  related: ["Badge", "Slot text", "Foundations"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
        <UIArcKbd>Ctrl K</UIArcKbd>
        <UIArcKbd>Ctrl Shift P</UIArcKbd>
        <UIArcKbd>ESC</UIArcKbd>
        <UIArcKbd subtle>Ctrl K</UIArcKbd>
      </Row>
    </Column>
  );
});
