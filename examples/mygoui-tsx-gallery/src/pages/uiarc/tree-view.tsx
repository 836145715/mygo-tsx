import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcTreeView, type TreeNode } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const TREE: TreeNode[] = [
  {
    id: "src",
    label: "src",
    children: [
      { id: "app", label: "app.tsx", children: [{ id: "app-main", label: "main()" }] },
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
  summary: "UIArc styled tree view with rotating chevrons, hover rows and selection.",
  code: [
    'import { UIArcTreeView } from "mygoui-tsx";',
    "",
    '<UIArcTreeView items={tree} defaultExpanded={["src"]} selected={selected} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<TreeNode[]>", defaultValue: "—", description: "Nested nodes with id, label and children." },
    { name: "expanded / selected", type: "Reactive<string[]> / Reactive<string>", defaultValue: "uncontrolled", description: "Controlled or uncontrolled expansion and selection." },
    { name: "renderNode / renderIndicator", type: "render hooks", defaultValue: "themed", description: "Override row content or chevron indicator." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Move focus between visible rows." },
    { keys: "Arrow Right / Left", description: "Expand/enter or collapse/parent." },
    { keys: "Enter / Space", description: "Select the focused node." },
  ],
  accessibility: "Role=tree with focusable treeitems, aria-expanded indicators and selected state.",
  related: ["Tree Table", "Tree View", "Data Table"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const expanded = signal<string[]>(["src"]);
  const selected = signal("src");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <UIArcTreeView
        label="UIArc file tree"
        items={TREE}
        expanded={expanded}
        selected={selected}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>
        {() => "uiarc-tree: " + (selected.get() || "none") + " / expanded: " + expanded.get().join(",")}
      </Text>
    </Column>
  );
});
