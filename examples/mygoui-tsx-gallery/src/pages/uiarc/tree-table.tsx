import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcTreeTable, type TreeTableColumn, type TreeNode } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const TREE: TreeNode[] = [
  {
    id: "src",
    label: "src",
    kind: "folder",
    size: "-",
    children: [
      { id: "app", label: "app.tsx", kind: "tsx", size: "4 KB" },
      { id: "ui", label: "ui.tsx", kind: "tsx", size: "6 KB" },
    ],
  },
  {
    id: "docs",
    label: "docs",
    kind: "folder",
    size: "-",
    children: [{ id: "readme", label: "README.md", kind: "md", size: "2 KB" }],
  },
];

const COLUMNS: TreeTableColumn[] = [
  { id: "label", header: "Name", accessor: (node) => node.label },
  { id: "kind", header: "Kind", width: 90, accessor: (node) => String(node.kind ?? "") },
  { id: "size", header: "Size", width: 70, align: "end", accessor: (node) => String(node.size ?? "") },
];

export default defineControlPage({
  summary: "Combine nested tree rows with aligned column headers and cells.",
  code: [
    'import { UIArcTreeTable } from "mygoui-tsx";',
    "",
    '<UIArcTreeTable columns={columns} items={rows} defaultExpanded={["src"]} />',
  ].join("\n"),
  api: [
    { name: "columns", type: "Reactive<TreeTableColumn[]>", defaultValue: "—", description: "Column header, width, align and accessor/render config." },
    { name: "items", type: "Reactive<TreeNode[]>", defaultValue: "—", description: "Nested tree data with extra column fields." },
    { name: "expanded / selected", type: "Reactive<string[]> / Reactive<string>", defaultValue: "uncontrolled", description: "Expansion and selected node ids." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Move focus between visible tree rows." },
    { keys: "Arrow Right / Left", description: "Expand/enter children or collapse/jump to parent." },
    { keys: "Enter / Space", description: "Select the focused row." },
  ],
  accessibility: "Role=tree with treeitem rows; visible column headers label the aligned columns.",
  related: ["Tree View", "Data Table", "Data Grid"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const expanded = signal<string[]>(["src"]);
  const selected = signal("src");
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 8, align: "start" }}>
      <UIArcTreeTable
        label="UIArc tree table"
        columns={COLUMNS}
        items={TREE}
        expanded={expanded}
        selected={selected}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>
        {() => "tree-table: " + (selected.get() || "none") + " / expanded: " + expanded.get().join(",")}
      </Text>
    </Column>
  );
});
