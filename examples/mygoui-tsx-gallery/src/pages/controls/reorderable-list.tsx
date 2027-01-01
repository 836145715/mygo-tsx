import { Column, signal } from "@mygo-tsx/core";
import { HeadlessReorderableList, UIArcIcon, alpha } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = [
  { id: "cover", label: "Cover" },
  { id: "intro", label: "Introduction" },
  { id: "notes", label: "Field notes" },
  { id: "credits", label: "Credits" },
];

export default defineControlPage({
  summary: "Drag a chapter row into place or move the selected chapter with Alt+Arrow while keeping focus.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessReorderableList } from "mygoui-tsx";',
    "",
    'const queue = signal(["Cover", "Introduction", "Field notes", "Credits"]);',
    "",
    '<HeadlessReorderableList label="Book order" items={items} defaultOrder={queue.get()} rowHeight={40} />',
  ].join("\n"),
  api: [
    { name: "items", type: "ui.ListValue[T]", defaultValue: "—", description: "Use a writable slice signal for automatic moves." },
    { name: "key", type: "func(T) K", defaultValue: "—", description: "Keep each item's identity stable across moves." },
    { name: "row", type: "func(T, ui.ListRow)", defaultValue: "—", description: "Render the draggable row." },
    { name: "options", type: "headless.ReorderableOptions[T, K]", defaultValue: "—", description: "Set Label, RowLabel and Selected. For other sources supply OnReorder(rows []int, to int), using the insertion index before removal." },
  ],
  keyboard: [
    { keys: "Up or Down", description: "Select a chapter." },
    { keys: "Alt + Up or Down", description: "Move the selected chapter one position." },
  ],
  accessibility: "Rows are focusable listitems named by their label. Keyboard moves retain focus on the selected row.",
  related: ["Reorderable list (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const order = signal(["cover", "intro", "notes", "credits"]);
  const selected = signal("intro");
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <HeadlessReorderableList
        label="Book order"
        items={ITEMS}
        order={order}
        selected={selected}
        onSelectedChange={(id: string) => selected.set(id)}
        rowHeight={40}
        showMoveButtons={false}
        style={() => ({ w: "fill", h: 160, minH: 160, gap: 0 })}
        rowStyle={(_item, _index, state) => () => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          px: 8,
          h: 40,
          minH: 40,
          radius: 6,
          cursor: "grab",
          bg: state.selected() ? alpha(t().accent, 0.18) : "#00000000",
          hover: { bg: state.selected() ? alpha(t().accent, 0.18) : t().surfaceHover },
        })}
        handleStyle={() => ({
          w: 16,
          h: 16,
          minW: 16,
          minH: 16,
          bg: "#00000000",
          fg: t().textMuted,
          cursor: "grab",
        })}
        labelStyle={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}
        renderHandle={() => <UIArcIcon name="GripVertical" size={16} tone="inherit" accessHidden />}
      />
    </Column>
  );
});
