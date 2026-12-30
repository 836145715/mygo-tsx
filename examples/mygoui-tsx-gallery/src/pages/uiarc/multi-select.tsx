import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcMultiSelect } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Choose several options from a checkable listbox panel.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcMultiSelect } from "mygoui-tsx";',
    "",
    'const selected = signal(["Photos"]);',
    "",
    "<UIArcMultiSelect",
    '  label="Media"',
    '  options={["Photos", "Videos", "Documents"]}',
    "  value={selected}",
    "/>",
  ].join("\n"),
  api: [
    { name: "options", type: "Reactive<string[]>", defaultValue: "—", description: "Selectable option labels." },
    { name: "value / defaultValue", type: "Reactive<string[]> / string[]", defaultValue: "[]", description: "Selected option values." },
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controlled or initial panel visibility." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the listbox from the trigger or toggle an option." },
    { keys: "Tab", description: "Move into the option buttons." },
  ],
  accessibility: "The trigger is a combobox with expanded state; options are role=option with selected state.",
  related: ["Select", "Listbox", "Tag input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const selected = signal<string[]>(["Photos"]);
  const options = ["Photos", "Videos", "Documents"];
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <UIArcMultiSelect
        label="Media"
        options={options}
        value={selected}
        placeholder="Select media"
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset media"
          text="Reset media"
          variant="ghost"
          size="small"
          onClick={() => selected.set(["Photos"])}
        />
        <Text style={stateStyle}>
          {() => "selected: " + (selected.get().join(",") || "(none)")}
        </Text>
      </Row>
    </Column>
  );
});
