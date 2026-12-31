import { Column } from "@mygo-tsx/core";
import { UIArcStatusDot } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Semantic indicator dot with optional Pulse ripple (live) and Breathe opacity animation (syncing).",
  code: [
    'import { UIArcStatusDot } from "mygoui-tsx";',
    "",
    '<UIArcStatusDot tone="success" pulse label="Connected" />',
  ].join("\n"),
  api: [
    { name: "Tone", type: "BadgeTone", defaultValue: "neutral", description: "Semantic or categorical dot color" },
    { name: "Pulse / Breathe", type: "boolean", defaultValue: "false", description: "Respects ReduceMotion automatically" },
  ],
  keyboard: [{ keys: "Tab", description: "Status dots are not focusable." }],
  accessibility: "Unlabelled dots expose role=status named Status; visible labels name the status inline.",
  related: ["Badge", "Alert", "Avatar"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcStatusDot tone="success" pulse label="Live" />
      <UIArcStatusDot tone="warning" breathe label="Syncing" />
      <UIArcStatusDot tone="danger" label="Offline" />
    </Column>
  );
});
