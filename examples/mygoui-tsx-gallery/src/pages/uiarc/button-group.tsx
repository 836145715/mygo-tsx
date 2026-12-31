import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcButtonGroup, type UIArcButtonGroupItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Joined horizontal or vertical button strip sharing 1px borders, outer Radii.Control corners, and hover/focus z-index lift.",
  code: [
    'import { UIArcButtonGroup } from "mygoui-tsx";',
    "",
    '<UIArcButtonGroup label="Range selector" items={[',
    '  { label: "Day", onClick }, { label: "Week", onClick }, { label: "Month", onClick },',
    "]} />",
    '<UIArcButtonGroup label="Deploy group" variant="solid" items={[',
    '  { label: "Deploy", icon: "Rocket", onClick },',
    '  { label: "More options", icon: "ChevronDown", iconOnly: true, onClick },',
    "]} />",
  ].join("\n"),
  api: [
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Joined horizontal or vertical strip." },
    { name: "variant", type: '"outline" | "solid"', defaultValue: "outline", description: "Bordered surface or primary solid fill." },
    { name: "size", type: "LooseSize", defaultValue: "medium", description: "Small, Medium, or Large." },
    { name: "items", type: "UIArcButtonGroupItem[]", defaultValue: "—", description: "Label, icon, iconOnly, disabled and action per segment." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between segments." },
    { keys: "Enter / Space", description: "Activate the focused segment." },
  ],
  accessibility: "The wrapper exposes role=group named by label and each segment is a native button.",
  related: ["Button", "Segmented control", "Toolbar"],
}, (_props: ControlPreviewProps): unknown => {
  const range = signal("week");
  const day: UIArcButtonGroupItem[] = [
    { label: "Day", onClick: () => range.set("day") },
    { label: "Week", onClick: () => range.set("week") },
    { label: "Month", onClick: () => range.set("month") },
  ];
  const deploy: UIArcButtonGroupItem[] = [
    { label: "Deploy", icon: "Rocket" },
    { label: "More options", icon: "ChevronDown", iconOnly: true },
  ];
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
        <UIArcButtonGroup label="Range selector" items={day} />
        <UIArcButtonGroup label="Deploy group" variant="solid" items={deploy} />
      </Row>
    </Column>
  );
});
