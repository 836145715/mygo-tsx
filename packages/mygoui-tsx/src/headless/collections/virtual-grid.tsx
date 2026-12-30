import { Box, Column, For, Grid, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type {
  EventPayload,
  Reactive,
  ScrollFadeSpec,
  ScrollbarStyleSpec,
  StyleSpec,
} from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { createVirtualScroll } from "../../shared/scroll-window";
import { asArray, asStringArray, clampNumber, itemText, keyText, resolveStyle } from "./utils";

export interface VirtualGridProps {
  items: Reactive<any[]>;
  /** Number of columns per row (default 3). */
  columns?: number;
  /** Row height in DIPs (default 84). */
  rowHeight?: number;
  /** Visible viewport height in DIPs (default 260). */
  viewportHeight?: number;
  /** Fallback viewport width used for box-selection geometry before measurement. */
  viewportWidth?: number;
  overscan?: number;
  gap?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  /** Keep the content end in view as content grows (native ScrollView FollowEnd). */
  followEnd?: Reactive<boolean>;
  /** Native ScrollView edge fades. */
  fadeEdges?: Reactive<ScrollFadeSpec>;
  /** Controlled selected item keys (enables box-selection state). */
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  onSelectionChange?: (keys: string[]) => void;
  /** Enable pointer marquee box selection over the grid content. */
  boxSelect?: boolean;
  label?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  getKey?: (item: any, index: number) => string | number;
  renderItem?: (
    item: any,
    index: number,
    state: { offset: () => number; totalHeight: () => number }
  ) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: (rowIndex: number) => StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  /** Extra key handling after built-in paging keys (e.g. F2 rename, Ctrl+A). */
  onKeyDown?: (event: EventPayload) => boolean | void;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface GridEntry {
  item: any;
  index: number;
  key: string;
}

interface GridRow {
  rowIndex: number;
  entries: GridEntry[];
}

interface GridLayout {
  list: any[];
  columns: number;
  rowHeight: number;
  totalRows: number;
  totalHeight: number;
}

interface GridMarquee {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  base: string[];
}

/**
 * Windowing grid for large collections (fixed row geometry) backed by native
 * ScrollView metrics. Rows outside the viewport are replaced by top/bottom
 * spacers so only bounded cells mount; wheel, keyboard, controlled offset,
 * scrollTo and FollowEnd stay in sync. Optional pointer marquee selection
 * paints a clipped box overlay over cells.
 */
export function HeadlessVirtualGrid(props: VirtualGridProps): unknown {
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const selectedCtrl = useValueControl<string[]>({
    value: props.selected,
    defaultValue: props.defaultSelected ?? [],
    normalize: asStringArray,
  });
  const marquee = signal<GridMarquee | null>(null);
  const items = () => asArray<any>(readReactive<any[]>(props.items, []));
  const columns = () => Math.max(1, Math.floor(Number(props.columns ?? 3) || 3));
  const rowHeight = () => Math.max(1, Number(props.rowHeight ?? 84) || 84);
  const viewportHeight = () => Math.max(1, Number(props.viewportHeight ?? 260) || 260);
  const measuredViewport = () => Math.max(1, viewportHeight());
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 1) || 0));
  const gap = () => Math.max(0, Number(props.gap ?? 8) || 0);
  const layout = (): GridLayout => {
    const list = items();
    const cols = columns();
    const totalRows = Math.ceil(list.length / cols);
    const totalHeight = totalRows > 0 ? totalRows * rowHeight() : 0;
    return { list, columns: cols, rowHeight: rowHeight(), totalRows, totalHeight };
  };
  const maxOffset = (lay: GridLayout = layout()): number =>
    Math.max(0, lay.totalHeight - measuredViewport());
  const effectiveOffset = (lay: GridLayout = layout()): number =>
    clampNumber(scroll.offset(), 0, maxOffset(lay));
  const entryCache = new Map<string, GridEntry>();
  const rowCache = new Map<number, GridRow>();
  const visibleRows = (): GridRow[] => {
    const lay = layout();
    if (lay.totalRows === 0) return [];
    const offset = effectiveOffset(lay);
    const vh = measuredViewport();
    let start = Math.floor(offset / lay.rowHeight);
    let end = Math.floor((offset + vh - 1) / lay.rowHeight) + 1;
    const os = overscan();
    start = clampNumber(start - os, 0, lay.totalRows);
    end = clampNumber(end + os, start, lay.totalRows);
    const rows: GridRow[] = [];
    for (let r = start; r < end; r++) {
      const entries: GridEntry[] = [];
      for (let c = 0; c < lay.columns; c++) {
        const index = r * lay.columns + c;
        if (index >= lay.list.length) break;
        const item = lay.list[index];
        const key = keyText(item, index, props.getKey);
        const cacheKey = key + ":" + index;
        const cached = entryCache.get(cacheKey);
        if (cached && cached.item === item && cached.index === index && cached.key === key) {
          entries.push(cached);
        } else {
          const entry = { item, index, key };
          entryCache.set(cacheKey, entry);
          entries.push(entry);
        }
      }
      const cachedRow = rowCache.get(r);
      if (cachedRow && cachedRow.entries.length === entries.length && cachedRow.entries.every((e, i) => e === entries[i])) {
        rows.push(cachedRow);
      } else {
        const row = { rowIndex: r, entries };
        rowCache.set(r, row);
        rows.push(row);
      }
    }
    return rows;
  };
  const topHeight = (): number => {
    const rows = visibleRows();
    if (rows.length === 0) return 0;
    return rows[0].rowIndex * rowHeight();
  };
  const bottomHeight = (): number => {
    const rows = visibleRows();
    const lay = layout();
    if (rows.length === 0) return 0;
    const last = rows[rows.length - 1].rowIndex;
    return Math.max(0, (lay.totalRows - 1 - last) * lay.rowHeight);
  };
  const scrollBy = (delta: number) => {
    const lay = layout();
    const cur = effectiveOffset(lay);
    const next = clampNumber(cur + delta, 0, maxOffset(lay));
    if (next !== cur) scroll.setOffset(next);
  };
  const scrollTo = (next: number) => {
    const lay = layout();
    const clamped = clampNumber(next, 0, maxOffset(lay));
    if (clamped !== effectiveOffset(lay)) scroll.setOffset(clamped);
  };

  const selectedKeys = () => asStringArray(selectedCtrl.read());
  const unique = (ids: string[]) => {
    const out: string[] = [];
    for (const id of ids) if (!out.includes(id)) out.push(id);
    return out;
  };
  const marqueeRect = () => {
    const m = marquee.get();
    if (!m) return null;
    return {
      x: Math.min(m.x1, m.x2),
      y: Math.min(m.y1, m.y2),
      w: Math.abs(m.x2 - m.x1),
      h: Math.abs(m.y2 - m.y1),
    };
  };
  const marqueeHits = (m: GridMarquee): string[] => {
    const lay = layout();
    const rx = Math.min(m.x1, m.x2);
    const ry = Math.min(m.y1, m.y2);
    const rw = Math.abs(m.x2 - m.x1);
    const rh = Math.abs(m.y2 - m.y1);
    const vw = scroll.viewportWidth(Number(props.viewportWidth ?? 0) || 0);
    const cols = lay.columns;
    const g = gap();
    const colW = vw > 0 ? Math.max(1, (vw - g * (cols - 1)) / cols) : 100;
    const hits: string[] = [];
    for (let i = 0; i < lay.list.length; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const cx = col * (colW + g);
      const cy = row * lay.rowHeight;
      const cw = colW;
      const ch = lay.rowHeight;
      let hit: boolean;
      if (rw < 1 && rh < 1) {
        hit = m.x1 >= cx && m.x1 <= cx + cw && m.y1 >= cy && m.y1 <= cy + ch;
      } else {
        hit = cx < rx + rw && cx + cw > rx && cy < ry + rh && cy + ch > ry;
      }
      if (hit) hits.push(keyText(lay.list[i], i, props.getKey));
    }
    return hits;
  };
  const applyMarquee = (m: GridMarquee, commit: boolean) => {
    const hits = marqueeHits(m);
    const next = unique([...m.base, ...hits]);
    const cur = selectedKeys();
    if (next.length !== cur.length || next.some((id, i) => id !== cur[i])) {
      selectedCtrl.sync(next);
    } else if (commit && next.length === 0 && cur.length > 0) {
      selectedCtrl.sync([]);
    }
  };
  const onContentPointer = (e: EventPayload) => {
    if (!props.boxSelect || Boolean(readReactive(props.disabled, false))) return;
    const kind = String(e.kind || "");
    const x = Number(e.x ?? 0);
    const y = Number(e.y ?? 0);
    const button = e.button === undefined ? 0 : Number(e.button);
    const mods = Array.isArray(e.mods) ? (e.mods as unknown[]).map(String) : [];
    const additive = mods.includes("shift") || mods.includes("ctrl") || mods.includes("super");
    if (kind === "press") {
      if (button !== 0) return;
      const m: GridMarquee = { x1: x, y1: y, x2: x, y2: y, base: additive ? selectedKeys() : [] };
      marquee.set(m);
      if (!additive && selectedKeys().length > 0) selectedCtrl.sync([]);
      return;
    }
    if (kind === "move") {
      const cur = marquee.get();
      if (!cur) return;
      const next: GridMarquee = { ...cur, x2: x, y2: y };
      marquee.set(next);
      applyMarquee(next, false);
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const cur = marquee.get();
      if (!cur) return;
      if (kind === "release") {
        const next: GridMarquee = { ...cur, x2: x, y2: y };
        applyMarquee(next, true);
      } else if (cur.base.length !== selectedKeys().length || cur.base.some((id, i) => id !== selectedKeys()[i])) {
        selectedCtrl.sync(cur.base);
      }
      marquee.set(null);
    }
  };

  const onKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    const lay = layout();
    switch (key) {
      case "down":
        scrollBy(lay.rowHeight);
        return true;
      case "up":
        scrollBy(-lay.rowHeight);
        return true;
      case "pagedown":
        scrollBy(measuredViewport());
        return true;
      case "pageup":
        scrollBy(-measuredViewport());
        return true;
      case "home":
        scrollTo(0);
        return true;
      case "end":
        scrollTo(maxOffset(lay));
        return true;
      default:
        if (props.onKeyDown) return props.onKeyDown(e);
        return false;
    }
  };
  const emptyLabel = () => (props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No items");
  const state = {
    offset: () => effectiveOffset(),
    totalHeight: () => layout().totalHeight,
  };
  const contentPointerProps = props.boxSelect
    ? { onPointer: onContentPointer, onKeyDown: undefined }
    : {};
  return (
    <Column
      role="grid"
      label={props.label ?? "Virtual grid"}
      focusable
      onKeyDown={onKeyDown}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => items().length === 0}>
        <Box role="status" label={emptyLabel} style={props.itemStyle}>
          <Text style={props.itemStyle}>{emptyLabel}</Text>
        </Box>
      </Show>
      <Show when={() => items().length > 0}>
        <ScrollView
          {...scroll.scrollProps()}
          label={props.label ?? "Virtual grid"}
          keepScrollbars={props.keepScrollbars === undefined ? true : props.keepScrollbars}
          scrollbar={props.scrollbar}
          fadeEdges={props.fadeEdges}
          style={() => ({
            w: "fill",
            minW: 0,
            h: viewportHeight(),
            minH: 0,
            ...resolveStyle(props.viewportStyle),
          })}
        >
          <Column
            {...contentPointerProps}
            label="Virtual grid surface"
            style={() => ({
              position: "relative",
              w: "fill",
              minW: 0,
              gap: 0,
              ...resolveStyle(props.contentStyle),
            })}
          >
            <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
            <For each={visibleRows} key={(row: GridRow) => String(row.rowIndex)}>
              {(row: GridRow) => (
                <Column
                  style={() => ({
                    w: "fill",
                    minW: 0,
                    gap: 0,
                    h: rowHeight(),
                    minH: rowHeight(),
                    shrink: 0,
                    ...resolveStyle(props.rowStyle?.(row.rowIndex)),
                  })}
                >
                  <Grid
                    columns={() => columns()}
                    style={() => ({ w: "fill", minW: 0, gap: gap(), h: "fill", minH: 0 })}
                  >
                    <For each={() => row.entries} key={(entry: GridEntry) => entry.key}>
                      {(entry: GridEntry) => (
                        <Box
                          role="cell"
                          label={itemText(entry.item, entry.index)}
                          accessSelected={props.boxSelect ? () => selectedKeys().includes(entry.key) : undefined}
                          style={() => ({
                            w: "fill",
                            minW: 0,
                            h: "fill",
                            minH: 0,
                            ...resolveStyle(props.itemStyle),
                          })}
                        >
                          {props.renderItem ? (
                            props.renderItem(entry.item, entry.index, state)
                          ) : (
                            <Text style={props.itemStyle}>{itemText(entry.item, entry.index)}</Text>
                          )}
                        </Box>
                      )}
                    </For>
                  </Grid>
                </Column>
              )}
            </For>
            <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
            <Show when={() => props.boxSelect === true && marquee.get() !== null}>
              <Box
                label="virtual-grid-marquee"
                style={() => {
                  const r = marqueeRect();
                  if (!r) return { position: "absolute", left: 0, top: 0, w: 0, h: 0 };
                  return {
                    position: "absolute",
                    left: r.x,
                    top: r.y,
                    w: r.w,
                    h: r.h,
                    radius: 4,
                    borderWidth: 1,
                    borderColor: "#7c3aed",
                    bg: "#7c3aed29",
                  };
                }}
              />
            </Show>
          </Column>
        </ScrollView>
      </Show>
    </Column>
  );
}
