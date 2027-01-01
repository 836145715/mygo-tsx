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
  summary: "Drag-row and Alt+Up/Down keyboard-reorderable list with drag copy, drop line and neighbor displacement animations.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcReorderableList } from "mygoui-tsx";',
    "",
    'const items = [{ id: "audit", label: "Audit tokens" }, { id: "titlebar", label: "Unify titlebar chrome" }, { id: "stage", label: "Build 3-column stage" }];',
    'const order = signal(items.map((item) => item.id));',
    "",
    "<UIArcReorderableList",
    "  items={items}",
    "  order={order}",
    '  label="Milestone checklist"',
    "  showPosition",
    "  onReorder={(ids) => order.set(ids)}",
    "/>",
  ].join("\n"),
  api: [
    { name: "items / order", type: "Reactive<ReorderableItem[]> / Reactive<string[]>", defaultValue: "item order", description: "Ordered rows with id, label and optional description." },
    { name: "onReorder / onReorderRows", type: "(ids, items) => void / (rows, to) => void", defaultValue: "—", description: "Reports reordered ids or reference-style moved row indices and insertion gap before removal." },
    { name: "showPosition / rowHeight", type: "boolean / number", defaultValue: "false / 56", description: "1-based tabular-nums position badge and fixed row height." },
    { name: "showDividers / dividerColor", type: "boolean / color", defaultValue: "true / borderSubtle", description: "Subtle 1px row dividers between rows." },
  ],
  keyboard: [
    { keys: "↑ / ↓ / Home / End", description: "Select the previous, next, first or last row." },
    { keys: "Alt+↑ / Alt+↓", description: "Move the selected row up or down one position." },
  ],
  accessibility: "Role=list/listitem rows with a visual 36px drag handle; elevation and handle color indicate active drag, and Alt+Arrow keeps selection and focus on the moved row.",
  related: ["Virtual List", "Tree View", "Toolbar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const order = signal(["audit", "titlebar", "stage", "retina"]);
  const orderText = signal("audit,titlebar,stage,retina");
  return (
    <Column style={{ w: "fill", gap: 8, align: "start" }}>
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
