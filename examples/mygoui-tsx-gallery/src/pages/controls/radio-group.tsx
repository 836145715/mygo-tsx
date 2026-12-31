import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcRadioGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Mutually exclusive choice list supporting compact inline rows or bordered option containers.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcRadioGroup } from "mygoui-tsx";',
    "",
    'const tier = signal("production");',
    "",
    "<UIArcRadioGroup",
    '  label="Deployment target" bordered value={tier}',
    '  items={["Production cluster", "Staging environment", "Local preview"].map(v => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Stores the selected key." },
    { name: "defaultValue", type: "string", defaultValue: '""', description: "Initial selection for uncontrolled usage." },
    { name: "bordered", type: "boolean", defaultValue: "false", description: "Draws 1px bordered rows with subtle active tint." },
    { name: "items", type: "HeadlessRadioOption[]", defaultValue: "—", description: "Keys, labels and optional descriptions of the choices." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=radiogroup accessible name." },
  ],
  keyboard: [{ keys: "Arrow keys", description: "Move selection between radio options." }],
  accessibility: "Name each item as well as the group; radios use one Tab stop and arrow selection.",
  related: ["Radio cards", "Switch", "Segmented control"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const target = signal("production");
    const items = [
      {
        value: "production",
        label: "Production cluster",
        description: "Zero-downtime rolling deployment across all regions",
      },
      {
        value: "staging",
        label: "Staging environment",
        description: "Isolated preview build for QA verification",
      },
      {
        value: "local",
        label: "Local preview",
        description: "Run on this workstation only",
      },
    ];
    return (
      <Column style={{ w: "fill", gap: 10, align: "start" }}>
        <UIArcRadioGroup
          label="Deployment target"
          bordered
          items={items}
          value={target}
          style={{ w: "fill" }}
        />
      </Column>
    );
  }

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
});
