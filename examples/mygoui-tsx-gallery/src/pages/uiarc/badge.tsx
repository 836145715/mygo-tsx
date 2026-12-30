import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcBadge, type BadgeTone } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Soft Oklab-tinted semantic and categorical badges supporting dots, pills, and outline variants.",
  code: [
    'import { UIArcBadge } from "mygoui-tsx";',
    "",
    '<UIArcBadge tone="success" pill dot>Healthy</UIArcBadge>',
  ].join("\n"),
  api: [
    { name: "Tone", type: "BadgeTone", defaultValue: "neutral", description: "Neutral, Info, Success, Warning, Danger, Teal, Sky, Orchid, Violet, Rose, Amber, Green" },
    { name: "Pill / Outline / Dot", type: "boolean", defaultValue: "false", description: "Pill corners, 1px outline mode, or leading status dot" },
  ],
  keyboard: [{ keys: "Tab", description: "Badges are informational and not focusable by default." }],
  accessibility: "Badge text is announced as a single label; the optional dot is decorative.",
  related: ["Tag", "Status dot", "Badge anchor"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { bodyStyle } = previewContext(app);
  const categorical: Array<[string, BadgeTone]> = [
    ["Teal", "teal"],
    ["Sky", "sky"],
    ["Orchid", "orchid"],
    ["Violet", "violet"],
    ["Rose", "rose"],
    ["Amber", "amber"],
    ["Green", "green"],
  ];
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcBadge tone="neutral">Neutral</UIArcBadge>
        <UIArcBadge tone="info" pill>Info</UIArcBadge>
        <UIArcBadge tone="success" dot pill>Healthy</UIArcBadge>
        <UIArcBadge tone="warning" dot>Degraded</UIArcBadge>
        <UIArcBadge tone="danger" outline>Failed</UIArcBadge>
      </Row>
      <Text style={bodyStyle}>Categorical Oklab tones</Text>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        {categorical.map(([label, tone]) => (
          <UIArcBadge key={label} tone={tone} pill>
            {label}
          </UIArcBadge>
        ))}
      </Row>
    </Column>
  );
});
