import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcStatusDot } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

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
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { bodyStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <UIArcStatusDot tone="success" pulse label="Live" />
        <Text style={bodyStyle}>Live</Text>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <UIArcStatusDot tone="warning" breathe label="Syncing" />
        <Text style={bodyStyle}>Syncing</Text>
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
        <UIArcStatusDot tone="danger" label="Offline" />
        <Text style={bodyStyle}>Offline</Text>
      </Row>
    </Column>
  );
});
