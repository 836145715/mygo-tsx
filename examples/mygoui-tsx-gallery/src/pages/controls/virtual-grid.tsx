import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessVirtualGrid } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const TILES = Array.from({ length: 300 }, (_, i) => "Tile " + (i + 1));

export default defineControlPage({
  summary: "Window a large tile grid with fixed row geometry and bounded cells.",
  code: [
    'import { HeadlessVirtualGrid } from "mygoui-tsx";',
    "",
    '<HeadlessVirtualGrid items={tiles} columns={3} rowHeight={56} viewportHeight={168} label="Virtual grid" />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<any[]>", defaultValue: "—", description: "Flat item array laid out row-major." },
    { name: "columns / rowHeight", type: "number", defaultValue: "3 / 84", description: "Grid columns and fixed row height." },
    { name: "viewportHeight / overscan", type: "number", defaultValue: "260 / 1", description: "Visible height and extra rows. Windowing follows controlled scrollOffset/keys because native ScrollView has no JS scroll callback yet." },
    { name: "renderItem", type: "(item, index, state) => unknown", defaultValue: "text", description: "Custom tile renderer; offset/totalHeight state is reactive." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Scroll by one row height." },
    { keys: "Page Up / Down", description: "Scroll by one viewport." },
    { keys: "Home / End", description: "Jump to the first or last row." },
  ],
  accessibility: "Role=grid with named gridcells; only rows intersecting the viewport are mounted.",
  related: ["Virtual List", "Data Table", "Virtual list (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const offset = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <HeadlessVirtualGrid
        label="Virtual grid"
        items={TILES}
        columns={3}
        rowHeight={56}
        viewportHeight={168}
        overscan={1}
        gap={6}
        scrollOffset={offset}
        onScrollOffsetChange={(v) => offset.set(v)}
        style={{ w: "fill", minW: 0 }}
        viewportStyle={() => ({
          w: "fill",
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
        })}
        itemStyle={() => ({
          px: 8,
          radius: 8,
          fg: t().foreground,
          fontSize: 12,
          noWrap: true,
          direction: "horizontal",
          align: "center",
          justify: "center",
          bg: t().surfaceMuted,
          borderWidth: 1,
          borderColor: t().border,
        })}
      />
      <Text style={stateStyle}>{() => "virtual-grid offset: " + offset.get()}</Text>
    </Column>
  );
});
