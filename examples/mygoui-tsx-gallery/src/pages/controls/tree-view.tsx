import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessTreeView, type TreeNode } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const TREE: TreeNode[] = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "app",
        label: "app.tsx",
        children: [{ id: "app-main", label: "main()" }],
      },
      { id: "ui", label: "ui.tsx" },
    ],
  },
  {
    id: "docs",
    label: "docs",
    children: [{ id: "readme", label: "README.md" }],
  },
];

export default defineControlPage({
  summary: "Expand, collapse and select nested tree nodes with keyboard navigation.",
  code: [
    'import { HeadlessTreeView } from "mygoui-tsx";',
    "",
    '<HeadlessTreeView items={tree} defaultExpanded={["src"]} selected={selected} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<TreeNode[]>", defaultValue: "—", description: "Nested { id, label, children } tree data." },
    { name: "expanded / defaultExpanded", type: "Reactive<string[]>", defaultValue: "[]", description: "Expanded node ids, controlled or uncontrolled." },
    { name: "selected / defaultSelected", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Single selected node id." },
    { name: "renderNode / renderIndicator", type: "render hooks", defaultValue: "text / ▸▾", description: "Custom row content and expand indicator." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Move focus between visible rows." },
    { keys: "Arrow Right / Left", description: "Expand/enter children or collapse/jump to parent." },
    { keys: "Enter / Space", description: "Select the focused node." },
    { keys: "Home / End", description: "Jump to first or last visible row." },
  ],
  accessibility: "Role=tree with focusable treeitem rows exposing aria-expanded and aria-selected.",
  related: ["Tree Table", "Tree View (UIArc)", "Data Grid"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const expanded = signal<string[]>(["src"]);
  const selected = signal("src");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <HeadlessTreeView
        label="File tree"
        items={TREE}
        expanded={expanded}
        defaultExpanded={["src"]}
        selected={selected}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 6,
          gap: 2,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        rowStyle={(_node, state) => () => ({
          px: 6,
          radius: 8,
          bg: state.selected() ? t().accentSubtle : "#00000000",
          fg: t().foreground,
          hover: { bg: state.selected() ? t().accentSubtle : t().surfaceHover },
        })}
        labelStyle={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}
        indicatorStyle={() => ({
          w: 22,
          h: 22,
          minW: 22,
          minH: 22,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
        })}
      />
      <Text style={stateStyle}>
        {() => "tree: " + (selected.get() || "none") + " / expanded: " + expanded.get().join(",")}
      </Text>
    </Column>
  );
});
