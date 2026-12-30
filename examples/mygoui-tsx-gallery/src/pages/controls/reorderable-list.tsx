import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessReorderableList } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = [
  { id: "design", label: "Design review", description: "Check layout tokens" },
  { id: "build", label: "Build pipeline", description: "Compile and package" },
  { id: "ship", label: "Ship release", description: "Tag and publish" },
];

export default defineControlPage({
  summary: "Reorder a list with move controls, keyboard arrows or pointer drag on the handle.",
  code: [
    'import { HeadlessReorderableList } from "mygoui-tsx";',
    "",
    '<HeadlessReorderableList items={items} onReorder={(ids) => setOrder(ids)} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<ReorderableItem[]>", defaultValue: "—", description: "Items with stable id and label." },
    { name: "order / defaultOrder", type: "Reactive<string[]>", defaultValue: "item order", description: "Controlled or uncontrolled id order." },
    { name: "onReorder", type: "(ids, items) => void", defaultValue: "—", description: "Reports the new id order and ordered items." },
    { name: "rowHeight", type: "number", defaultValue: "40", description: "Row height used to map pointer delta to target index." },
  ],
  keyboard: [
    { keys: "Move up / down buttons", description: "Move the item one position." },
    { keys: "Arrow Up / Down on handle", description: "Reorder the focused item." },
    { keys: "Home / End on handle", description: "Move the item to the start or end." },
  ],
  accessibility: "Role=list with listitem rows; drag handles are labelled buttons, and move controls state their item direction.",
  related: ["Reorderable List (UIArc)", "Virtual List", "Listbox"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const order = signal(["design", "build", "ship"]);
  const orderText = signal("design,build,ship");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <HeadlessReorderableList
        label="Release steps"
        items={ITEMS}
        order={order}
        rowHeight={48}
        onReorder={(ids) => orderText.set(ids.join(","))}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 8,
          gap: 4,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        rowStyle={(_item, _index, state) => () => ({
          px: 8,
          radius: 8,
          borderWidth: 1,
          borderColor: state.dropTarget() ? t().accent : "#00000000",
          bg: state.dropTarget() ? t().accentSubtle : t().surface,
          hover: { bg: t().surfaceHover },
        })}
        handleStyle={() => ({
          w: 26,
          h: 26,
          minW: 26,
          minH: 26,
          radius: 8,
          borderWidth: 0,
          bg: t().surfaceMuted,
          fg: t().textSecondary,
          cursor: "grab",
        })}
        buttonStyle={() => ({
          w: 26,
          h: 26,
          minW: 26,
          minH: 26,
          radius: 8,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          hover: { bg: t().surfaceHover },
          disabled: { opacity: 0.35 },
        })}
        labelStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}
        descriptionStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
      />
      <Text style={stateStyle}>{() => "reorder: " + orderText.get()}</Text>
    </Column>
  );
});
