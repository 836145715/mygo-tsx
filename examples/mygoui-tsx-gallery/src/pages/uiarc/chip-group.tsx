import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcChipGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Toggle a set of filter chips with check marks and accent tint.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcChipGroup } from "mygoui-tsx";',
    "",
    'const selected = signal(["Design"]);',
    "",
    "<UIArcChipGroup",
    '  label="Topics"',
    '  mode="multiple"',
    "  value={selected}",
    '  items={["Design", "Engineering", "Research"].map((v) => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "mode", type: '"single" | "multiple"', defaultValue: "multiple", description: "Selection model for the chips." },
    { name: "value / defaultValue", type: "Reactive<string | string[]>", defaultValue: "[]", description: "Selected chip values." },
    { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Chip options with value, label and disabled." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move focus between chips." },
    { keys: "Space / Enter", description: "Toggle the focused chip." },
  ],
  accessibility: "Each chip is a toggle button in a named group; checked state is exposed to assistive technology.",
  related: ["Toggle group", "Tag input", "Checkbox group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const selected = signal<string[]>(["Design"]);
  const items = [
    { value: "Design", label: "Design" },
    { value: "Engineering", label: "Engineering" },
    { value: "Research", label: "Research" },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcChipGroup label="Topics" mode="multiple" value={selected} items={items} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset chips"
          text="Reset chips"
          variant="ghost"
          size="small"
          onClick={() => selected.set(["Design"])}
        />
        <Text style={stateStyle}>
          {() => "chips: " + (selected.get().join(",") || "(none)")}
        </Text>
      </Row>
    </Column>
  );
});
