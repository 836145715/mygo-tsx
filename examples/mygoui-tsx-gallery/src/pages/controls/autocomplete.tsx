import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcAutocomplete } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Suggest completions while allowing free text.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcAutocomplete } from "mygoui-tsx";',
    "",
    'const country = signal("Ar");',
    'const countries = ["Albania", "Algeria", "Andorra", "Angola", "Argentina"];',
    "",
    '<UIArcAutocomplete label="Country" suggestions={countries} value={country} />',
  ].join("\n"),
  api: [
    { name: "suggestions", type: "Reactive<string[]>", defaultValue: "—", description: "Completion candidates filtered by current text." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Editable free text." },
    { name: "open", type: "Reactive<boolean>", defaultValue: "false", description: "Tracks suggestion panel visibility." },
    { name: "onChange / onOpenChange", type: "(value) => void", defaultValue: "—", description: "Report text edits and panel visibility." },
  ],
  keyboard: [
    { keys: "Enter", description: "Complete with the highlighted/first matching suggestion." },
    { keys: "ArrowUp / ArrowDown / Home / End", description: "Move focus through suggestions." },
    { keys: "Escape", description: "Close the suggestion Overlay panel." },
  ],
  accessibility: "The editor is a combobox whose value may remain arbitrary free text; suggestions open in a measured Overlay listbox with shell search icon, clear and chevron controls.",
  related: ["Combobox", "Select", "Autocomplete (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const country = signal("Ar");
  const suggestions = ["Albania", "Algeria", "Andorra", "Angola", "Argentina"];
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <UIArcAutocomplete
        label="Country"
        placeholder="Type a country"
        suggestions={suggestions}
        value={country}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Clear country"
          text="Clear country"
          variant="ghost"
          size="small"
          onClick={() => country.set("")}
        />
        <Text style={stateStyle}>{() => "autocomplete: " + (country.get() || "(empty)")}</Text>
      </Row>
    </Column>
  );
});
