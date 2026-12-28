import { Column, Row, Text } from "@mygo-tsx/core";
import { UIArcSeparator } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const separatorMeta: ControlMeta = {
  summary: "Divide related content with a horizontal or vertical rule.",
  code: [
    'import { UIArcSeparator } from "mygoui-tsx";',
    "",
    '<UIArcSeparator label="sep-h" />',
    '<UIArcSeparator orientation="vertical" label="sep-v" />',
  ].join("\n"),
  api: [
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Rule axis; stretches across its parent." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Optional accessible name for the separator." },
    { name: "style", type: "StyleSpec", defaultValue: "token hairline", description: "Override thickness/color while keeping the separator role." },
  ],
  keyboard: [
    { keys: "Tab", description: "Separators are non-focusable structural rules." },
  ],
  accessibility: "Exposes role=separator with its axis; use headings when each section also needs a name.",
  related: ["Scroll Area", "Badge", "Separator (UIArc)"],
};

export function SeparatorPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { bodyStyle } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 12, align: "start" }}>
      <Text style={bodyStyle}>Above the rule</Text>
      <UIArcSeparator label="sep-h" />
      <Text style={bodyStyle}>Between rules</Text>
      <Row style={{ direction: "horizontal", gap: 10, align: "center", h: 24, w: "fill" }}>
        <Text style={bodyStyle}>Left</Text>
        <UIArcSeparator orientation="vertical" label="sep-v" />
        <Text style={bodyStyle}>Right</Text>
      </Row>
      <UIArcSeparator label="sep-h2" />
      <Text style={bodyStyle}>Below the rule</Text>
    </Column>
  );
}
