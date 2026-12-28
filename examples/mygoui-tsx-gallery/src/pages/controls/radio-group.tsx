import { Column, Text } from "@mygo-tsx/core";
import { UIArcRadioGroup } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const radioGroupMeta: ControlMeta = {
  summary: "Choose one value from a named set of options.",
  code: [
    '<UIArcRadioGroup',
    '  label="Email digest" value={delivery}',
    '  items={["Daily digest", "Weekly digest", "No emails"].map(v => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Stores the selected key." },
    { name: "defaultValue", type: "string", defaultValue: '""', description: "Initial selection for uncontrolled usage." },
    { name: "items", type: "HeadlessRadioOption[]", defaultValue: "—", description: "Keys and accessible names of the choices." },
    { name: "renderItem", type: "(item, state) => unknown", defaultValue: "label text", description: "Custom radio mark and label." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=radiogroup accessible name." },
  ],
  keyboard: [{ keys: "Arrow keys · Home / End", description: "Move and select an option." }],
  accessibility: "Name each item as well as the group; radios use one Tab stop and arrow selection.",
  related: ["Toggle Group", "Switch", "Select (placeholder)"],
};

export function RadioGroupPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  const items = [
    { value: "Daily digest", label: "Daily digest" },
    { value: "Weekly digest", label: "Weekly digest" },
    { value: "No emails", label: "No emails" },
  ];
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcRadioGroup
        label="Email digest"
        items={items}
        value={signals.radioDelivery}
      />
      <Text style={stateStyle}>
        {() => "digest: " + (signals.radioDelivery.get() || "(none)")}
      </Text>
    </Column>
  );
}
