import { Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcSeparator } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Divide related rows with a line that follows the local theme.",
  code: [
    'import { UIArcSeparator } from "mygoui-tsx";',
    "",
    "<UIArcSeparator />",
  ].join("\n"),
  api: [
    { name: "attrs", type: "StyleSpec", defaultValue: "optional", description: "Adjust the spacing or thickness of the divider." },
  ],
  keyboard: [{ keys: "Tab", description: "Separators are non-focusable structural rules." }],
  accessibility: "Exposes role=separator with its axis; use headings when each section also needs a name.",
  related: ["Scroll Area", "Badge", "Separator"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const row = (label: string, value: string) => (
    <Row
      style={{
        w: "fill",
        direction: "horizontal",
        align: "center",
        justify: "spaceBetween",
      }}
    >
      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14 })}>{label}</Text>
      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum" })}>
        {value}
      </Text>
    </Row>
  );
  return (
    <Column style={{ w: "fill", maxW: 300, gap: 12, align: "start" }}>
      {row("Subtotal", "$24.00")}
      {row("Delivery", "$4.00")}
      <UIArcSeparator />
      {row("Total", "$28.00")}
    </Column>
  );
});
