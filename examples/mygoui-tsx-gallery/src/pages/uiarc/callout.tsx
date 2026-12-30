import { Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcCallout } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Explain context with a tone-tinted accent bar and guidance copy.",
  code: [
    'import { UIArcCallout } from "mygoui-tsx";',
    "",
    '<UIArcCallout tone="accent" title="Tip" icon="Info"',
    '  description="Use tokens for every semantic color." />',
  ].join("\n"),
  api: [
    { name: "tone", type: "FeedbackTone", defaultValue: "accent", description: "Accent bar and background tint." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Callout heading and body copy." },
    { name: "icon", type: "UIArcIconName", defaultValue: "Info", description: "Leading inline icon." },
  ],
  keyboard: [{ keys: "Tab", description: "Callouts are informational and not focusable." }],
  accessibility: "Callouts render as a named group so supporting guidance stays associated.",
  related: ["Alert", "Banner", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, t } = previewContext(app);
  const tokenChip = (text: string) => (
    <Text
      style={(): StyleSpec => ({
        fontFamily: "monospace",
        fontSize: 12.5,
        noWrap: true,
        px: 6,
        py: 2,
        radius: 6,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surfaceMuted,
        fg: t().foreground,
      })}
    >
      {text}
    </Text>
  );
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 12, align: "start" }}>
      <UIArcCallout
        tone="accent"
        title="Design tip"
        description="Every color in UIArc comes from the current appearance palette."
      />
      <UIArcCallout
        tone="info"
        title="Keyboard hint"
        icon="Info"
        description="Focus states are keyboard-visible and never rely on color alone."
      />
      <UIArcCallout tone="warning" title="Migration note">
        <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
          <Text style={{ fontSize: 13, lineHeight: 1.45, noWrap: true }}>Replace legacy gradients with</Text>
          {tokenChip("surface")}
          <Text style={{ fontSize: 13, lineHeight: 1.45, noWrap: true }}>and</Text>
          {tokenChip("accent")}
          <Text style={{ fontSize: 13, lineHeight: 1.45, noWrap: true }}>tokens.</Text>
        </Row>
      </UIArcCallout>
      <Text style={stateStyle}>{() => "callouts: 3"}</Text>
    </Column>
  );
});
