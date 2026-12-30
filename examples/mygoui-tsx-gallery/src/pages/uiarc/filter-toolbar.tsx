import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcFilterToolbar, type FilterChip, type FilterField } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const FIELDS: FilterField[] = [
  {
    id: "status",
    label: "Status",
    options: [{ value: "Active" }, { value: "Paused" }, { value: "Archived" }],
  },
  {
    id: "region",
    label: "Region",
    options: [{ value: "us-east-1" }, { value: "eu-west-1" }],
  },
];

export default defineControlPage({
  summary: "Unified search input, attribute filter menu, active filter chips, tabular result count, and reset action.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFilterToolbar } from "mygoui-tsx";',
    "",
    'const filters = signal([{ id: "status", label: "Status", value: "Active" }]);',
    "",
    "<UIArcFilterToolbar",
    '  label="Service filters"',
    "  query={query}",
    "  filters={filters}",
    "  fields={fields}",
    '  resultCount={() => filters.get().length + " filter(s) active"}',
    "/>",
  ].join("\n"),
  api: [
    { name: "filters / fields", type: "Reactive<FilterChip[]> / Reactive<FilterField[]>", defaultValue: "[]", description: "Active filter chips and available attributes/option values." },
    { name: "query / search", type: "Reactive<string> / { label, placeholder }", defaultValue: "—", description: "Search text model and search input copy." },
    { name: "resultCount / trailing", type: "() => string / unknown", defaultValue: "—", description: "Right-aligned tabular-nums summary and trailing slot." },
    { name: "onAdd / onRemove / onClear", type: "callbacks", defaultValue: "uncontrolled", description: "Optional handlers; without them chips update locally." },
  ],
  keyboard: [
    { keys: "Backspace / Click X", description: "Remove active filter chip." },
    { keys: "Enter / Space", description: "Open Add filter and choose a field then an option." },
  ],
  accessibility: "Role=group toolbar with labelled search textbox, removable chip buttons, Add filter popover with drill-in options and Clear all action.",
  related: ["Filterable Collection", "Data Table", "Input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const query = signal("");
  const filters = signal<FilterChip[]>([{ id: "status", label: "Status", value: "Active" }]);
  return (
    <Column style={{ w: "fill", maxW: 680, gap: 8, align: "start" }}>
      <UIArcFilterToolbar
        label="Service filters"
        query={query}
        filters={filters}
        fields={FIELDS}
        resultCount={() => filters.get().length + " filter(s) active"}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>{() => "filter-toolbar: q=" + (query.get() || "-") + " filters=" + (filters.get().length ? filters.get().map((f) => f.id).join(",") : "none")}</Text>
    </Column>
  );
});
