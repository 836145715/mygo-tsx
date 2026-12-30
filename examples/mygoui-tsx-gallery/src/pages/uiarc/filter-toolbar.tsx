import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcFilterToolbar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Compose search, toggleable filter chips and a sort cycle in one toolbar.",
  code: [
    'import { UIArcFilterToolbar } from "mygoui-tsx";',
    "",
    '<UIArcFilterToolbar',
    '  searchLabel="Filter toolbar search"',
    '  filters={[{ id: "Design", label: "Design" }]}',
    '  onQueryChange={setQuery}',
    '/>',
  ].join("\n"),
  api: [
    { name: "query / defaultQuery / onQueryChange", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Search text model." },
    { name: "filters / activeFilters / onFiltersChange", type: "Reactive<FilterOption[]> / Reactive<string[]>", defaultValue: "[]", description: "Chip options and active chip ids." },
    { name: "sortOptions / sort / onSortChange", type: "Reactive<FilterSortOption[]> / Reactive<string>", defaultValue: "uncontrolled", description: "Sort cycle options and current value." },
    { name: "clearLabel", type: "Reactive<string>", defaultValue: "Clear filters", description: "Clear button shown while query or chips are active." },
  ],
  keyboard: [
    { keys: "Tab / Shift+Tab", description: "Move between search input, chips and action buttons." },
    { keys: "Enter / Space", description: "Activate a focused chip, sort cycle or clear button." },
  ],
  accessibility: "Role=toolbar with labelled search textbox, filter button group and toggleable chip state.",
  related: ["Filterable Collection", "Input", "Chip group"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const query = signal("");
  const activeFilters = signal<string[]>([]);
  const sort = signal("recent");
  const filters = [
    { id: "Design", label: "Design" },
    { id: "Engineering", label: "Engineering" },
    { id: "Docs", label: "Docs" },
  ];
  const sortOptions = [
    { value: "recent", label: "Recent" },
    { value: "title", label: "A-Z" },
  ];
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 8, align: "start" }}>
      <UIArcFilterToolbar
        label="UIArc filter toolbar"
        searchLabel="Filter toolbar search"
        placeholder="Filter items..."
        query={query}
        onQueryChange={(v) => query.set(v)}
        filters={filters}
        activeFilters={activeFilters}
        onFiltersChange={(ids) => activeFilters.set(ids)}
        sortOptions={sortOptions}
        sort={sort}
        onSortChange={(v) => sort.set(v)}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>
        {() =>
          "filter-toolbar: q=" +
          (query.get() || "-") +
          " filters=" +
          (activeFilters.get().length ? activeFilters.get().join(",") : "none") +
          " sort=" +
          sort.get()
        }
      </Text>
    </Column>
  );
});
