import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcReorderableList } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = [
  { id: "design", label: "Design review", description: "Check layout tokens" },
  { id: "build", label: "Build pipeline", description: "Compile and package" },
  { id: "ship", label: "Ship release", description: "Tag and publish" },
];

export default defineControlPage({
  summary: "UIArc styled reorderable list with drag handle and move buttons.",
  code: [
    'import { UIArcReorderableList } from "mygoui-tsx";',
    "",
    '<UIArcReorderableList items={steps} onReorder={(ids) => setOrder(ids)} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<ReorderableItem[]>", defaultValue: "—", description: "Ordered items with id, label and optional description." },
    { name: "order / defaultOrder", type: "Reactive<string[]>", defaultValue: "item order", description: "Controlled or uncontrolled id order." },
    { name: "onReorder", type: "(ids, items) => void", defaultValue: "—", description: "Reports the reordered ids and items." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down on handle", description: "Move the focused item by one position." },
    { keys: "Home / End on handle", description: "Move to the first or last position." },
    { keys: "Move up / down buttons", description: "Keyboard-accessible explicit reorder actions." },
  ],
  accessibility: "Role=list/listitem with labelled drag handles and directional move buttons.",
  related: ["Reorderable List", "Virtual List", "Toolbar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const order = signal(["design", "build", "ship"]);
  const orderText = signal("design,build,ship");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <UIArcReorderableList
        label="UIArc release steps"
        items={ITEMS}
        order={order}
        rowHeight={48}
        onReorder={(ids) => orderText.set(ids.join(","))}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>{() => "uiarc-reorder: " + orderText.get()}</Text>
    </Column>
  );
});
