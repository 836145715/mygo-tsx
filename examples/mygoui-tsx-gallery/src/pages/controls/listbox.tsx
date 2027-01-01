import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcListbox } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Navigate a persistent list of selectable options.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcListbox } from "mygoui-tsx";',
    "",
    'const size = signal("Medium");',
    'const sizes = ["Small", "Medium", "Large"];',
    "",
    '<UIArcListbox label="Size" options={sizes} value={size} />',
  ].join("\n"),
  api: [
    { name: "options", type: "Reactive<string[]>", defaultValue: "—", description: "Options shown in the listbox." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Single-select value." },
    { name: "selected / multiple", type: "Reactive<string[]> / boolean", defaultValue: "false", description: "Multi-select values and mode." },
    { name: "orientation", type: '"vertical" | "horizontal"', defaultValue: "vertical", description: "Focus group and layout axis." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move focus between options." },
    { keys: "Enter / Space", description: "Choose the focused option." },
  ],
  accessibility: "The container is a named listbox; each option has role=option and reports selected state.",
  related: ["Select", "Combobox", "Listbox (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const size = signal("Medium");
  const options = ["Small", "Medium", "Large"];
  return (
    <Column
      style={() => ({
        w: "fill",
        maxW: props.section === "uiarc" ? 300 : 320,
        gap: 10,
        align: "start",
      })}
    >
      <UIArcListbox label="Size" options={options} value={size} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset listbox"
          text="Reset listbox"
          variant="ghost"
          size="small"
          onClick={() => size.set("Medium")}
        />
        <Text style={stateStyle}>{() => "listbox: " + size.get()}</Text>
      </Row>
    </Column>
  );
});
