import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcField, UIArcFieldset } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const fieldsetMeta: ControlMeta = {
  summary: "Give related fields a shared legend.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcField, UIArcFieldset } from "mygoui-tsx";',
    "",
    'const city = signal("Lisbon");',
    'const postal = signal("1100");',
    "",
    '<UIArcFieldset legend="Billing address">',
    '  <UIArcField label="City" value={city} />',
    '  <UIArcField label="Postal code" value={postal} />',
    "</UIArcFieldset>",
  ].join("\n"),
  api: [
    { name: "legend", type: "Reactive<string>", defaultValue: "—", description: "Visible legend and accessible group name." },
    { name: "children", type: "unknown", defaultValue: "—", description: "Related fields composed inside the group." },
    { name: "legendStyle", type: "StyleSpec", defaultValue: "token style", description: "Override legend typography." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus through the fields in the set." },
  ],
  accessibility: "The fieldset is a named group carrying the legend; label each field independently.",
  related: ["Field", "Form", "Form & Field (UIArc)"],
};

export function FieldsetPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const city = signal("Lisbon");
  const postal = signal("1100");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcFieldset legend="Billing address" style={{ w: "fill" }}>
        <UIArcField label="City" value={city} placeholder="City" />
        <UIArcField label="Postal code" value={postal} placeholder="Postal code" />
      </UIArcFieldset>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear city"
          text="Clear city"
          variant="ghost"
          size="small"
          onClick={() => city.set("")}
        />
        <Text style={stateStyle}>
          {() => "fieldset: " + (city.get() || "(empty)") + " / " + postal.get()}
        </Text>
      </Row>
    </Column>
  );
}
