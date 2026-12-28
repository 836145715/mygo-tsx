import { Column, Text } from "@mygo-tsx/core";
import { UIArcToggleGroup } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toggleGroupMeta: ControlMeta = {
  summary: "Combine related toggles with one keyboard entry point.",
  code: [
    '<UIArcToggleGroup',
    '  label="Project view" mode="single"',
    '  items={["List", "Grid", "Board"].map(v => ({ value: v, label: v }))}',
    "  value={view}",
    "/>",
  ].join("\n"),
  api: [
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Sets the navigation direction." },
    { name: "mode", type: '"single" | "multiple"', defaultValue: "single", description: "Single selection model or independent multi-selection." },
    { name: "value", type: "Reactive<string | string[]>", defaultValue: "uncontrolled", description: "Selected key(s)." },
    { name: "allowEmpty", type: "boolean", defaultValue: "false", description: "Whether a single-selection group may clear to empty." },
    { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Options for the toggles." },
  ],
  keyboard: [
    { keys: "Arrow keys · Home / End", description: "Move focus between toggles without changing selection." },
    { keys: "Space / Enter", description: "Toggle the focused item." },
  ],
  accessibility: "Give the group (role=group) a name describing the choice; each item is role=togglebutton.",
  related: ["Toggle", "Toolbar", "Radio Group"],
};

export function ToggleGroupPreview(props: ControlPreviewProps): unknown {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);

  const items = [
    { value: "List", label: "List" },
    { value: "Grid", label: "Grid" },
    { value: "Board", label: "Board" },
  ];
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcToggleGroup
        label="Project view"
        mode="single"
        orientation="horizontal"
        items={items}
        value={signals.toggleGroupView}
      />
      <Text style={stateStyle}>
        {() => "view: " + (signals.toggleGroupView.get() || "none")}
      </Text>
    </Column>
  );
}
