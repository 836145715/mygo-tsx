import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcFilterableCollection } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = ["TreeTable", "DataTable", "FilterToolbar", "CommandPalette", "ToastStack", "ScrollArea", "TitleBar"];

export default defineControlPage({
  summary: "Ready-made SearchInput paired with a virtualized list and automatic query match highlighting.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcFilterableCollection } from "mygoui-tsx";',
    "",
    'const items = ["TreeTable", "DataTable", "FilterToolbar", "CommandPalette", "ToastStack", "ScrollArea", "TitleBar"];',
    'const selected = signal("TreeTable");',
    'const query = signal("");',
    "",
    "<UIArcFilterableCollection",
    "  items={items}",
    "  selected={selected}",
    "  query={query}",
    '  search={{ label: "Search components", placeholder: "Filter list..." }}',
    '  listLabel="Components"',
    "  listHeight={210}",
    '  emptyLabel="No matching component"',
    "/>",
  ].join("\n"),
  api: [
    { name: "items / selected / query", type: "Reactive<FilterCollectionItem[]> / Reactive<string> / Reactive<string>", defaultValue: "— / — / —", description: "Data source, selected key and search query signals." },
    { name: "search / listLabel / listHeight", type: "{ label, placeholder } / string / number", defaultValue: '"" / Items / 210', description: "Search input copy, list accessibility label and viewport height." },
    { name: "emptyLabel / renderItem", type: "Reactive<string> / function", defaultValue: "No matching component / —", description: "Empty state copy and custom row renderer." },
  ],
  keyboard: [
    { keys: "↑ / ↓", description: "Navigate filtered list items." },
    { keys: "Home / End", description: "Jump to first or last filtered item." },
    { keys: "Enter / Space", description: "Select the active item." },
  ],
  accessibility: "Named search textbox paired with a focusable listbox whose options expose selection and match-highlighted text.",
  related: ["Filter Toolbar", "Data Table", "Listbox"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const selected = signal("TreeTable");
  const query = signal("");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <UIArcFilterableCollection
        items={ITEMS}
        selected={selected}
        query={query}
        search={{ label: "Search components", placeholder: "Filter list..." }}
        listLabel="Components"
        listHeight={210}
        emptyLabel="No matching component"
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>{() => "filterable: q=" + (query.get() || "-") + " selected=" + (selected.get() || "none")}</Text>
    </Column>
  );
});
