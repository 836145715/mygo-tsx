import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcSearchInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Search with a native search field, search glyph and clear action.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcSearchInput } from "mygoui-tsx";',
    "",
    'const query = signal("design systems");',
    "",
    '<UIArcSearchInput label="Search files" value={query} clearable />',
  ].join("\n"),
  api: [
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: '""', description: "Current search query." },
    { name: "label / placeholder", type: "Reactive<string>", defaultValue: "—", description: "Accessible name and empty hint." },
    { name: "clearable / clearLabel", type: "boolean / Reactive<string>", defaultValue: 'true / "Clear search"', description: "Shows a clear action while the query is non-empty." },
    { name: "onSubmit", type: "(value: string) => void", defaultValue: "—", description: "Runs on Enter with the current query." },
  ],
  keyboard: [
    { keys: "Enter", description: "Submit the current search query." },
    { keys: "Tab", description: "Move between the search field and clear action." },
  ],
  accessibility: "The native search textbox is named by label and paired with a labelled clear search button.",
  related: ["Input group", "Search tokens", "Text input (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const query = signal("design systems");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <UIArcSearchInput
        label="Search files"
        placeholder="Search files..."
        value={query}
        clearLabel="Clear search"
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset search"
          text="Reset search"
          variant="ghost"
          size="small"
          onClick={() => query.set("design systems")}
        />
        <Text style={stateStyle}>{() => "search: " + query.get()}</Text>
      </Row>
    </Column>
  );
});
