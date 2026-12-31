import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessBoxSelect, alpha, type BoxSelectItem } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const COLS = 9;
const ITEMS: BoxSelectItem[] = Array.from({ length: 36 }, (_, i) => {
  const n = i + 1;
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return {
    id: String(n),
    label: "Page " + String(n).padStart(2, "0"),
    x: col * 81.78,
    y: row * 50,
    w: 75.78,
    h: 44,
  };
});

export default defineControlPage({
  summary: "Drag a rectangle across pages. Hold Cmd or Ctrl to add to the selection.",
  code: [
    'import { HeadlessBoxSelect } from "mygoui-tsx";',
    "",
    '<HeadlessBoxSelect label="Pages" items={pages} width={730} height={194} selected={selected} />',
  ].join("\n"),
  api: [
    { name: "model", type: "*selection.Model[K]", defaultValue: "—", description: "Share the grid's Multiple model." },
    { name: "Item", type: "(key K, cell ui.Element)", defaultValue: "—", description: "Register each mounted cell inside the renderer." },
    { name: "Attach", type: "(view ui.Element, paint func(*ui.Painter, ui.Rect))", defaultValue: "—", description: "Bind the viewport and optionally paint the clipped selection rectangle." },
  ],
  keyboard: [
    { keys: "Shift + Arrow keys", description: "Extend the native range." },
    { keys: "Cmd or Ctrl + A", description: "Select all pages." },
    { keys: "Escape", description: "Cancel the active rectangle." },
  ],
  accessibility: "The grid exposes the same selected items to keyboard users and assistive technology.",
  related: ["Virtual list (UIArc)", "Tree view (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const selected = signal<string[]>([]);
  return (
    <Column style={{ w: "fill", gap: 8, align: "start" }}>
      <HeadlessBoxSelect
        label="Pages"
        items={ITEMS}
        width={730}
        height={194}
        selected={selected}
        style={() => ({
          radius: 8,
        })}
        itemStyle={(_item, state) => () => ({
          radius: 8,
          align: "center",
          justify: "center",
          bg: state.selected() ? alpha(t().accent, 0.24) : t().surfaceHover,
        })}
        marqueeStyle={() => ({
          bg: alpha(t().accent, 0.16),
          radius: 4,
        })}
      />
      <Text style={() => ({ fg: t().textSecondary, fontSize: 13 })}>
        {() => selected.get().length + " pages selected"}
      </Text>
    </Column>
  );
});
