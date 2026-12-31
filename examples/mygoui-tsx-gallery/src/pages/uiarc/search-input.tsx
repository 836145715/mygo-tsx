import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcSearchInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = ["TreeTable", "TreeView", "DataTable", "Select", "CodeBlock", "ToastStack"];

export default defineControlPage({
  summary: "Integrated search shell with leading magnifier that brightens on focus and inline clear button.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSearchInput } from "mygoui-tsx";',
    "",
    'const query = signal("tree");',
    "",
    '<UIArcSearchInput label="Filter items" placeholder="Type to filter..." value={query} />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Reactive filter string cleared by the inline X button." },
    { name: "label / placeholder", type: "Reactive<string>", defaultValue: "—", description: "Accessible name and empty hint." },
    { name: "clearable / clearLabel", type: "boolean / Reactive<string>", defaultValue: 'true / "Clear"', description: "Shows a clear action while the query is non-empty." },
    { name: "onSubmit", type: "(value: string) => void", defaultValue: "—", description: "Runs on Enter with the current query." },
  ],
  keyboard: [
    { keys: "Escape", description: "Clear query or dismiss search focus." },
  ],
  accessibility: "The native search textbox is named by label and paired with a labelled clear button.",
  related: ["Input group", "Search tokens", "Text input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const query = signal("tree");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcSearchInput
        label="Filter items"
        placeholder="Type to filter..."
        value={query}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>
        {() => {
          const term = query.get().trim().toLowerCase();
          const matched = ITEMS.filter(
            (it) => term === "" || it.toLowerCase().includes(term)
          );
          if (matched.length === 0) return "No matching components";
          return "Matches: " + matched.join(", ");
        }}
      </Text>
    </Column>
  );
});
