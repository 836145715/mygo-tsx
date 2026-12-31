import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { createVirtualScroll } from "../../shared/scroll-window";
import { asArray, asStringArray, clampNumber, resolveStyle } from "./utils";

export interface ReorderableItem {
  id: string;
  label: string;
  description?: string;
  [key: string]: unknown;
}

export interface ReorderableListProps {
  items: Reactive<ReorderableItem[]>;
  order?: Reactive<string[]>;
  defaultOrder?: string[];
  onReorder?: (ids: string[], items: ReorderableItem[]) => void;
  /** Reference-style callback exposing moved row indices and insertion index. */
  onReorderRows?: (rows: number[], to: number) => void;
  /** Selected row id (controlled or default). */
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelectedChange?: (id: string) => void;
  /** Hide built-in move up/down buttons (drag handle and Alt+Arrow still reorder). */
  showMoveButtons?: boolean;
  /** Display 1-based tabular-nums position badge at row end. */
  showPosition?: boolean;
  positionStyle?: StyleSpec | (() => StyleSpec);
  /** Draw subtle 1px row dividers (default false). */
  showDividers?: boolean;
  /** Divider color token/hex used when showDividers is true. */
  dividerColor?: string;
  label?: Reactive<string>;
  rowHeight?: number;
  /** Visible viewport height in DIPs; defaults to the styled container height. */
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  style?: StyleSpec | (() => StyleSpec);
  rowStyle?: (
    item: ReorderableItem,
    index: number,
    state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  handleStyle?:
    | StyleSpec
    | (() => StyleSpec)
    | ((
        item: ReorderableItem,
        state: { dragging: () => boolean; dropTarget: () => boolean }
      ) => StyleSpec | (() => StyleSpec));
  buttonStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  renderHandle?: (item: ReorderableItem, state: { dragging: () => boolean }) => unknown;
  renderMoveUp?: (item: ReorderableItem, disabled: () => boolean) => unknown;
  renderMoveDown?: (item: ReorderableItem, disabled: () => boolean) => unknown;
}

interface DragState {
  id: string;
  from: number;
  startY: number;
  target: number;
}

/**
 * Vertical list whose order can be changed with move-up/move-down buttons,
 * Arrow Up/Down on the drag handle, or pointer drag on the handle using G25
 * pointer events (windowY delta / rowHeight -> target index). The resulting
 * id order is emitted through `onReorder` and kept locally when uncontrolled.
 */
export function HeadlessReorderableList(props: ReorderableListProps): unknown {
  const orderCtrl = useValueControl<string[]>({
    value: props.order,
    defaultValue: props.defaultOrder ?? [],
    normalize: asStringArray,
  });
  const drag = signal<DragState | null>(null);
  const localSelected = signal(props.defaultSelected ?? "");
  const selectedId = (): string =>
    props.selected !== undefined ? strOf(props.selected) : localSelected.get();
  const selectRow = (id: string) => {
    if (props.selected === undefined) localSelected.set(id);
    if (props.onSelectedChange) props.onSelectedChange(id);
  };
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const items = () => asArray<ReorderableItem>(readReactive<ReorderableItem[]>(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const showMoveButtons = (): boolean => props.showMoveButtons !== false;
  const rowHeight = () => Math.max(1, Number(props.rowHeight ?? 40) || 40);
  const styleHeight = (): number => {
    const st = resolveStyle(props.style);
    const h = (st as any).h !== undefined ? (st as any).h : (st as any).height;
    return typeof h === "number" && Number.isFinite(h) && h > 0 ? h : 0;
  };
  const viewportHeight = (): number => {
    if (props.viewportHeight !== undefined && Number(props.viewportHeight) > 0) {
      return Math.max(1, Number(props.viewportHeight));
    }
    const h = styleHeight();
    return h > 12 ? Math.max(1, h - 12) : 320;
  };
  const measuredViewport = () => Math.max(1, viewportHeight());
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
  const orderIds = () => asStringArray(orderCtrl.read());
  const ordered = (): ReorderableItem[] => {
    const list = items();
    const ids = orderIds();
    if (ids.length === 0) return list.slice();
    const byId = new Map<string, ReorderableItem>();
    for (const item of list) byId.set(item.id, item);
    const out: ReorderableItem[] = [];
    for (const id of ids) {
      const item = byId.get(id);
      if (item) {
        out.push(item);
        byId.delete(id);
      }
    }
    for (const item of list) {
      if (byId.has(item.id)) out.push(item);
    }
    return out;
  };
  const maxOffset = (): number => Math.max(0, ordered().length * rowHeight() - measuredViewport());
  const effectiveOffset = (): number => clampNumber(scroll.offset(), 0, maxOffset());
  const visibleWindow = (): { rows: { item: ReorderableItem; index: number }[]; start: number; end: number } => {
    const list = ordered();
    if (list.length === 0) return { rows: [], start: 0, end: 0 };
    const offset = effectiveOffset();
    const vh = measuredViewport();
    const rh = rowHeight();
    let start = Math.floor(offset / rh);
    let end = Math.floor((offset + vh - 1) / rh) + 1;
    const os = overscan();
    start = clampNumber(start - os, 0, list.length);
    end = clampNumber(end + os, start, list.length);
    const rows: { item: ReorderableItem; index: number }[] = [];
    for (let i = start; i < end; i++) rows.push({ item: list[i], index: i });
    return { rows, start, end };
  };
  const topHeight = (): number => {
    const w = visibleWindow();
    return w.rows.length === 0 ? 0 : w.start * rowHeight();
  };
  const bottomHeight = (): number => {
    const w = visibleWindow();
    if (w.rows.length === 0) return 0;
    return Math.max(0, ordered().length * rowHeight() - w.end * rowHeight());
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
  const moveItem = (from: number, to: number) => {
    if (disabled()) return;
    const list = ordered();
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const next = list.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const ids = next.map((item) => item.id);
    orderCtrl.sync(ids);
    ensureRowVisible(to);
    if (props.onReorder) props.onReorder(ids, next);
    if (props.onReorderRows) props.onReorderRows([from], to);
  };
  const onHandlePointer = (index: number, e: EventPayload) => {
    if (disabled()) return;
    const kind = String(e.kind || "");
    const button = e.button === undefined ? 0 : Number(e.button);
    const list = ordered();
    const item = list[index];
    if (!item) return;
    const y = Number(e.windowY !== undefined ? e.windowY : e.y ?? 0);
    if (kind === "press") {
      if (button !== 0) return;
      drag.set({ id: item.id, from: index, startY: y, target: index });
      return;
    }
    if (kind === "move") {
      const cur = drag.get();
      if (!cur) return;
      const target = clampNumber(cur.from + Math.round((y - cur.startY) / rowHeight()), 0, list.length - 1);
      if (target !== cur.target) drag.set({ ...cur, target });
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const cur = drag.get();
      if (!cur) return;
      drag.set(null);
      if (kind === "release") moveItem(cur.from, cur.target);
    }
  };
  const onHandleKeyDown = (index: number, e: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(e.key || "");
    if (!key) return false;
    const last = Math.max(0, ordered().length - 1);
    switch (key) {
      case "up":
        moveItem(index, Math.max(0, index - 1));
        return true;
      case "down":
        moveItem(index, Math.min(last, index + 1));
        return true;
      case "home":
        moveItem(index, 0);
        return true;
      case "end":
        moveItem(index, last);
        return true;
      default:
        return false;
    }
  };
  return (
    <Column
      role="list"
      label={props.label ?? "Reorderable list"}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <ScrollView
        {...scroll.scrollProps()}
        label={() => (strOf(props.label) || "Reorderable list") + " scroll"}
        keepScrollbars={false}
        fadeEdges={props.fadeEdges}
        style={() => ({
          w: "fill",
          minW: 0,
          h: viewportHeight(),
          minH: 0,
          overflow: "scroll",
          shrink: 0,
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
          <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
          <For each={() => visibleWindow().rows} key={(entry: { item: ReorderableItem; index: number }) => entry.item.id + "@" + entry.index}>
            {(entry: { item: ReorderableItem; index: number }) => {
          const item = entry.item;
          const index = entry.index;
          const state = {
            dragging: () => drag.get()?.id === item.id,
            dropTarget: () => drag.get()?.target === index,
            selected: () => selectedId() === item.id,
          };
          const atStart = index <= 0;
          const atEnd = index >= ordered().length - 1;
          return (
            <Row
              role="listitem"
              label={item.label}
              checked={() => selectedId() === item.id}
              onClick={() => selectRow(item.id)}
              style={() => ({
                position: "relative",
                direction: "horizontal",
                align: "center",
                gap: 8,
                w: "fill",
                minW: 0,
                h: rowHeight(),
                minH: rowHeight(),
                shrink: 0,
                ...resolveStyle(props.rowStyle?.(item, index, state)),
              })}
            >
              <Box
                role="button"
                label={"Drag " + (strOf(item.label) || item.id)}
                focusable={!disabled()}
                style={() => {
                  const hs = props.handleStyle;
                  const resolved =
                    typeof hs === "function"
                      ? (hs as any).length >= 2
                        ? resolveStyle((hs as any)(item, state))
                        : resolveStyle(hs as () => StyleSpec)
                      : hs || {};
                  return {
                    w: 26,
                    h: 26,
                    minW: 26,
                    minH: 26,
                    shrink: 0,
                    direction: "horizontal",
                    align: "center",
                    justify: "center",
                    ...resolved,
                  };
                }}
                onPointer={(e: EventPayload) => onHandlePointer(index, e)}
                onKeyDown={(e: EventPayload) => onHandleKeyDown(index, e)}
              >
                {props.renderHandle ? (
                  props.renderHandle(item, state)
                ) : (
                  <Text style={{ noWrap: true }}>⋮⋮</Text>
                )}
              </Box>
              <Column style={{ grow: 1, minW: 0, gap: 0 }}>
                <Text style={() => ({ noWrap: true, ...resolveStyle(props.labelStyle) })}>
                  {item.label}
                </Text>
                {item.description ? (
                  <Text style={() => ({ noWrap: true, ...resolveStyle(props.descriptionStyle) })}>
                    {item.description}
                  </Text>
                ) : null}
              </Column>
              <Show when={showMoveButtons}>
              <ButtonBase
                label={"Move " + (strOf(item.label) || item.id) + " up"}
                disabled={() => atStart || disabled()}
                style={props.buttonStyle}
                onClick={() => moveItem(index, index - 1)}
              >
                {props.renderMoveUp ? (
                  props.renderMoveUp(item, () => atStart || disabled())
                ) : (
                  <Text style={{ noWrap: true }}>↑</Text>
                )}
              </ButtonBase>
              </Show>
              <Show when={showMoveButtons}>
              <ButtonBase
                label={"Move " + (strOf(item.label) || item.id) + " down"}
                disabled={() => atEnd || disabled()}
                style={props.buttonStyle}
                onClick={() => moveItem(index, index + 1)}
              >
                {props.renderMoveDown ? (
                  props.renderMoveDown(item, () => atEnd || disabled())
                ) : (
                  <Text style={{ noWrap: true }}>↓</Text>
                )}
              </ButtonBase>
              </Show>
              {props.showPosition ? (
                <Text
                  style={() => ({
                    fontSize: 12,
                    fontFeatures: "tnum",
                    shrink: 0,
                    noWrap: true,
                    ...resolveStyle(props.positionStyle),
                  })}
                >
                  {String(index + 1).padStart(2, "0")}
                </Text>
              ) : null}
              {props.showDividers ? (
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
              ) : null}
            </Row>
          );
        }}
          </For>
          <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
        </Column>
      </ScrollView>
    </Column>
  );
}
