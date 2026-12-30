import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcBadge } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Label status, categories and counts with soft-tinted badges.",
  code: [
    'import { UIArcBadge } from "mygoui-tsx";',
    "",
    '<UIArcBadge tone="success" dot>Ready</UIArcBadge>',
    '<UIArcBadge tone="danger" pill>3 alerts</UIArcBadge>',
  ].join("\n"),
  api: [
    { name: "tone", type: "BadgeTone", defaultValue: "neutral", description: "Semantic tint derived through Oklab mixing." },
    { name: "size", type: "small | medium | large", defaultValue: "medium", description: "Badge height and text size." },
    { name: "outline / pill / dot", type: "boolean", defaultValue: "false", description: "Border emphasis, capsule shape and status dot." },
  ],
  keyboard: [{ keys: "Tab", description: "Badges are informational and not focusable by default." }],
  accessibility: "Badge text is announced as a single label; the optional dot is decorative.",
  related: ["Tag", "Status dot", "Badge anchor"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcBadge tone="neutral">Draft</UIArcBadge>
        <UIArcBadge tone="info" outline>In review</UIArcBadge>
        <UIArcBadge tone="success" dot>Ready</UIArcBadge>
        <UIArcBadge tone="warning" pill>3 warnings</UIArcBadge>
        <UIArcBadge tone="danger" dot>Offline</UIArcBadge>
        <UIArcBadge tone="violet" size="large">UIArc</UIArcBadge>
      </Row>
      <Text style={stateStyle}>{() => "badges: 6 tones"}</Text>
    </Column>
  );
});
