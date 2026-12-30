import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcReorderableList } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = [
  { id: "audit", label: "Audit tokens" },
  { id: "titlebar", label: "Unify titlebar chrome" },
  { id: "stage", label: "Build 3-column stage" },
  { id: "retina", label: "Verify 2x Retina" },
];

export default defineControlPage({
  summary: "Drag-handle and Alt+Up/Down keyboard-reorderable list with neighbor displacement animations.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcReorderableList } from "mygoui-tsx";',
    "",
    'const items = signal(["Audit tokens", "Unify titlebar chrome", "Build 3-column stage"]);',
    "",
    "<UIArcReorderableList",
    "  items={items}",
    '  label="Milestone checklist"',
    "  showPosition",
    "  onReorder={(ids) => items.set(ids)}",
    "/>",
  ].join("\n"),
  api: [
    { name: "items / order", type: "Reactive<ReorderableItem[]> / Reactive<string[]>", defaultValue: "item order", description: "Ordered rows with id, label and optional description." },
    { name: "onReorder / onReorderRows", type: "(ids, items) => void / (rows, to) => void", defaultValue: "—", description: "Reports reordered ids or reference-style moved row indices and insertion index." },
    { name: "showPosition / rowHeight", type: "boolean / number", defaultValue: "false / 56", description: "1-based tabular-nums position badge and fixed row height." },
    { name: "borderless / showDividers", type: "boolean", defaultValue: "false / true", description: "Outer border and subtle 1px row dividers." },
  ],
  keyboard: [
    { keys: "Alt+↑ / Alt+↓", description: "Move focused row up or down." },
    { keys: "Home / End", description: "Move focused row to first or last position." },
  ],
  accessibility: "Role=list/listitem rows with a labelled 36px drag handle button; elevation and handle color indicate active drag.",
  related: ["Virtual List", "Tree View", "Toolbar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const order = signal(["audit", "titlebar", "stage", "retina"]);
  const orderText = signal("audit,titlebar,stage,retina");
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 8, align: "start" }}>
      <UIArcReorderableList
        label="Milestone checklist"
        items={ITEMS}
        order={order}
        showPosition
        style={{ w: "fill", h: 248 }}
        onReorder={(ids) => {
          order.set(ids);
          orderText.set(ids.join(","));
        }}
      />
      <Text style={stateStyle}>{() => "uiarc-reorder: " + orderText.get()}</Text>
    </Column>
  );
});
