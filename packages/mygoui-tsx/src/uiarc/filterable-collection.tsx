// UIArc filterable collection: search input paired with a bordered list and
// automatic query match highlighting, single selection and keyboard navigation.

import { Box, Column, For, Input, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../headless/hooks";
import { readReactive, strOf } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcInputFace, uiarcMotion, uiarcTheme } from "./styles";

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

interface Segment {
  text: string;
  match: boolean;
}

function splitMatch(name: string, query: string): Segment[] {
  const needle = query.trim();
  if (needle === "") return [{ text: name, match: false }];
  const lower = name.toLowerCase();
  const q = needle.toLowerCase();
  const out: Segment[] = [];
  let from = 0;
  while (from <= name.length) {
    const at = lower.indexOf(q, from);
    if (at < 0) {
      if (from < name.length) out.push({ text: name.slice(from), match: false });
      break;
    }
    if (at > from) out.push({ text: name.slice(from, at), match: false });
    out.push({ text: name.slice(at, at + q.length), match: true });
    from = at + q.length;
  }
  if (out.length === 0) out.push({ text: name, match: false });
  return out;
}

/** Ready-made searchable collection list with match highlighting and selection. */
export function UIArcFilterableCollection(props: UIArcFilterableCollectionProps): unknown {
  const { t, reduce } = uiarcTheme();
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
  const hoverKey = signal("");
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
    if (Boolean(readReactive(props.disabled, false))) return;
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
      w: "fill",
      minW: 0,
      gap: 8,
      align: "start",
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const searchBoxStyle = (): StyleSpec => ({
    position: "relative",
    w: "fill",
    minW: 0,
    h: 36,
    minH: 36,
    shrink: 0,
  });
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcInputFace(t(), reduce(), {
        w: "fill",
        minW: 0,
        h: 36,
        minH: 36,
        pl: 32,
        pr: 10,
      }),
      ...(props.searchStyle
        ? typeof props.searchStyle === "function"
          ? props.searchStyle()
          : props.searchStyle
        : {}),
    }),
    undefined
  );
  const paneStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      h: listHeight(),
      minH: 80,
      shrink: 0,
      overflow: "clip",
    }),
    props.listStyle
  );

  return (
    <Column style={rootStyle} disabled={props.disabled} hidden={props.hidden} key={props.key}>
      <Box style={searchBoxStyle}>
        <UIArcIcon
          name="Search"
          size={14}
          tone="muted"
          style={(): StyleSpec => ({ position: "absolute", left: 10, top: 11, shrink: 0 })}
        />
        <Input
          label={searchLabel}
          placeholder={placeholder}
          value={queryCtrl.read}
          disabled={props.disabled}
          style={inputStyle}
          onChange={(e: EventPayload) => queryCtrl.sync(e.value === undefined ? "" : String(e.value))}
        />
      </Box>
      <Show
        when={() => filtered().length > 0}
        fallback={
          <Box
            role="status"
            label={emptyLabel}
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              p: 16,
              align: "center",
              justify: "center",
              radius: 16,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
              shrink: 0,
            })}
          >
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true })}>
              {() => emptyLabel()}
            </Text>
          </Box>
        }
      >
        <Column
          role="listbox"
          label={listLabel}
          focusable
          onKeyDown={onListKeyDown}
          style={paneStyle}
        >
          <ScrollView
            {...scroll.scrollProps()}
            label={() => listLabel() + " scroll"}
            keepScrollbars={false}
            fadeEdges={props.fadeEdges === undefined ? { edges: "vertical", size: 18 } : props.fadeEdges}
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              h: "fill",
              minH: 0,
              overflow: "scroll",
            })}
          >
            <Column style={{ w: "fill", minW: 0, p: 6, gap: 0 }}>
            <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
            <For each={() => visibleWindow().rows} key={(entry: CollectionEntry) => entry.key + "@" + entry.index}>
              {(entry: CollectionEntry) => {
                const isSelected = () => selectedKey() === entry.key;
                const isHover = () => hoverKey.get() === entry.key;
                const segments = () => splitMatch(entry.name, queryCtrl.read());
                return (
                  <Row
                    role="option"
                    label={entry.name}
                    accessSelected={isSelected}
                    onClick={() => selectEntry(entry)}
                    onPointerEnter={() => hoverKey.set(entry.key)}
                    onPointerLeave={() => {
                      if (hoverKey.get() === entry.key) hoverKey.set("");
                    }}
                    style={(): StyleSpec => ({
                      direction: "horizontal",
                      align: "center",
                      gap: 8,
                      w: "fill",
                      minW: 0,
                      h: 40,
                      minH: 40,
                      px: 10,
                      radius: 6,
                      borderWidth: 0,
                      bg: isSelected() || isHover() ? t().surfaceMuted : "#00000000",
                      fg: t().foreground,
                      cursor: "pointer",
                      shrink: 0,
                      animate: uiarcMotion(reduce()),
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
                      <Row style={{ direction: "horizontal", align: "center", gap: 0, minW: 0, grow: 1 }}>
                        <For
                          each={segments}
                          key={(seg: Segment, i: number) => i + ":" + seg.text + ":" + (seg.match ? "m" : "n")}
                        >
                          {(seg: Segment) => (
                            <Text
                              style={(): StyleSpec => ({
                                fg: seg.match ? t().foreground : t().foreground,
                                bg: seg.match ? t().accentSubtle : "#00000000",
                                fontSize: TypeScale.sm,
                                fontWeight: seg.match ? TypeScale.labelWeight : TypeScale.bodyWeight,
                                noWrap: true,
                                radius: seg.match ? 3 : 0,
                                px: seg.match ? 1 : 0,
                              })}
                            >
                              {seg.text}
                            </Text>
                          )}
                        </For>
                      </Row>
                    )}
                  </Row>
                );
              }}
            </For>
            <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
            </Column>
          </ScrollView>
        </Column>
      </Show>
    </Column>
  );
}
