import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSegmentedControl } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Pick one segment from a compact tray of options.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSegmentedControl } from "mygoui-tsx";',
    "",
    'const mode = signal("List");',
    "",
    "<UIArcSegmentedControl",
    '  label="View mode"',
    "  value={mode}",
    '  items={["List", "Grid", "Board"].map((v) => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Segments to render." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Selected segment value." },
    { name: "onChange", type: "(value: string) => void", defaultValue: "—", description: "Notifies the next selected value." },
  ],
  keyboard: [
    { keys: "Arrow keys · Home / End", description: "Move focus between segments." },
    { keys: "Space / Enter", description: "Select the focused segment." },
  ],
  accessibility: "The tray is a named group of toggle buttons with roving focus from HeadlessToggleGroup.",
  related: ["Toggle group", "Segmented control", "Button group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const mode = signal("List");
  const items = [
    { value: "List", label: "List" },
    { value: "Grid", label: "Grid" },
    { value: "Board", label: "Board" },
  ];
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcSegmentedControl label="View mode" value={mode} items={items} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset mode"
          text="Reset mode"
          variant="ghost"
          size="small"
          onClick={() => mode.set("List")}
        />
        <Text style={stateStyle}>{() => "segment: " + mode.get()}</Text>
      </Row>
    </Column>
  );
});
