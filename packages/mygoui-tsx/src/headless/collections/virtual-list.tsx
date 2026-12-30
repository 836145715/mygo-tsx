import { Box, Column, For, Row, ScrollView, Show, Text } from "@mygo-tsx/core";
import type {
  EventPayload,
  Reactive,
  ScrollFadeSpec,
  ScrollbarStyleSpec,
  StyleSpec,
} from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { createVirtualScroll } from "../../shared/scroll-window";
import { asArray, clampNumber, itemText, keyText, resolveStyle } from "./utils";

export interface VirtualListProps {
  items: Reactive<any[]>;
  /** Fixed row height or a per-item height resolver (DIPs). */
  itemHeight?: number | ((item: any, index: number) => number);
  /** Visible viewport height in DIPs (default 240). */
  viewportHeight?: number;
  /** Extra rows rendered above and below the viewport (default 2). */
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  /** Keep the content end in view as content grows (native ScrollView FollowEnd). */
  followEnd?: Reactive<boolean>;
  /** Native ScrollView edge fades (reachable edges by default). */
  fadeEdges?: Reactive<ScrollFadeSpec>;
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
  rowStyle?: (item: any, index: number) => StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  /** Row role for accessible rows (omitted by default). */
  rowRole?: "listitem" | "option";
  /** Accessible row name resolver. */
  rowLabel?: (item: any, index: number) => string;
  /** Row activation callback. */
  onRowClick?: (item: any, index: number) => void;
  /** Draw subtle 1px row dividers (default false). */
  showDividers?: boolean;
  /** Divider color token/hex used when showDividers is true. */
  dividerColor?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface VirtualRowEntry {
  item: any;
  index: number;
  key: string;
}

interface VirtualLayout {
  list: any[];
  heights: number[];
  offsets: number[];
  total: number;
}

/**
 * Windowed vertical list backed by native ScrollView metrics. The window
 * follows the native scroll offset/viewport (wheel, thumb drag, keyboard,
 * controlled offset, scrollTo and FollowEnd) and mounts only rows intersecting
 * the viewport plus overscan; top/bottom spacers preserve the full scroll
 * extent.
 */
export function HeadlessVirtualList(props: VirtualListProps): unknown {
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const items = () => asArray<any>(readReactive<any[]>(props.items, []));
  const viewportHeight = () => Math.max(1, Number(props.viewportHeight ?? 240) || 240);
  const measuredViewport = () => Math.max(1, viewportHeight());
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
  const rowHeightOf = (item: any, index: number): number => {
    const raw = typeof props.itemHeight === "function" ? props.itemHeight(item, index) : props.itemHeight;
    return Math.max(1, Number(raw ?? 32) || 32);
  };
  const layout = (): VirtualLayout => {
    const list = items();
    const heights: number[] = new Array(list.length);
    const offsets: number[] = new Array(list.length + 1);
    offsets[0] = 0;
    for (let i = 0; i < list.length; i++) {
      const h = rowHeightOf(list[i], i);
      heights[i] = h;
      offsets[i + 1] = offsets[i] + h;
    }
    return { list, heights, offsets, total: offsets[list.length] };
  };
  const maxOffset = (lay: VirtualLayout = layout()): number =>
    Math.max(0, lay.total - measuredViewport());
  const effectiveOffset = (lay: VirtualLayout = layout()): number =>
    clampNumber(scroll.offset(), 0, maxOffset(lay));
  const visibleRange = (): { lay: VirtualLayout; start: number; end: number } => {
    const lay = layout();
    if (lay.list.length === 0) return { lay, start: 0, end: 0 };
    const offset = effectiveOffset(lay);
    const vh = measuredViewport();
    let start = 0;
    while (start < lay.list.length && lay.offsets[start + 1] <= offset) start++;
    let end = start;
    while (end < lay.list.length && lay.offsets[end] < offset + vh) end++;
    const os = overscan();
    start = clampNumber(start - os, 0, lay.list.length);
    end = clampNumber(end + os, start, lay.list.length);
    return { lay, start, end };
  };
  const entryCache = new Map<string, VirtualRowEntry>();
  const visibleEntries = (): VirtualRowEntry[] => {
    const { lay, start, end } = visibleRange();
    const out: VirtualRowEntry[] = [];
    for (let i = start; i < end; i++) {
      const item = lay.list[i];
      const key = keyText(item, i, props.getKey);
      const cacheKey = key + ":" + i;
      const cached = entryCache.get(cacheKey);
      if (cached && cached.item === item && cached.index === i && cached.key === key) {
        out.push(cached);
      } else {
        const entry = { item, index: i, key };
        entryCache.set(cacheKey, entry);
        out.push(entry);
      }
    }
    return out;
  };
  const topHeight = (): number => {
    const { lay, start } = visibleRange();
    return lay.list.length === 0 ? 0 : lay.offsets[start];
  };
  const bottomHeight = (): number => {
    const { lay, end } = visibleRange();
    if (lay.list.length === 0) return 0;
    return Math.max(0, lay.total - lay.offsets[end]);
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
  const onKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    const lay = layout();
    const vh = measuredViewport();
    const cur = effectiveOffset(lay);
    let first = 0;
    while (first < lay.list.length && lay.offsets[first + 1] <= cur) first++;
    const step = lay.heights[first] ?? 32;
    switch (key) {
      case "down":
        scrollBy(step);
        return true;
      case "up":
        scrollBy(-step);
        return true;
      case "pagedown":
        scrollBy(vh);
        return true;
      case "pageup":
        scrollBy(-vh);
        return true;
      case "home":
        scrollTo(0);
        return true;
      case "end":
        scrollTo(maxOffset(lay));
        return true;
      default:
        return false;
    }
  };
  const label = () => (props.label !== undefined ? strOf(props.label) : "Virtual list");
  const emptyLabel = () => (props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No items");
  const state = {
    offset: () => effectiveOffset(),
    totalHeight: () => layout().total,
  };
  return (
    <Column
      role="list"
      label={props.label ?? "Virtual list"}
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
          label={label}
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
          <Column style={props.contentStyle}>
            <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
            <For each={visibleEntries} key={(entry: VirtualRowEntry) => entry.key}>
              {(entry: VirtualRowEntry) => (
                <Row
                  role={props.rowRole}
                  label={props.rowLabel ? () => props.rowLabel!(entry.item, entry.index) : undefined}
                  onClick={props.onRowClick ? () => props.onRowClick!(entry.item, entry.index) : undefined}
                  style={() => ({
                    position: "relative",
                    direction: "horizontal",
                    align: "center",
                    w: "fill",
                    minW: 0,
                    shrink: 0,
                    h: rowHeightOf(entry.item, entry.index),
                    minH: rowHeightOf(entry.item, entry.index),
                    ...resolveStyle(props.rowStyle?.(entry.item, entry.index)),
                  })}
                >
                  {props.renderItem ? (
                    props.renderItem(entry.item, entry.index, state)
                  ) : (
                    <Text style={props.itemStyle}>{itemText(entry.item, entry.index)}</Text>
                  )}
                  <Show when={() => props.showDividers === true}>
                    <Box
                      style={() => ({
                        position: "absolute",
                        left: 0,
                        right: 0,
                        bottom: 0,
                        h: 1,
                        minH: 1,
                        bg: props.dividerColor || "#00000000",
                      })}
                    />
                  </Show>
                </Row>
              )}
            </For>
            <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
          </Column>
        </ScrollView>
      </Show>
    </Column>
  );
}
