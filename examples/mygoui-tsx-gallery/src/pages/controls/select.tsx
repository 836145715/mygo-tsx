import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSelect } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Open a list and choose a value without editing text.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSelect } from "mygoui-tsx";',
    "",
    'const accent = signal("Violet");',
    'const accents = ["Violet", "Blue", "Green", "Amber"];',
    "",
    '<UIArcSelect label="Accent" options={accents} value={accent} />',
  ].join("\n"),
  api: [
    { name: "options", type: "Reactive<string[]>", defaultValue: "—", description: "Choices shown in the listbox." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Selected option value." },
    { name: "open", type: "Reactive<boolean>", defaultValue: "false", description: "Controls listbox visibility." },
    { name: "placeholder", type: "Reactive<string>", defaultValue: "Select an option", description: "Shown while no value is chosen." },
    { name: "onChange / onOpenChange", type: "(value) => void", defaultValue: "—", description: "Report selection and panel visibility." },
  ],
  keyboard: [
    { keys: "Enter / Space / ArrowDown", description: "Open the listbox from the trigger." },
    { keys: "ArrowUp / ArrowDown / Home / End", description: "Move focus between options; printable keys type-ahead." },
    { keys: "Escape", description: "Close the listbox and restore focus to the trigger." },
  ],
  accessibility: "The trigger is a combobox with aria-expanded; the measured Overlay panel is a named listbox with option rows, check glyph and Escape/outside dismissal.",
  related: ["Listbox", "Combobox", "Select (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const accent = signal("Violet");
  const options = ["Violet", "Blue", "Green", "Amber"];
  return (
    <Column style={{ w: "fill", maxW: 300, gap: 10, align: "start" }}>
      <UIArcSelect
        label="Accent"
        placeholder="Pick an accent"
        options={options}
        value={accent}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset select"
          text="Reset select"
          variant="ghost"
          size="small"
          onClick={() => accent.set("Violet")}
        />
        <Text style={stateStyle}>{() => "select: " + (accent.get() || "(none)")}</Text>
      </Row>
    </Column>
  );
});
