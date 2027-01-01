import { Box, Column, For, Row, ScrollView, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type {
  EventPayload,
  NodeHandle,
  Reactive,
  RefObject,
  ScrollFadeSpec,
  ScrollbarStyleSpec,
  StyleSpec,
} from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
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
    state: { offset: () => number; totalHeight: () => number; selected: () => boolean }
  ) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: (
    item: any,
    index: number,
    state?: { selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  keepScrollbars?: Reactive<boolean>;
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  /** Row role for accessible rows (omitted by default). */
  rowRole?: "listitem" | "option";
  /** Accessible row name resolver. */
  rowLabel?: (item: any, index: number) => string;
  /** Row activation callback. */
  onRowClick?: (item: any, index: number) => void;
  /** Selected row identity (item value/key), controlled or uncontrolled. */
  selected?: Reactive<any>;
  defaultSelected?: any;
  /** Selection change callback receiving the selected item and index. */
  onSelectionChange?: (item: any, index: number) => void;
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

/** Stable identity used to compare a row against the selected value. */
function selectionKeyOf(
  item: any,
  index: number,
  getKey?: (item: any, index: number) => string | number
): string {
  if (getKey) return String(getKey(item, index));
  if (item && typeof item === "object") {
    const obj = item as Record<string, unknown>;
    if (obj.id !== undefined && obj.id !== null) return String(obj.id);
    if (obj.key !== undefined && obj.key !== null) return String(obj.key);
  }
  if (item !== undefined && item !== null) return String(item);
  return String(index);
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
  const localSelected = signal<any>(props.defaultSelected);
  const rootRef = createRef();
  const refsVersion = signal(0);
  const items = () => asArray<any>(readReactive<any[]>(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const viewportHeight = () => Math.max(1, Number(props.viewportHeight ?? 240) || 240);
  const measuredViewport = () => Math.max(1, scroll.viewportHeight(viewportHeight()));
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
  const contentPadding = (): { top: number; bottom: number } => {
    const st = resolveStyle(props.contentStyle) as Record<string, unknown>;
    const n = (v: unknown) => {
      const x = Number(v);
      return Number.isFinite(x) ? x : 0;
    };
    const all = n(st.p);
    const py = st.py !== undefined ? n(st.py) : all;
    return {
      top: st.pt !== undefined ? n(st.pt) : py,
      bottom: st.pb !== undefined ? n(st.pb) : py,
    };
  };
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
  const selectedValue = (): any =>
    props.selected !== undefined ? readReactive<any>(props.selected) : localSelected.get();
  const selectedKey = (): string | null => {
    const value = selectedValue();
    if (value === undefined || value === null) return null;
    if (value && typeof value === "object") {
      const obj = value as Record<string, unknown>;
      if (obj.id !== undefined && obj.id !== null) return String(obj.id);
      if (obj.key !== undefined && obj.key !== null) return String(obj.key);
    }
    return String(value);
  };
  const isSelected = (item: any, index: number): boolean => {
    const key = selectedKey();
    return key !== null && key === selectionKeyOf(item, index, props.getKey);
  };
  const selectedIndex = (): number => {
    const key = selectedKey();
    if (key === null) return -1;
    const list = items();
    for (let i = 0; i < list.length; i++) {
      if (selectionKeyOf(list[i], i, props.getKey) === key) return i;
    }
    return -1;
  };
  const contentTotal = (lay: VirtualLayout): number => {
    const pad = contentPadding();
    return pad.top + lay.total + pad.bottom;
  };
  const maxOffset = (lay: VirtualLayout = layout()): number =>
    Math.max(0, contentTotal(lay) - measuredViewport());
  const effectiveOffset = (lay: VirtualLayout = layout()): number =>
    clampNumber(scroll.offset(), 0, maxOffset(lay));
  const visibleRange = (): { lay: VirtualLayout; start: number; end: number } => {
    const lay = layout();
    if (lay.list.length === 0) return { lay, start: 0, end: 0 };
    const pad = contentPadding().top;
    const offset = effectiveOffset(lay);
    const vh = measuredViewport();
    let start = 0;
    while (start < lay.list.length && pad + lay.offsets[start + 1] <= offset) start++;
    let end = start;
    while (end < lay.list.length && pad + lay.offsets[end] < offset + vh) end++;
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
  const scrollTo = (next: number) => {
    const lay = layout();
    const clamped = clampNumber(next, 0, maxOffset(lay));
    if (clamped !== effectiveOffset(lay)) scroll.setOffset(clamped);
  };
  const scrollBy = (delta: number) => {
    const lay = layout();
    const cur = effectiveOffset(lay);
    scrollTo(cur + delta);
  };
  const ensureRowVisible = (index: number) => {
    const lay = layout();
    if (index < 0 || index >= lay.list.length) return;
    const pad = contentPadding().top;
    const top = pad + lay.offsets[index];
    const bottom = pad + lay.offsets[index + 1];
    const offset = effectiveOffset(lay);
    const vh = measuredViewport();
    if (top < offset) scroll.setOffset(top);
    else if (bottom > offset + vh) scroll.setOffset(bottom - vh);
  };
  const refs = new Map<string, RefObject<NodeHandle>>();
  const refFor = (key: string): RefObject<NodeHandle> => {
    let r = refs.get(key);
    if (!r) {
      r = createRef<NodeHandle>();
      refs.set(key, r);
    }
    return r;
  };
  const rowRefCallback = (key: string) => (handle: NodeHandle | null) => {
    const ref = refFor(key);
    if (ref.current !== handle) {
      ref.current = handle;
      refsVersion.set(refsVersion.get() + 1);
    }
  };
  const focusRoot = () => {
    const handle = rootRef.current;
    if (handle) handle.focus({ preventScroll: true });
  };
  const activeDescendant = (): NodeHandle | null => {
    refsVersion.get();
    const key = selectedKey();
    if (key === null) return null;
    for (const entry of visibleEntries()) {
      if (selectionKeyOf(entry.item, entry.index, props.getKey) === key) {
        return refFor(entry.key).current;
      }
    }
    return null;
  };
  const writeSelection = (item: any, index: number) => {
    if (props.selected === undefined) {
      localSelected.set(item);
    } else if (!props.onSelectionChange && isSignalLike(props.selected)) {
      (props.selected as { set: (value: any) => void }).set(item);
    }
    if (props.onSelectionChange) props.onSelectionChange(item, index);
  };
  const selectRow = (item: any, index: number) => {
    if (disabled()) return;
    if (!isSelected(item, index)) writeSelection(item, index);
  };
  const selectByIndex = (index: number) => {
    const lay = layout();
    if (index < 0 || index >= lay.list.length) return;
    const item = lay.list[index];
    selectRow(item, index);
    ensureRowVisible(index);
    focusRoot();
  };
  const onKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    const lay = layout();
    const vh = measuredViewport();
    const cur = effectiveOffset(lay);
    let first = 0;
    while (first < lay.list.length && lay.offsets[first + 1] <= cur) first++;
    const selIdx = selectedIndex();
    const anchor = selIdx >= 0 ? selIdx : first;
    switch (key) {
      case "down":
        if (lay.list.length > 0) selectByIndex(clampNumber(anchor + 1, 0, lay.list.length - 1));
        return true;
      case "up":
        if (lay.list.length > 0) selectByIndex(clampNumber(anchor - 1, 0, lay.list.length - 1));
        return true;
      case "pagedown":
        scrollBy(vh);
        return true;
      case "pageup":
        scrollBy(-vh);
        return true;
      case "home":
        scrollTo(0);
        if (lay.list.length > 0) selectByIndex(0);
        return true;
      case "end":
        scrollTo(maxOffset(lay));
        if (lay.list.length > 0) selectByIndex(lay.list.length - 1);
        return true;
      case "enter":
      case "space": {
        const entry = visibleEntries().find((x) => x.index === anchor);
        if (entry) {
          selectRow(entry.item, entry.index);
          if (props.onRowClick) props.onRowClick(entry.item, entry.index);
        }
        return true;
      }
      default:
        return false;
    }
  };
  const label = () => (props.label !== undefined ? strOf(props.label) : "Virtual list");
  const emptyLabel = () => (props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No items");
  const state = {
    offset: () => effectiveOffset(),
    totalHeight: () => layout().total,
    selected: () => selectedKey() !== null,
  };
  return (
    <Column
      ref={rootRef}
      role="list"
      label={props.label ?? "Virtual list"}
      focusable
      activeDescendant={activeDescendant}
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
          role="none"
          label={label}
          keepScrollbars={props.keepScrollbars === undefined ? false : props.keepScrollbars}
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
                  ref={rowRefCallback(entry.key)}
                  focusable
                  tabStop={false}
                  accessSelected={() => isSelected(entry.item, entry.index)}
                  onFocusChange={(e: EventPayload) => {
                    if (e.value === true) {
                      selectRow(entry.item, entry.index);
                      focusRoot();
                    }
                  }}
                  onPress={(e: EventPayload) => {
                    if (e.value === true) {
                      selectRow(entry.item, entry.index);
                      focusRoot();
                    }
                  }}
                  onClick={() => {
                    if (disabled()) return;
                    selectRow(entry.item, entry.index);
                    focusRoot();
                    if (props.onRowClick) props.onRowClick(entry.item, entry.index);
                  }}
                  onKeyDown={(e: EventPayload) => onKeyDown(e)}
                  style={() => ({
                    position: "relative",
                    direction: "horizontal",
                    align: "center",
                    w: "fill",
                    minW: 0,
                    shrink: 0,
                    focusRing: false,
                    h: rowHeightOf(entry.item, entry.index),
                    minH: rowHeightOf(entry.item, entry.index),
                    ...resolveStyle(props.rowStyle?.(entry.item, entry.index, {
                      selected: () => isSelected(entry.item, entry.index),
                    })),
                  })}
                >
                  {props.renderItem ? (
                    props.renderItem(entry.item, entry.index, {
                      ...state,
                      selected: () => isSelected(entry.item, entry.index),
                    })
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
