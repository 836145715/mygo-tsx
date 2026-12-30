import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcBadge, UIArcButton, UIArcCard, UIArcSurface } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Group content in elevated cards and neutral layout surfaces.",
  code: [
    'import { UIArcCard, UIArcSurface } from "mygoui-tsx";',
    "",
    '<UIArcCard title="Deployment" description="Production cluster" variant="raised">',
    "  <Text>Build 482 is live.</Text>",
    "</UIArcCard>",
  ].join("\n"),
  api: [
    { name: "variant", type: '"surface" | "raised" | "outline" | "muted"', defaultValue: "surface", description: "Card elevation/border treatment." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Optional card header copy." },
    { name: "interactive / onClick", type: "boolean / () => void", defaultValue: "false", description: "Renders the card as a focusable button." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Interactive cards are activated by the native button behavior." }],
  accessibility: "Non-interactive cards expose a named group; interactive cards use the button role with their title.",
  related: ["Expandable card", "Surface", "Callout"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle, bodyStyle, t } = previewContext(app);
  const clicks = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <UIArcCard
        title="Deployment"
        description="Production cluster · build 482"
        variant="raised"
        footer={<UIArcButton label="Open logs" text="Open logs" variant="ghost" size="small" />}
      >
        <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
          <UIArcBadge tone="success" dot>Healthy</UIArcBadge>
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
            us-east-1
          </Text>
        </Row>
        <Text style={bodyStyle}>{() => "All replicas are reporting ready."}</Text>
      </UIArcCard>
      <UIArcCard
        title="Interactive card"
        description="Click to select this workspace"
        interactive
        onClick={() => clicks.update((n) => n + 1)}
      >
        <Text style={bodyStyle}>{() => "Native button semantics and hover feedback."}</Text>
      </UIArcCard>
      <UIArcSurface variant="inset" label="Grouped details">
        <Text style={bodyStyle}>{() => "Inset surfaces group secondary details without a header."}</Text>
      </UIArcSurface>
      <Text style={stateStyle}>{() => "card clicks: " + clicks.get()}</Text>
    </Column>
  );
});
