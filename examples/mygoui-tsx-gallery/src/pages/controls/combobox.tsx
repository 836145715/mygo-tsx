import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcCombobox } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const comboboxMeta: ControlMeta = {
  summary: "Filter choices while keeping the query separate from the selected value.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCombobox } from "mygoui-tsx";',
    "",
    'const framework = signal("");',
    'const query = signal("");',
    'const frameworks = ["React", "Vue", "Svelte", "Solid"];',
    "",
    '<UIArcCombobox label="Framework" options={frameworks} value={framework} query={query} />',
  ].join("\n"),
  api: [
    { name: "options", type: "Reactive<string[]>", defaultValue: "—", description: "Choices filtered by the query." },
    { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Committed choice." },
    { name: "query", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Editable filter text." },
    { name: "open", type: "Reactive<boolean>", defaultValue: "false", description: "Tracks popup visibility." },
    { name: "onChange / onQueryChange", type: "(value) => void", defaultValue: "—", description: "Report committed and query changes." },
  ],
  keyboard: [
    { keys: "Enter", description: "Accept the first filtered option." },
    { keys: "Tab", description: "Move from the editor into visible options." },
  ],
  accessibility: "The editor is a combobox; the filtered list is a named listbox with selectable options. Escape dismissal is not available yet (G25).",
  related: ["Select", "Autocomplete", "Combobox (UIArc)"],
};

export function ComboboxPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const framework = signal("");
  const query = signal("");
  const options = ["React", "Vue", "Svelte", "Solid"];
  return (
    <Column style={{ w: "fill", maxW: 320, gap: 10, align: "start" }}>
      <UIArcCombobox
        label="Framework"
        placeholder="Search frameworks"
        options={options}
        value={framework}
        query={query}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset combobox"
          text="Reset combobox"
          variant="ghost"
          size="small"
          onClick={() => {
            framework.set("");
            query.set("");
          }}
        />
        <Text style={stateStyle}>
          {() => "combobox: " + (framework.get() || "(none)") + " / query: " + (query.get() || "(empty)")}
        </Text>
      </Row>
    </Column>
  );
}
