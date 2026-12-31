import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcFieldset, UIArcInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Give related fields a shared legend.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFieldset, UIArcInput } from "mygoui-tsx";',
    "",
    'const city = signal("");',
    'const postal = signal("");',
    "",
    '<UIArcFieldset legend="Shipping address">',
    '  <Row style={{ direction: "horizontal", gap: 10, wrap: true }}>',
    '    <Column style={{ basis: 140, grow: 1, gap: 5 }}>',
    '      <Text style={{ fontSize: 13, fontWeight: 500 }}>City</Text>',
    '      <UIArcInput label="City" value={city} />',
    "    </Column>",
    '    <Column style={{ basis: 140, grow: 1, gap: 5 }}>',
    '      <Text style={{ fontSize: 13, fontWeight: 500 }}>Postal code</Text>',
    '      <UIArcInput label="Postal code" value={postal} />',
    "    </Column>",
    "  </Row>",
    "</UIArcFieldset>",
  ].join("\n"),
  api: [
    { name: "legend", type: "string", defaultValue: "—", description: "Names the collection." },
  ],
  keyboard: [],
  accessibility: "Label each field independently of the legend.",
  related: ["Form & Field (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const city = signal("");
  const postal = signal("");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcFieldset legend="Shipping address" style={{ w: "fill", maxW: 400, gap: 6 }}>
        <Row style={{ direction: "horizontal", gap: 10, wrap: true, w: "fill", minW: 0 }}>
          <Column style={{ basis: 140, grow: 1, minW: 0, gap: 5 }}>
            <Text style={{ fontSize: 13, fontWeight: 500 }}>City</Text>
            <UIArcInput
              label="City"
              value={city}
              style={() => ({
                h: 38,
                minH: 38,
                px: 11,
                radius: 9,
                bg: t().surface,
                borderWidth: 1,
                borderColor: t().border,
                focused: { borderColor: t().accent },
              })}
            />
          </Column>
          <Column style={{ basis: 140, grow: 1, minW: 0, gap: 5 }}>
            <Text style={{ fontSize: 13, fontWeight: 500 }}>Postal code</Text>
            <UIArcInput
              label="Postal code"
              value={postal}
              style={() => ({
                h: 38,
                minH: 38,
                px: 11,
                radius: 9,
                bg: t().surface,
                borderWidth: 1,
                borderColor: t().border,
                focused: { borderColor: t().accent },
              })}
            />
          </Column>
        </Row>
      </UIArcFieldset>
    </Column>
  );
});
