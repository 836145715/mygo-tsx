// UIArc filterable collection: search input paired with a bordered scrollable
// list and automatic query match highlighting, single selection and keyboard
// navigation. Mirrors the mygoui v0.6.0 blocks.FilterableCollection surface.

import { Box, Column, For, Row, ScrollView, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../headless/hooks";
import { readReactive, strOf } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { MotionTokens } from "../theme";
import { UIArcEmptyState } from "./empty-state";
import { matchHighlightColor } from "./match-highlight";
import { UIArcSearchInput } from "./search-input";
import { uiarcTheme } from "./styles";

export type FilterCollectionItem =
  | string
  | {
      id: string;
      label: string;
      description?: string;
      [key: string]: unknown;
    };

export interface FilterCollectionSearch {
  label?: string;
  placeholder?: string;
  style?: StyleSpec | (() => StyleSpec);
}

export interface UIArcFilterableCollectionProps {
  items: Reactive<FilterCollectionItem[]>;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelectionChange?: (key: string) => void;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  search?: FilterCollectionSearch;
  searchLabel?: Reactive<string>;
  placeholder?: Reactive<string>;
  listLabel?: Reactive<string>;
  listHeight?: number;
  /** Extra rows rendered above and below the viewport (default 2). */
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  emptyLabel?: Reactive<string>;
  renderItem?: (item: FilterCollectionItem, key: string, index: number) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: (item: FilterCollectionItem, index: number) => StyleSpec | (() => StyleSpec);
  searchStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface CollectionEntry {
  item: FilterCollectionItem;
  key: string;
  name: string;
  index: number;
}

function nameOf(item: FilterCollectionItem): string {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    if (item.label !== undefined) return String(item.label);
    if (item.id !== undefined) return String(item.id);
  }
  return "";
}

function keyOf(item: FilterCollectionItem, index: number): string {
  if (typeof item === "string") return item;
  if (item && typeof item === "object" && item.id !== undefined) return String(item.id);
  return String(index);
}

/** Ready-made searchable collection list with match highlighting and selection. */
export function UIArcFilterableCollection(props: UIArcFilterableCollectionProps): unknown {
  const { t } = uiarcTheme();
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const selectedCtrl = useStringControl({
    value: props.selected,
    defaultValue: props.defaultSelected ?? "",
    onChange: props.onSelectionChange,
  });
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const rowHeight = () => 40;
  const listHeight = () => Math.max(80, Number(props.listHeight ?? 210) || 210);
  const viewportHeight = () => Math.max(1, listHeight() - 12);
  const measuredViewport = () => Math.max(1, viewportHeight());
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
  const disabled = () => Boolean(readReactive(props.disabled, false));

  const allEntries = (): CollectionEntry[] => {
    const raw = readReactive<FilterCollectionItem[]>(props.items, []);
    const list = Array.isArray(raw) ? (raw as FilterCollectionItem[]) : [];
    return list.map((item, index) => ({ item, key: keyOf(item, index), name: nameOf(item), index }));
  };
  const filtered = (): CollectionEntry[] => {
    const q = queryCtrl.read().trim().toLowerCase();
    const entries = allEntries();
    if (q === "") return entries;
    return entries.filter((entry) => entry.name.toLowerCase().includes(q));
  };
  const maxOffset = (): number => Math.max(0, filtered().length * rowHeight() - measuredViewport());
  const effectiveOffset = (): number => Math.min(Math.max(0, scroll.offset()), maxOffset());
  const visibleWindow = (): { rows: CollectionEntry[]; start: number; end: number } => {
    const entries = filtered();
    if (entries.length === 0) return { rows: [], start: 0, end: 0 };
    const offset = effectiveOffset();
    const vh = measuredViewport();
    const rh = rowHeight();
    let start = Math.floor(offset / rh);
    let end = Math.floor((offset + vh - 1) / rh) + 1;
    const os = overscan();
    start = Math.max(0, Math.min(entries.length, start - os));
    end = Math.max(start, Math.min(entries.length, end + os));
    return { rows: entries.slice(start, end), start, end };
  };
  const topHeight = (): number => {
    const w = visibleWindow();
    return w.rows.length === 0 ? 0 : w.start * rowHeight();
  };
  const bottomHeight = (): number => {
    const w = visibleWindow();
    if (w.rows.length === 0) return 0;
    return Math.max(0, filtered().length * rowHeight() - w.end * rowHeight());
  };
  const ensureRowVisible = (index: number) => {
    if (index < 0) return;
    const top = index * rowHeight();
    const bottom = top + rowHeight();
    const offset = effectiveOffset();
    const vh = measuredViewport();
    if (top < offset) scroll.setOffset(top);
    else if (bottom > offset + vh) scroll.setOffset(bottom - vh);
  };
  const selectedKey = () => selectedCtrl.read();
  const selectEntry = (entry: CollectionEntry) => {
    if (disabled()) return;
    if (selectedKey() !== entry.key) selectedCtrl.sync(entry.key);
  };
  const listLabel = () => (props.listLabel !== undefined ? strOf(props.listLabel) : "Items");
  const searchLabel = () =>
    props.search?.label !== undefined
      ? props.search.label
      : props.searchLabel !== undefined
        ? strOf(props.searchLabel)
        : "Search";
  const placeholder = () => {
    if (props.search?.placeholder !== undefined) return props.search.placeholder;
    if (props.placeholder !== undefined) return strOf(props.placeholder);
    return "Filter list...";
  };
  const emptyLabel = () =>
    props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No matching component";

  const onListKeyDown = (e: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(e.key || "");
    if (!key) return false;
    const entries = filtered();
    if (entries.length === 0) return false;
    const curKey = selectedKey();
    const cur = entries.findIndex((entry) => entry.key === curKey);
    let next = cur;
    switch (key) {
      case "down":
        next = cur < 0 ? 0 : Math.min(entries.length - 1, cur + 1);
        break;
      case "up":
        next = cur < 0 ? entries.length - 1 : Math.max(0, cur - 1);
        break;
      case "home":
        next = 0;
        break;
      case "end":
        next = entries.length - 1;
        break;
      case "enter":
      case "space":
        if (cur >= 0) selectEntry(entries[cur]);
        return true;
      default:
        return false;
    }
    ensureRowVisible(next);
    selectEntry(entries[next]);
    return true;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      minH: 0,
      gap: 8,
    }),
    props.style
  );
  const searchStyle = mergeStyle(
    (): StyleSpec => ({
      ...(props.search?.style
        ? typeof props.search.style === "function"
          ? props.search.style()
          : props.search.style
        : {}),
    }),
    props.searchStyle
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      h: listHeight(),
      minH: 0,
      shrink: 0,
      p: 6,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      overflow: "scroll",
    }),
    props.listStyle
  );
  const rowMotion: StyleSpec["animate"] = {
    duration: 400,
    easing: MotionTokens.ease.standard,
    colors: true,
  };
  const queryText = () => queryCtrl.read().trim();
  const rowTextStyle = (): StyleSpec => ({ singleLine: true });

  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      <UIArcSearchInput
        label={searchLabel}
        placeholder={placeholder}
        value={queryCtrl.read}
        clearLabel="Clear"
        clearable
        search
        style={searchStyle}
        onChange={(value: string) => queryCtrl.sync(value ?? "")}
      />
      <Show
        when={() => filtered().length > 0}
        fallback={<UIArcEmptyState label={emptyLabel} title={emptyLabel} />}
      >
        <ScrollView
          {...scroll.scrollProps()}
          role="list"
          label={listLabel}
          focusable
          disabled={props.disabled}
          onKeyDown={onListKeyDown}
          keepScrollbars={false}
          scrollbar={() => ({ thumb: t().dark ? "#ffffff59" : "#00000052" })}
          fadeEdges={props.fadeEdges}
          style={listStyle}
        >
          <Show when={() => topHeight() > 0}>
            <Box style={() => ({ w: "fill", minW: 0, h: topHeight(), minH: 0, shrink: 0 })} />
          </Show>
          <For each={() => visibleWindow().rows} key={(entry: CollectionEntry) => entry.key}>
            {(entry: CollectionEntry) => {
              const isSelected = () => selectedKey() === entry.key;
              return (
                <Row
                  role="listitem"
                  label={entry.name}
                  focusable
                  accessSelected={isSelected}
                  highlightText={() => ({
                    terms: queryText() === "" ? [] : [queryText()],
                    color: matchHighlightColor(t()),
                  })}
                  onPointer={(e: EventPayload) => {
                    const kind = String(e.kind || "");
                    const button = e.button === undefined ? 0 : Number(e.button);
                    if (kind === "press" && button === 0) selectEntry(entry);
                  }}
                  onClick={() => selectEntry(entry)}
                  style={(): StyleSpec => ({
                    direction: "horizontal",
                    align: "center",
                    gap: 8,
                    w: "fill",
                    minW: 0,
                    h: rowHeight(),
                    minH: rowHeight(),
                    shrink: 0,
                    px: 10,
                    py: 0,
                    radius: 6,
                    borderWidth: 0,
                    bg: isSelected() ? t().surfaceMuted : "#00000000",
                    fg: t().foreground,
                    hover: { bg: t().surfaceMuted },
                    animate: rowMotion,
                    ...(props.itemStyle
                      ? typeof props.itemStyle(entry.item, entry.index) === "function"
                        ? (props.itemStyle(entry.item, entry.index) as () => StyleSpec)()
                        : (props.itemStyle(entry.item, entry.index) as StyleSpec)
                      : {}),
                  })}
                >
                  {props.renderItem ? (
                    props.renderItem(entry.item, entry.key, entry.index)
                  ) : (
                    <Text style={rowTextStyle}>{entry.name}</Text>
                  )}
                </Row>
              );
            }}
          </For>
          <Show when={() => bottomHeight() > 0}>
            <Box style={() => ({ w: "fill", minW: 0, h: bottomHeight(), minH: 0, shrink: 0 })} />
          </Show>
        </ScrollView>
      </Show>
    </Column>
  );
}
