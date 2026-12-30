import { Column, signal } from "@mygo-tsx/core";
import { UIArcTreeView, type TreeNode } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const TREE: TreeNode[] = [
  {
    id: "mygoui",
    label: "mygoui",
    children: [
      {
        id: "cmd",
        label: "cmd",
        children: [{ id: "cmd/gallery", label: "gallery" }],
      },
      {
        id: "internal",
        label: "internal",
        children: [
          {
            id: "internal/gallery",
            label: "gallery",
            children: [
              { id: "chrome.go", label: "chrome.go" },
              { id: "stage.go", label: "stage.go" },
            ],
          },
        ],
      },
      { id: "titlebar.go", label: "titlebar.go" },
      { id: "treetable.go", label: "treetable.go" },
    ],
  },
];

export default defineControlPage({
  summary: "Expandable hierarchical file/category tree with 1px ancestor guide lines and keyboard navigation.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTreeView } from "mygoui-tsx";',
    "",
    'const selected = signal("mygoui");',
    'const expanded = signal(["mygoui", "cmd", "internal", "internal/gallery"]);',
    "",
    "<UIArcTreeView",
    "  items={roots}",
    "  selected={selected}",
    "  expanded={expanded}",
    '  label="Repository tree"',
    "  style={{ h: 240 }}",
    "/>",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<TreeNode[]>", defaultValue: "—", description: "Nested nodes with id, label and children." },
    { name: "expanded / selected", type: "Reactive<string[]> / Reactive<string>", defaultValue: "uncontrolled", description: "Controlled or uncontrolled expansion and single selection." },
    { name: "renderNode / renderIndicator", type: "render hooks", defaultValue: "themed", description: "Override row content or chevron indicator." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Move focus between visible rows." },
    { keys: "Arrow Right / Left", description: "Expand/enter or collapse/parent." },
    { keys: "Enter / Space", description: "Select the focused node." },
  ],
  accessibility: "Role=tree with focusable treeitems, expanded state indicators and neutral selected row styling.",
  related: ["Tree Table", "Virtual List", "Data Table"],
}, (_props: ControlPreviewProps): unknown => {
  const expanded = signal<string[]>(["mygoui", "cmd", "internal", "internal/gallery"]);
  const selected = signal("mygoui");
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 8, align: "start" }}>
      <UIArcTreeView
        label="Repository tree"
        items={TREE}
        expanded={expanded}
        selected={selected}
        style={{ w: "fill", h: 240 }}
      />
    </Column>
  );
});
