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
    'const digest = signal("Weekly");',
    'const options = ["Daily", "Weekly", "Monthly", "Never"];',
    "",
    '<UIArcSelect label="Email digest" placeholder="Choose frequency" options={options} value={digest} />',
  ].join("\n"),
  api: [
    { name: "options", type: "Reactive<string[]>", defaultValue: "—", description: "Choices shown in the listbox." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Selected option value." },
    { name: "name", type: "(value) => string", defaultValue: "identity", description: "Optional formatter for labels and type-ahead." },
    { name: "open", type: "Reactive<boolean>", defaultValue: "false", description: "Controls listbox visibility." },
    { name: "placeholder", type: "Reactive<string>", defaultValue: "Select an option", description: "Shown while no value is chosen." },
    { name: "onChange / onOpenChange", type: "(value) => void", defaultValue: "—", description: "Report selection and panel visibility." },
  ],
  keyboard: [
    { keys: "Enter / Space / ArrowDown", description: "Open the listbox from the trigger." },
    { keys: "ArrowUp / ArrowDown / Home / End", description: "Move focus between options; printable keys type-ahead." },
    { keys: "Escape", description: "Close the listbox and restore focus to the trigger." },
  ],
  accessibility: "The trigger is a popup button with aria-expanded and its accessible value shows the chosen option or placeholder; the measured Overlay panel is an unnamed listbox with option rows, check glyph and Escape/outside dismissal.",
  related: ["Listbox", "Combobox", "Select (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const digest = signal("Weekly");
  const options = ["Daily", "Weekly", "Monthly", "Never"];
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <UIArcSelect
        label="Email digest"
        placeholder="Choose frequency"
        options={options}
        value={digest}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset digest"
          text="Reset digest"
          variant="ghost"
          size="small"
          onClick={() => digest.set("Weekly")}
        />
        <Text style={stateStyle}>{() => "select: " + (digest.get() || "(none)")}</Text>
      </Row>
    </Column>
  );
});
