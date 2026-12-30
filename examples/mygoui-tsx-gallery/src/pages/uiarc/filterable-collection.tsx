import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcFilterableCollection } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = [
  { id: "alpha", label: "Alpha Grid", description: "Dense data grid", tags: ["Design", "Engineering"] },
  { id: "beta", label: "Beta Chart", description: "Line and bar charts", tags: ["Design"] },
  { id: "gamma", label: "Gamma Docs", description: "Reference pages", tags: ["Docs"] },
];

const FILTERS = [
  { id: "Design", label: "Design" },
  { id: "Engineering", label: "Engineering" },
  { id: "Docs", label: "Docs" },
];

const SORTS = [
  { value: "name", label: "Name A-Z", compare: (a: any, b: any) => a.label.localeCompare(b.label) },
  { value: "name-desc", label: "Name Z-A", compare: (a: any, b: any) => b.label.localeCompare(a.label) },
];

export default defineControlPage({
  summary: "Search, filter chips and sort a live collection driven by the filter toolbar.",
  code: [
    'import { UIArcFilterableCollection } from "mygoui-tsx";',
    "",
    '<UIArcFilterableCollection items={items} filters={filters} sortOptions={sorts} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<FilterCollectionItem[]>", defaultValue: "—", description: "Collection with label, description and tags." },
    { name: "filters / filterMode", type: "Reactive<FilterCollectionOption[]> / any|all", defaultValue: "any", description: "Chip options with optional predicate or tag match." },
    { name: "sortOptions", type: "Reactive<FilterCollectionSortOption[]>", defaultValue: "—", description: "Sort options with comparator functions." },
    { name: "emptyLabel", type: "Reactive<string>", defaultValue: "No matching items", description: "Status copy when nothing matches." },
    { name: "query / activeFilters / sort", type: "Reactive", defaultValue: "uncontrolled", description: "Controlled models shared with FilterToolbar." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between the search box, chips, sort and clear actions." },
    { keys: "Enter / Space", description: "Toggle chips and cycle sort." },
  ],
  accessibility: "Role=toolbar controls update a named role=list; an empty status message reports no matches.",
  related: ["Filter Toolbar", "Data Table", "Listbox"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const query = signal("");
  const activeFilters = signal<string[]>([]);
  const sort = signal("name");
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 8, align: "start" }}>
      <UIArcFilterableCollection
        label="Component collection"
        searchLabel="Search collection"
        placeholder="Search components..."
        items={ITEMS}
        filters={FILTERS}
        sortOptions={SORTS}
        query={query}
        onQueryChange={(v) => query.set(v)}
        activeFilters={activeFilters}
        onFiltersChange={(ids) => activeFilters.set(ids)}
        sort={sort}
        defaultSort="name"
        onSortChange={(v) => sort.set(v)}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>{() => "filterable: q=" + (query.get() || "-") + " filters=" + (activeFilters.get().length ? activeFilters.get().join(",") : "none") + " sort=" + sort.get()}</Text>
    </Column>
  );
});
