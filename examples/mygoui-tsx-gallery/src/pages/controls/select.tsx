import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSelect } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const selectMeta: ControlMeta = {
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
    { keys: "Enter / Space", description: "Toggle the listbox on the trigger or choose an option." },
    { keys: "Tab", description: "Move from the trigger into visible options." },
  ],
  accessibility: "The trigger is a combobox with aria-expanded; the panel is a named listbox and options report selected. Escape is not consumable from JS yet (G25).",
  related: ["Listbox", "Combobox", "Select (UIArc)"],
};

export function SelectPreview(props: ControlPreviewProps): unknown {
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
}
