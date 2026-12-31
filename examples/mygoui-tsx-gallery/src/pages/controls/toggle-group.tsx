import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcIcon, UIArcToggleGroup, type UIArcIconName } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const FORMAT_ICONS: Record<string, UIArcIconName> = {
  Bold: "Bold",
  Italic: "Italic",
  Underline: "Underline",
  Code: "Code",
};

export default defineControlPage({
  summary: "Flush multi-select toolbar group with joined rounded corners for adjacent active items.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcToggleGroup, UIArcIcon } from "mygoui-tsx";',
    "",
    'const formatting = signal(["Bold", "Italic"]);',
    "",
    '<UIArcToggleGroup',
    '  label="Text formatting" mode="multiple" value={formatting}',
    '  items={["Bold", "Italic", "Underline", "Code"].map(v => ({ value: v, label: v }))}',
    "/>",
  ].join("\n"),
  api: [
    { name: "mode", type: '"single" | "multiple"', defaultValue: "single", description: "Single selection model or independent multi-selection." },
    { name: "value", type: "Reactive<string | string[]>", defaultValue: "uncontrolled", description: "Selected key(s)." },
    { name: "allowEmpty", type: "boolean", defaultValue: "false", description: "Whether a single-selection group may clear to empty." },
    { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Options for the toggles." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move focus between toggles." },
    { keys: "Space / Enter", description: "Toggle focused item independently." },
  ],
  accessibility: "Give the group (role=group) a name describing the choice; each item is role=togglebutton.",
  related: ["Toggle", "Chip group", "Radio Group"],
}, (props: ControlPreviewProps): unknown => {
  const { signals, app } = props;
  const { stateStyle } = previewContext(app);
  const items = [
    { value: "Bold", label: "Bold" },
    { value: "Italic", label: "Italic" },
    { value: "Underline", label: "Underline" },
    { value: "Code", label: "Code" },
  ];

  if (props.section === "uiarc") {
    const formatting = signal<string[]>(["Bold", "Italic"]);
    return (
      <Column style={{ w: "fill", gap: 12, align: "start" }}>
        <UIArcToggleGroup
          label="Text formatting"
          mode="multiple"
          items={items}
          value={formatting}
          renderItem={(item) => (
            <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
              <UIArcIcon name={FORMAT_ICONS[item.label]} size={14} accessHidden />
              <Text style={{ noWrap: true, shrink: 0 }}>{item.label}</Text>
            </Row>
          )}
        />
      </Column>
    );
  }

  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcToggleGroup
        label="Project view"
        mode="single"
        orientation="horizontal"
        items={[
          { value: "List", label: "List" },
          { value: "Grid", label: "Grid" },
          { value: "Board", label: "Board" },
        ]}
        value={signals.toggleGroupView}
      />
      <Text style={stateStyle}>
        {() => "view: " + (signals.toggleGroupView.get() || "none")}
      </Text>
    </Column>
  );
});
