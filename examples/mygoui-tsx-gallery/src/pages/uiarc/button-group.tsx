import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcButtonGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Group related action buttons with a shared orientation and spacing.",
  code: [
    'import { UIArcButton, UIArcButtonGroup } from "mygoui-tsx";',
    "",
    '<UIArcButtonGroup label="Text alignment" orientation="horizontal">',
    '  <UIArcButton label="Left" text="Left" variant="secondary" />',
    '  <UIArcButton label="Center" text="Center" variant="secondary" />',
    "</UIArcButtonGroup>",
  ].join("\n"),
  api: [
    { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Grouping axis." },
    { name: "gap", type: "number", defaultValue: "8", description: "Space between grouped buttons." },
    { name: "wrap", type: "boolean", defaultValue: "true", description: "Wrap horizontal groups onto new rows." },
    { name: "children", type: "unknown", defaultValue: "—", description: "Buttons or controls placed in the group." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move through each button in the group." },
    { keys: "Enter / Space", description: "Activate the focused button." },
  ],
  accessibility: "The wrapper exposes role=group named by label so assistive tech announces the shared purpose.",
  related: ["Button", "Segmented control", "Toolbar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const align = signal("left");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcButtonGroup label="Text alignment" orientation="horizontal">
        <UIArcButton label="Left" text="Left" variant="secondary" size="small" onClick={() => align.set("left")} />
        <UIArcButton label="Center" text="Center" variant="secondary" size="small" onClick={() => align.set("center")} />
        <UIArcButton label="Right" text="Right" variant="secondary" size="small" onClick={() => align.set("right")} />
      </UIArcButtonGroup>
      <Text style={stateStyle}>{() => "align: " + align.get()}</Text>
    </Column>
  );
});
