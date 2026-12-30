import { Box, Column, For, Grid, ScrollView, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, ScrollbarStyleSpec, StyleSpec } from "@mygo-tsx/core";
import { useNumberControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { asArray, clampNumber, itemText, keyText, resolveStyle } from "./utils";

export interface VirtualGridProps {
  items: Reactive<any[]>;
  /** Number of columns per row (default 3). */
  columns?: number;
  /** Row height in DIPs (default 84). */
  rowHeight?: number;
  /** Visible viewport height in DIPs (default 260). */
  viewportHeight?: number;
  overscan?: number;
  gap?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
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

/**
 * Windowing grid for large collections (fixed row geometry). Rows outside the
 * viewport are replaced by top/bottom spacers so only bounded cells mount; the
 * offset follows keyboard navigation or the controlled `scrollOffset` prop
 * because native ScrollView does not expose its scroll position to JS yet.
 */
export function HeadlessVirtualGrid(props: VirtualGridProps): unknown {
  const offsetCtrl = useNumberControl({
    value: props.scrollOffset,
    defaultValue: props.defaultScrollOffset ?? 0,
    onChange: props.onScrollOffsetChange,
  });
  const items = () => asArray<any>(readReactive<any[]>(props.items, []));
  const columns = () => Math.max(1, Math.floor(Number(props.columns ?? 3) || 3));
  const rowHeight = () => Math.max(1, Number(props.rowHeight ?? 84) || 84);
  const viewportHeight = () => Math.max(1, Number(props.viewportHeight ?? 260) || 260);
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
    Math.max(0, lay.totalHeight - viewportHeight());
  const effectiveOffset = (lay: GridLayout = layout()): number =>
    clampNumber(offsetCtrl.read(), 0, maxOffset(lay));
  const entryCache = new Map<string, GridEntry>();
  const rowCache = new Map<number, GridRow>();
  const visibleRows = (): GridRow[] => {
    const lay = layout();
    if (lay.totalRows === 0) return [];
    const offset = effectiveOffset(lay);
    const vh = viewportHeight();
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
    if (next !== cur) offsetCtrl.sync(next);
  };
  const scrollTo = (next: number) => {
    const lay = layout();
    const clamped = clampNumber(next, 0, maxOffset(lay));
    if (clamped !== effectiveOffset(lay)) offsetCtrl.sync(clamped);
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
        scrollBy(viewportHeight());
        return true;
      case "pageup":
        scrollBy(-viewportHeight());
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
          label={props.label ?? "Virtual grid"}
          keepScrollbars={props.keepScrollbars === undefined ? true : props.keepScrollbars}
          scrollbar={props.scrollbar}
          style={() => ({
            w: "fill",
            minW: 0,
            h: viewportHeight(),
            minH: 0,
            ...resolveStyle(props.viewportStyle),
          })}
        >
          <Column style={props.contentStyle}>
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
          </Column>
        </ScrollView>
      </Show>
    </Column>
  );
}
