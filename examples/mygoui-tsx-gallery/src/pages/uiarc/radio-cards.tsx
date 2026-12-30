import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcRadioCards, type UIArcRadioCardOption } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Choose one option from a stack of descriptive cards.",
  code: [
    'import { UIArcRadioCards } from "mygoui-tsx";',
    "",
    "const items = [",
    '  { value: "starter", label: "Starter", description: "For side projects." },',
    '  { value: "pro", label: "Pro", description: "For growing teams." },',
    "];",
    "",
    '<UIArcRadioCards label="Plan" value={plan} items={items} />',
  ].join("\n"),
  api: [
    { name: "items", type: "UIArcRadioCardOption[]", defaultValue: "—", description: "Cards with value, label and optional description." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Selected card value." },
    { name: "orientation", type: '"vertical" | "horizontal"', defaultValue: "vertical", description: "Card stack direction." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move selection between radio cards." },
    { keys: "Enter / Space", description: "Select the focused card." },
  ],
  accessibility: "Cards are native radio buttons in a named radio group; each card's label names the option.",
  related: ["Radio group", "Checkbox group", "Segmented control"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const plan = signal("starter");
  const items: UIArcRadioCardOption[] = [
    { value: "starter", label: "Starter", description: "For side projects and prototypes." },
    { value: "pro", label: "Pro", description: "For growing teams shipping weekly." },
    { value: "enterprise", label: "Enterprise", description: "For organizations with custom controls." },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcRadioCards label="Plan" value={plan} items={items} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset plan"
          text="Reset plan"
          variant="ghost"
          size="small"
          onClick={() => plan.set("starter")}
        />
        <Text style={stateStyle}>{() => "plan: " + plan.get()}</Text>
      </Row>
    </Column>
  );
});
