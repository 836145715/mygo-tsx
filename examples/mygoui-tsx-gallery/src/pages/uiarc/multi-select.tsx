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
    { keys: "Enter / Space / ArrowDown", description: "Open the measured Overlay listbox from the trigger." },
    { keys: "ArrowUp / ArrowDown / Home / End", description: "Move focus through options; toggle several without closing." },
    { keys: "Escape", description: "Close the listbox and restore focus to the trigger." },
  ],
  accessibility: "The trigger is a popup button with 26px chips, +N overflow, clear selection, rotating chevron and joined value text; the Overlay listbox is unnamed with r20 SurfaceRaised panels and 36px option rows with check glyphs.",
  related: ["Select", "Listbox", "Tag input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const selected = signal<string[]>(["Photos"]);
  const options = ["Photos", "Videos", "Documents"];
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
