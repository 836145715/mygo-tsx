import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessBoxSelect, alpha } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = [
  { id: "one", label: "One", x: 16, y: 16, w: 80, h: 50 },
  { id: "two", label: "Two", x: 110, y: 16, w: 80, h: 50 },
  { id: "three", label: "Three", x: 16, y: 90, w: 80, h: 50 },
  { id: "four", label: "Four", x: 110, y: 90, w: 80, h: 50 },
];

export default defineControlPage({
  summary: "Drag a clipped marquee across positioned items with Ctrl/Shift additive selection, Shift+Arrow ranges, Ctrl/Cmd+A and Escape.",
  code: [
    'import { HeadlessBoxSelect } from "mygoui-tsx";',
    "",
    '<HeadlessBoxSelect items={items} width={220} height={160} selected={selected} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<BoxSelectItem[]>", defaultValue: "—", description: "Items positioned with x/y/w/h in container coordinates." },
    { name: "selected / defaultSelected", type: "Reactive<string[]>", defaultValue: "[]", description: "Selected item ids, controlled or uncontrolled." },
    { name: "onSelectionChange", type: "(ids) => void", defaultValue: "—", description: "Called as the marquee updates and on release." },
    { name: "width / height", type: "number", defaultValue: "340 / 190", description: "Container size in DIPs." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move the active item across the grid." },
    { keys: "Shift + Arrows", description: "Extend a range selection from the anchor item." },
    { keys: "Ctrl / Cmd + A", description: "Select every item." },
    { keys: "Escape", description: "Clear selection." },
    { keys: "Shift / Ctrl + drag", description: "Add marquee hits to the current selection." },
  ],
  accessibility: "Role=listbox surface with role=option items reporting selected; marquee is clipped to the container; range selection via Shift+Arrows.",
  related: ["Data Grid", "Reorderable List", "Listbox"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const selected = signal<string[]>([]);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <HeadlessBoxSelect
        label="Box selection"
        items={ITEMS}
        width={220}
        height={160}
        selected={selected}
        style={() => ({
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
        })}
        itemStyle={(_item, state) => () => ({
          radius: 8,
          borderWidth: 1,
          borderColor: state.selected() ? t().accent : t().border,
          bg: state.selected() ? t().accentSubtle : t().surface,
          fg: t().foreground,
          fontSize: 12,
        })}
        marqueeStyle={() => ({
          borderWidth: 1,
          borderColor: t().accent,
          bg: alpha(t().accent, 0.16),
          radius: 4,
        })}
      />
      <Text style={stateStyle}>
        {() => "box-select: " + (selected.get().length ? selected.get().join(",") : "none")}
      </Text>
    </Column>
  );
});
