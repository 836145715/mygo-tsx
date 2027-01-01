import { Box, Column, For, Row, ScrollView, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeBounds, NodeHandle, Reactive, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { createVirtualScroll } from "../../shared/scroll-window";
import { asArray, asStringArray, clampNumber, resolveStyle } from "./utils";

export interface ReorderableItem {
  id: string;
  label: string;
  description?: string;
  [key: string]: unknown;
}

interface RowState {
  dragging: () => boolean;
  dropTarget: () => boolean;
  selected: () => boolean;
  ghost?: () => boolean;
}

export interface ReorderableListProps {
  items: Reactive<ReorderableItem[]>;
  order?: Reactive<string[]>;
  defaultOrder?: string[];
  onReorder?: (ids: string[], items: ReorderableItem[]) => void;
  /** Reference-style callback exposing moved row indices and insertion gap before removal. */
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
    state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean; ghost?: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  handleStyle?:
    | StyleSpec
    | (() => StyleSpec)
    | ((
        item: ReorderableItem,
        state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean; ghost?: () => boolean }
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
  /** Position glide transition for rows that move after a reorder. */
  moveAnimation?: StyleSpec["animate"];
  /** Drop line/dot accent color. */
  dropIndicatorColor?: string;
  /** List focus ring overlay style (border color/radius around the list). */
  focusRingStyle?: StyleSpec | (() => StyleSpec);
}

interface PressInfo {
  id: string;
  from: number;
  pressX: number;
  pressY: number;
  pressScroll: number;
  rowW: number;
  rowH: number;
}

interface DragState extends PressInfo {
  curX: number;
  curY: number;
  target: number;
}

const DRAG_START = 4;

function eventPoint(e: EventPayload): { x: number; y: number; button: number; kind: string } {
  const kind = String(e.kind || "");
  const rawX = Number(e.windowX !== undefined ? e.windowX : e.x ?? 0);
  const rawY = Number(e.windowY !== undefined ? e.windowY : e.y ?? 0);
  return {
    kind,
    button: e.button === undefined ? 0 : Number(e.button),
    x: Number.isFinite(rawX) ? rawX : 0,
    y: Number.isFinite(rawY) ? rawY : 0,
  };
}

function numericInset(st: StyleSpec, key: "p" | "pt" | "pl" | "pr" | "borderWidth"): number {
  const direct = (st as any)[key];
  if (typeof direct === "number" && Number.isFinite(direct)) return direct;
  if (key === "pt" || key === "pl" || key === "pr") {
    const p = (st as any).p;
    if (typeof p === "number" && Number.isFinite(p)) return p;
  }
  if (key === "borderWidth") {
    const b = (st as any).border;
    if (typeof b === "number" && Number.isFinite(b)) return b;
  }
  return 0;
}

/**
 * Vertical list whose rows can be reordered by pointer drag or Alt+Up/Down
 * while keeping selection and focus intact. Mirrors the mygoui headless
 * ReorderableList behavior: selecting a row on press, dragging the row copy
 * with a drop line, reference MoveItems insertion gaps, roving list focus and
 * glide motion for displaced rows.
 */
export function HeadlessReorderableList(props: ReorderableListProps): unknown {
  const orderCtrl = useValueControl<string[]>({
    value: props.order,
    defaultValue: props.defaultOrder ?? [],
    normalize: asStringArray,
  });
  const selectedCtrl = useStringControl({
    value: props.selected,
    defaultValue: props.defaultSelected ?? "",
    onChange: props.onSelectedChange,
  });
  const drag = signal<DragState | null>(null);
  const pointerMode = signal(false);
  const rootRef = createRef<NodeHandle>();
  const rowRefs = new Map<string, NodeHandle>();
  let pressInfo: PressInfo | null = null;

  const selectedId = (): string => selectedCtrl.read();
  const selectRow = (id: string) => {
    if (selectedId() === id) return;
    selectedCtrl.sync(id);
  };
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const items = () => asArray<ReorderableItem>(readReactive<ReorderableItem[]>(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const rowHeight = () => Math.max(1, Number(props.rowHeight ?? 56) || 56);
  const resolveRootStyle = () => resolveStyle(props.style);
  const rootHeight = (): number => {
    const st = resolveRootStyle();
    const h = typeof st.h === "number" ? st.h : typeof (st as any).height === "number" ? (st as any).height : 0;
    if (h > 0) return h;
    if (props.viewportHeight !== undefined && Number(props.viewportHeight) > 0) {
      return Math.max(1, Number(props.viewportHeight));
    }
    return 320;
  };
  const viewportHeight = (): number => rootHeight();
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
  const indexOfId = (id: string): number => ordered().findIndex((item) => item.id === id);
  const maxOffset = (): number => Math.max(0, ordered().length * rowHeight() - measuredViewport());
  const effectiveOffset = (): number => clampNumber(scroll.offset(), 0, maxOffset());
  const ensureRowVisible = (index: number) => {
    if (index < 0) return;
    const top = index * rowHeight();
    const bottom = top + rowHeight();
    const offset = effectiveOffset();
    const vh = measuredViewport();
    if (top < offset) scroll.setOffset(top);
    else if (bottom > offset + vh) scroll.setOffset(bottom - vh);
  };
  const geometry = () => {
    const st = resolveRootStyle();
    const borderW = numericInset(st, "borderWidth");
    const padTop = numericInset(st, "pt");
    const padLeft = numericInset(st, "pl");
    const padRight = numericInset(st, "pr");
    return { borderW, padTop, padLeft, padRight };
  };
  const rootBounds = (): NodeBounds | null => {
    try {
      return rootRef.current?.bounds() ?? null;
    } catch (_) {
      return null;
    }
  };
  const rowWidthNow = (fallback: number): number => {
    if (fallback > 0) return fallback;
    const rb = rootBounds();
    if (!rb) return 0;
    const g = geometry();
    return Math.max(0, rb.width - 2 * g.borderW - g.padLeft - g.padRight);
  };
  const targetAt = (d: DragState): number => {
    const list = ordered();
    const n = list.length;
    if (n === 0) return 0;
    const rb = rootBounds();
    const g = geometry();
    const rootY = rb ? rb.y : 0;
    const scrollOff = scroll.offset();
    const contentY = d.curY - (rootY + g.borderW) - g.padTop + scrollOff;
    const rh = rowHeight();
    let idx = Math.floor(contentY / rh);
    idx = clampNumber(idx, 0, n - 1);
    return contentY >= idx * rh + rh / 2 ? idx + 1 : idx;
  };
  const moveRows = (rows: number[], to: number) => {
    if (disabled()) return false;
    const list = ordered();
    const n = list.length;
    if (n === 0 || rows.length === 0) return false;
    const valid = rows.every((r) => r >= 0 && r < n);
    if (!valid) return false;
    if (rows.length === 1 && (to === rows[0] || to === rows[0] + 1)) return false;
    if (to < 0 || to > n) return false;
    const next: ReorderableItem[] = [];
    const moved: ReorderableItem[] = [];
    const taken = new Set<number>(rows);
    let at = -1;
    for (let i = 0; i < n; i++) {
      if (i === to) at = next.length;
      if (taken.has(i)) moved.push(list[i]);
      else next.push(list[i]);
    }
    if (at < 0) at = next.length;
    const result = [...next.slice(0, at), ...moved, ...next.slice(at)];
    const ids = result.map((item) => item.id);
    orderCtrl.sync(ids);
    if (props.onReorder) props.onReorder(ids, result);
    if (props.onReorderRows) props.onReorderRows(rows, to);
    return true;
  };
  const startDrag = (p: PressInfo, curX: number, curY: number): DragState => {
    const base: DragState = {
      ...p,
      curX,
      curY,
      target: p.from,
    };
    base.target = targetAt(base);
    return base;
  };
  const onRowPointer = (itemId: string, e: EventPayload) => {
    if (disabled()) return;
    const pt = eventPoint(e);
    if (pt.kind === "press") {
      if (pt.button !== 0) return;
      pointerMode.set(true);
      selectRow(itemId);
      const from = indexOfId(itemId);
      if (from < 0) return;
      let measured: NodeBounds | null = null;
      try {
        measured = rowRefs.get(itemId)?.bounds() ?? null;
      } catch (_) {
        measured = null;
      }
      pressInfo = {
        id: itemId,
        from,
        pressX: pt.x,
        pressY: pt.y,
        pressScroll: scroll.offset(),
        rowW: measured ? measured.width : 0,
        rowH: rowHeight(),
      };
      return;
    }
    if (pt.kind === "move") {
      if (!pressInfo || pressInfo.id !== itemId) return;
      const dx = pt.x - pressInfo.pressX;
      const dy = pt.y - pressInfo.pressY;
      const cur = drag.get();
      if (!cur) {
        if (Math.abs(dx) < DRAG_START && Math.abs(dy) < DRAG_START) return;
        drag.set(startDrag(pressInfo, pt.x, pt.y));
        return;
      }
      const next: DragState = { ...cur, curX: pt.x, curY: pt.y };
      next.target = targetAt(next);
      drag.set(next);
      return;
    }
    if (pt.kind === "release" || pt.kind === "cancel") {
      const cur = drag.get();
      const info = pressInfo;
      pressInfo = null;
      if (cur) {
        const finished: DragState = { ...cur, curX: pt.x, curY: pt.y };
        finished.target = targetAt(finished);
        drag.set(null);
        if (pt.kind === "release") moveRows([finished.from], finished.target);
        return;
      }
      if (pt.kind === "release" && info) {
        // Pointer moves are delivered asynchronously while release is
        // frame-synchronous; finish a fast drag from the release point when no
        // move event updated the active state yet.
        const dx = pt.x - info.pressX;
        const dy = pt.y - info.pressY;
        if (Math.abs(dx) >= DRAG_START || Math.abs(dy) >= DRAG_START) {
          const quick = startDrag(info, pt.x, pt.y);
          moveRows([info.from], quick.target);
        }
      }
      return;
    }
  };
  const onRowFocus = (_itemId: string, e: EventPayload) => {
    if (e.value) pointerMode.set(false);
  };
  const focusRow = (id: string, focusVisible = true) => {
    const handle = rowRefs.get(id);
    if (handle) handle.focus({ preventScroll: true, focusVisible });
  };
  const onRootFocus = (e: EventPayload) => {
    if (!e.value) return;
    pointerMode.set(false);
    const id = selectedId();
    if (id && indexOfId(id) >= 0) focusRow(id, true);
  };
  const onListKeyDown = (e: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(e.key || "").toLowerCase();
    if (!key) return false;
    const modsRaw = Array.isArray(e.mods) ? (e.mods as unknown[]).map((m) => String(m)) : [];
    const onlyAlt = modsRaw.length === 1 && modsRaw[0] === "alt";
    const list = ordered();
    if (list.length === 0) return false;
    const sel = selectedId();
    const curIdx = sel ? list.findIndex((item) => item.id === sel) : -1;
    if (onlyAlt) {
      if (key !== "up" && key !== "down") return false;
      if (curIdx < 0) return false;
      const target = key === "up" ? curIdx - 1 : curIdx + 1;
      const gap = key === "up" ? curIdx - 1 : curIdx + 2;
      if (target >= 0 && target < list.length) {
        const kept = sel;
        moveRows([curIdx], gap);
        ensureRowVisible(target);
        if (kept) focusRow(kept, true);
      }
      return true;
    }
    if (modsRaw.length > 0) return false;
    let next = curIdx;
    switch (key) {
      case "up":
        next = curIdx <= 0 ? 0 : curIdx - 1;
        break;
      case "down":
        next = curIdx < 0 ? 0 : Math.min(list.length - 1, curIdx + 1);
        break;
      case "home":
        next = 0;
        break;
      case "end":
        next = list.length - 1;
        break;
      default:
        return false;
    }
    ensureRowVisible(next);
    const nextId = list[next].id;
    selectRow(nextId);
    focusRow(nextId, true);
    return true;
  };

  const label = () => strOf(props.label) || "Reorderable list";
  const hasSelection = () => {
    const sel = selectedId();
    return sel !== "" && indexOfId(sel) >= 0;
  };
  // Keep the For row set stable on reorder: it reads only items and scroll, while
  // each row's position/style/text reactively reads the current ordered index.
  // That preserves the native row nodes (and focus) and lets their top glide.
  const baseItems = (): ReorderableItem[] => {
    const list = items();
    const seen = new Set<string>();
    const out: ReorderableItem[] = [];
    for (const item of list) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
    return out;
  };
  const baseWindowRows = () => {
    const list = baseItems();
    if (list.length === 0) return [];
    const rh = rowHeight();
    const vh = measuredViewport();
    const maxOff = Math.max(0, list.length * rh - vh);
    const offset = clampNumber(scroll.offset(), 0, maxOff);
    let start = Math.floor(offset / rh);
    let end = Math.floor((offset + vh - 1) / rh) + 1;
    const os = overscan();
    start = clampNumber(start - os, 0, list.length);
    end = clampNumber(end + os, start, list.length);
    const rows: { item: ReorderableItem; index: number }[] = [];
    for (let i = start; i < end; i++) rows.push({ item: list[i], index: i });
    return rows;
  };
  const baseDividerRows = () => {
    const n = baseItems().length;
    return baseWindowRows().filter((entry) => entry.index < n - 1);
  };
  const ghostInfo = () => {
    const d = drag.get();
    if (!d) return null;
    const list = ordered();
    const idx = list.findIndex((item) => item.id === d.id);
    if (idx < 0) return null;
    return { d, item: list[idx], index: idx };
  };
  // Ghost and drop indicator are siblings of the ScrollView (inside the
  // positioned wrapper), so the floating shadow is not clipped to the list.
  const wrapperOverlayInset = () => 2 + geometry().borderW;
  const ghostLeft = (d: DragState) => geometry().padLeft + wrapperOverlayInset() + (d.curX - d.pressX);
  const ghostTop = (d: DragState) =>
    geometry().padTop +
    wrapperOverlayInset() +
    d.from * rowHeight() +
    (d.curY - d.pressY) +
    (scroll.offset() - d.pressScroll);
  const lineInfo = (d: DragState) => {
    const g = geometry();
    const rhs = wrapperOverlayInset();
    const rh = rowHeight();
    const target = clampNumber(d.target, 0, Math.max(0, ordered().length));
    const top = g.padTop + rhs + target * rh - 1;
    const left = g.padLeft + rhs;
    const width = rowWidthNow(d.rowW);
    return { left, top, width, dotTop: top - 3 };
  };
  const formatPosition = (id: string, fallbackIndex: number): string => {
    const idx = indexOfId(id);
    const n = (idx >= 0 ? idx : fallbackIndex) + 1;
    return String(n).padStart(2, "0");
  };
  const liveIndex = (item: ReorderableItem, fallback: number): number => {
    const idx = indexOfId(item.id);
    return idx >= 0 ? idx : fallback;
  };
  const resolvedRowStyle = (item: ReorderableItem, index: number, state: RowState): StyleSpec => {
    const user = props.rowStyle ? resolveStyle(props.rowStyle(item, liveIndex(item, index), state)) : {};
    return {
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      h: rowHeight(),
      minH: rowHeight(),
      shrink: 0,
      focusRing: false,
      ...user,
    };
  };
  const resolvedHandleStyle = (item: ReorderableItem, state: RowState): StyleSpec => {
    const hs = props.handleStyle;
    let user: StyleSpec = {};
    if (typeof hs === "function") {
      if ((hs as any).length >= 2) user = resolveStyle((hs as any)(item, state));
      else user = resolveStyle(hs as () => StyleSpec);
    } else if (hs) {
      user = hs;
    }
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      focusRing: false,
      ...user,
    };
  };
  const labelStyle = (): StyleSpec => ({
    noWrap: true,
    ...resolveStyle(props.labelStyle),
  });
  const descriptionStyle = (): StyleSpec => ({
    noWrap: true,
    ...resolveStyle(props.descriptionStyle),
  });
  const positionStyle = (): StyleSpec => ({
    fontSize: 12,
    fontFeatures: "tnum",
    shrink: 0,
    noWrap: true,
    ...resolveStyle(props.positionStyle),
  });
  const ghostLabelStyle = (): StyleSpec => ({ ...labelStyle(), opacity: 0.75 });
  const ghostDescriptionStyle = (): StyleSpec => ({ ...descriptionStyle(), opacity: 0.75 });
  const ghostPositionStyle = (): StyleSpec => ({ ...positionStyle(), opacity: 0.75 });
  const contentText = (item: ReorderableItem) => {
    if (item.description) {
      return Column({
        style: () => ({ grow: 1, minW: 0, gap: 0 }),
        children: [
          Text({ style: labelStyle, children: item.label }),
          Text({ style: descriptionStyle, children: item.description }),
        ],
      });
    }
    return Text({ style: labelStyle, children: item.label });
  };
  const renderHandle = (item: ReorderableItem, state: { dragging: () => boolean }) => {
    if (props.renderHandle) return props.renderHandle(item, state);
    return Text({ style: { noWrap: true }, children: "⋮⋮" });
  };
  const resolvedGhostRowStyle = (item: ReorderableItem, index: number, d: DragState): StyleSpec => {
    const state: RowState = {
      dragging: () => true,
      dropTarget: () => false,
      selected: () => false,
      ghost: () => true,
    };
    const visual = resolvedRowStyle(item, index, state);
    const w = rowWidthNow(d.rowW);
    return {
      ...visual,
      position: "absolute",
      left: ghostLeft(d),
      top: ghostTop(d),
      w,
      minW: w,
      h: d.rowH,
      minH: d.rowH,
      zIndex: 1000,
    };
  };
  const wrapperStyle = (): StyleSpec => {
    const ring = props.focusRingStyle ? resolveStyle(props.focusRingStyle) : null;
    const ringColor = ring && typeof ring.borderColor === "string" ? ring.borderColor : "#00000000";
    const showFocusWithin = props.focusRingStyle !== undefined && !pointerMode.get();
    return {
      alignSelf: "stretch",
      position: "relative",
      borderWidth: 2,
      borderColor: "#00000000",
      radius: 16,
      p: 2,
      mx: -4,
      my: -4,
      ...(showFocusWithin ? { focusWithin: { borderColor: ringColor } } : {}),
    };
  };
  const scrollProps = scroll.scrollProps();
  const attachScroll = scrollProps.ref;
  const bindRootRef = (handle: NodeHandle | null) => {
    attachScroll?.(handle);
    rootRef.current = handle;
    if (handle) {
      try {
        handle.bounds();
      } catch (_) {
        // Bounds are optional in headless unit tests.
      }
    }
  };
  const bindRowRef = (id: string) => (handle: NodeHandle | null) => {
    if (handle) {
      rowRefs.set(id, handle);
      try {
        handle.bounds();
      } catch (_) {
        // Bounds are optional in headless unit tests.
      }
    } else {
      rowRefs.delete(id);
    }
  };

  return (
    <Column
      style={wrapperStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <ScrollView
        {...scrollProps}
        ref={bindRootRef}
        role="list"
        label={label}
        focusable
        tabStop={() => !hasSelection()}
        disabled={props.disabled}
        fadeEdges={props.fadeEdges}
        onKeyDown={onListKeyDown}
        onFocusChange={onRootFocus}
        keepScrollbars={false}
        style={() => ({
          w: "fill",
          minW: 0,
          h: rootHeight(),
          minH: 0,
          overflow: "scroll",
          focusRing: false,
          shrink: 0,
          ...resolveRootStyle(),
        })}
      >
        {Box({
          accessHidden: true,
          passThrough: true,
          style: () => ({
            w: "fill",
            minW: 0,
            h: baseItems().length * rowHeight(),
            minH: 0,
            shrink: 0,
          }),
        })}
        <For each={baseWindowRows} key={(entry: { item: ReorderableItem; index: number }) => entry.item.id}>
          {(entry: { item: ReorderableItem; index: number }) => {
            const item = entry.item;
            const index = entry.index;
            const state: RowState = {
              dragging: () => drag.get()?.id === item.id,
              dropTarget: () => drag.get()?.target === liveIndex(item, index),
              selected: () => selectedId() === item.id,
            };
            const inner = Row({
              ref: bindRowRef(item.id),
              role: "listitem",
              label: item.label,
              focusable: true,
              tabStop: state.selected,
              accessSelected: state.selected,
              onPointer: (e: EventPayload) => onRowPointer(item.id, e),
              onFocusChange: (e: EventPayload) => onRowFocus(item.id, e),
              style: () => resolvedRowStyle(item, index, state),
              children: [
                Box({
                  accessHidden: true,
                  style: () => resolvedHandleStyle(item, state),
                  children: renderHandle(item, { dragging: state.dragging }),
                }),
                Row({
                  style: () => ({ direction: "horizontal", align: "center", grow: 1, minW: 0 }),
                  children: contentText(item),
                }),
                Show({
                  when: props.showPosition === true,
                  children: Text({ style: positionStyle, children: () => formatPosition(item.id, index) }),
                }),
              ],
            });
            return Row({
              style: () => {
                const g = geometry();
                const idx = liveIndex(item, index);
                return {
                  position: "absolute",
                  left: g.padLeft,
                  right: g.padRight,
                  top: g.padTop + idx * rowHeight(),
                  direction: "horizontal",
                  align: "center",
                  h: rowHeight(),
                  minH: rowHeight(),
                  zIndex: idx + 1,
                  animate: props.moveAnimation,
                };
              },
              children: inner,
            });
          }}
        </For>
        {Show({
          when: props.showDividers === true,
          children: For({
            each: baseDividerRows,
            key: (entry: { item: ReorderableItem; index: number }) => "div-" + entry.item.id,
            children: (entry: { item: ReorderableItem; index: number }) =>
              Box({
                accessHidden: true,
                passThrough: true,
                style: () => ({
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: geometry().padTop + (entry.index + 1) * rowHeight(),
                  h: 1,
                  minH: 1,
                  zIndex: 500,
                  bg: props.dividerColor || "#00000000",
                }),
              }),
          }),
        })}
      </ScrollView>
      {Show({
        when: () => drag.get() !== null,
        children: Row({
          accessHidden: true,
          passThrough: true,
          style: () => {
            const g = ghostInfo();
            if (!g) return { position: "absolute", opacity: 0 };
            return resolvedGhostRowStyle(g.item, g.index, g.d);
          },
          children: [
            For({
              each: () => {
                const g = ghostInfo();
                return g ? [g] : [];
              },
              key: (g: { d: DragState; item: ReorderableItem; index: number }) => g.item.id,
              children: (g: { d: DragState; item: ReorderableItem; index: number }) =>
                Box({
                  accessHidden: true,
                  style: () =>
                    resolvedHandleStyle(g.item, {
                      dragging: () => true,
                      dropTarget: () => false,
                      selected: () => false,
                      ghost: () => true,
                    }),
                  children: renderHandle(g.item, { dragging: () => true }),
                }),
            }),
            Row({
              style: { direction: "horizontal", align: "center", grow: 1, minW: 0 },
              children: Show({
                when: () => Boolean(ghostInfo()?.item.description),
                fallback: Text({
                  style: ghostLabelStyle,
                  children: () => ghostInfo()?.item.label ?? "",
                }),
                children: Column({
                  style: () => ({ grow: 1, minW: 0, gap: 0 }),
                  children: [
                    Text({ style: ghostLabelStyle, children: () => ghostInfo()?.item.label ?? "" }),
                    Text({ style: ghostDescriptionStyle, children: () => ghostInfo()?.item.description ?? "" }),
                  ],
                }),
              }),
            }),
            Show({
              when: props.showPosition === true,
              children: Text({
                style: ghostPositionStyle,
                children: () => {
                  const g = ghostInfo();
                  return g ? formatPosition(g.item.id, g.index) : "";
                },
              }),
            }),
          ],
        }),
      })}
      {Show({
        when: () => drag.get() !== null,
        children: [
          Box({
            accessHidden: true,
            passThrough: true,
            style: () => {
              const d = drag.get();
              if (!d) return { position: "absolute", opacity: 0 };
              const l = lineInfo(d);
              return {
                position: "absolute",
                left: l.left,
                top: l.top,
                w: l.width,
                h: 2,
                minH: 2,
                radius: 1,
                zIndex: 1001,
                bg: props.dropIndicatorColor || "#2563eb",
              };
            },
          }),
          Box({
            accessHidden: true,
            passThrough: true,
            style: () => {
              const d = drag.get();
              if (!d) return { position: "absolute", opacity: 0 };
              const l = lineInfo(d);
              return {
                position: "absolute",
                left: l.left,
                top: l.dotTop,
                w: 8,
                h: 8,
                minW: 8,
                minH: 8,
                radius: 4,
                zIndex: 1002,
                bg: props.dropIndicatorColor || "#2563eb",
              };
            },
          }),
        ],
      })}
    </Column>
  );
}
