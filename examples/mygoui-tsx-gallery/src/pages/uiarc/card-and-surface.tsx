import { Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcBadge, UIArcButton, UIArcCard, UIArcSurface } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Structured Surface, SurfaceMuted, SurfaceRaised, and Card panels with Medium headings and footer slots.",
  code: [
    'import { UIArcCard } from "mygoui-tsx";',
    "",
    '<UIArcCard title="Deployment quota" description="Monthly compute and bandwidth allowance.">',
    "  {content}",
    "</UIArcCard>",
  ].join("\n"),
  api: [
    { name: "Card", type: "func(string, CardOptions, func())", defaultValue: "—", description: "Bordered card with title, Description, and Footer" },
    { name: "Surface / SurfaceMuted / SurfaceRaised", type: "func(func(), ...Attr)", defaultValue: "—", description: "Elevation surface primitives" },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Interactive cards are activated by the native button behavior." }],
  accessibility: "Non-interactive cards expose a named group; interactive cards use the button role with their title.",
  related: ["Expandable card", "Surface", "Callout"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, bodyStyle } = previewContext(app);
  const variantStyle = { w: "fit", px: 18, py: 14, radius: 14 } as const;
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 14, align: "start" }}>
      <UIArcCard
        title="API credentials"
        description="Rotate keys regularly and scope permissions per environment."
        header={<UIArcBadge tone="success" dot>Active</UIArcBadge>}
        footer={
          <UIArcButton
            label="Rotate key"
            text="Rotate key"
            variant="secondary"
            size="small"
          />
        }
      >
        <Row
          style={{
            w: "fill",
            direction: "horizontal",
            align: "center",
            justify: "spaceBetween",
            gap: 12,
          }}
        >
          <Text style={bodyStyle}>Key prefix</Text>
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontFeatures: "tnum" })}>
            arc_live_98a7
          </Text>
        </Row>
      </UIArcCard>
      <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true }}>
        <UIArcSurface style={variantStyle}>
          <Text style={bodyStyle}>Surface</Text>
        </UIArcSurface>
        <UIArcSurface variant="muted" style={variantStyle}>
          <Text style={bodyStyle}>SurfaceMuted</Text>
        </UIArcSurface>
        <UIArcSurface variant="raised" style={variantStyle}>
          <Text style={bodyStyle}>SurfaceRaised</Text>
        </UIArcSurface>
      </Row>
    </Column>
  );
});
