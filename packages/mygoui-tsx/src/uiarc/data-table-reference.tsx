// Reference-parity UIArc data table: native-style 32px header, sort chevrons,
// 48px virtual rows, anchor-preserving spring sort motion and empty state.
import {
  Box,
  ButtonBase,
  Column,
  Draw,
  For,
  Row,
  ScrollView,
  Show,
  Text,
  createRef,
  memo,
  onCleanup,
  signal,
} from "@mygo-tsx/core";
import type {
  DrawLayer,
  EventPayload,
  RefObject,
  StyleSpec,
} from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import {
  asArray,
  asStringArray,
  clampNumber,
  keyText,
} from "../headless/collections/utils";
import { readReactive } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { Radii, TypeScale, alpha, mixOklab, type Tokens } from "../theme";
import type { DataGridColumn, DataGridProps, DataGridSort } from "../headless/collections/index";
import { UIArcEmptyState } from "./empty-state";
import { uiarcInputMotion } from "./controls-helpers";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface ReferenceDataTableProps extends DataGridProps {
  borderless?: boolean;
}

interface RowEntry {
  row: any;
  index: number;
  key: string;
}

interface RowItem {
  key: string;
  row: any;
  index: number;
}

interface RowState {
  t: () => Tokens;
  reduce: () => boolean;
  rowHeight: () => number;
  columns: () => DataGridColumn[];
  isSelected: (key: string) => boolean;
  sortedIndexFor: (key: string) => number;
  sortAnimating: () => boolean;
  rowOffset: () => number;
  bodyCellBase: (col: DataGridColumn) => StyleSpec;
  cellValue: (col: DataGridColumn, row: any) => unknown;
  cellText: (col: DataGridColumn, row: any) => string;
  pointerFor: (key: string) => (ev: EventPayload) => void;
  clickFor: (key: string) => () => void;
  keyDownFor: (key: string) => (ev: EventPayload) => boolean | void;
  refForRow: (key: string) => RefObject;
  renderCell?: DataGridProps["renderCell"];
  dividerColor: () => string;
  showDividers: () => boolean;
}

const SORT_ARROW_POINTS: Array<[number, number]> = [
  [0.1, 0.7],
  [0.5, 0.3],
  [0.9, 0.7],
];

const SORT_ARROW_DOWN_POINTS: Array<[number, number]> = [
  [0.1, 0.3],
  [0.5, 0.7],
  [0.9, 0.3],
];

function normalizeSort(raw: unknown): DataGridSort | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const column = obj.column === undefined ? "" : String(obj.column);
  const direction = obj.direction === "desc" ? "desc" : obj.direction === "asc" ? "asc" : "";
  if (!column || !direction) return null;
  return { column, direction };
}

function cellValueOf(col: DataGridColumn, row: any): unknown {
  if (col.accessor) return col.accessor(row);
  const key = col.key ?? col.id;
  if (row && typeof row === "object") return (row as Record<string, unknown>)[key];
  return undefined;
}

function cellTextOf(col: DataGridColumn, row: any): string {
  const value = cellValueOf(col, row);
  if (value === undefined || value === null) return "";
  return String(value);
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

function nextSort(cur: DataGridSort | null, colId: string): DataGridSort | null {
  if (!cur || cur.column !== colId) return { column: colId, direction: "asc" };
  if (cur.direction === "asc") return { column: colId, direction: "desc" };
  return null;
}

function columnMetrics(col: DataGridColumn): StyleSpec {
  if (col.width !== undefined && col.width > 0) {
    return {
      w: col.width,
      minW: col.width,
      grow: 0,
      shrink: 0,
      basis: col.width,
    };
  }
  return {
    grow: 1,
    shrink: 1,
    basis: { percent: 0 },
    minW: col.minWidth && col.minWidth > 0 ? col.minWidth : 60,
  };
}

function alignOf(col: DataGridColumn): "start" | "center" | "end" {
  return col.align === "end" ? "end" : col.align === "center" ? "center" : "start";
}

function DataTableRow(props: { item: RowItem; state: RowState }) {
  const item = props.item;
  const st = props.state;
  const key = item.key;
  const row = item.row;
  const index = item.index;

  const rowStyle = (): StyleSpec => {
    const tk = st.t();
    const selected = st.isSelected(key);
    const sortedIndex = st.sortedIndexFor(key);
    return {
      position: "absolute",
      left: 0,
      right: 0,
      top: sortedIndex * st.rowHeight() + st.rowOffset(),
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      h: st.rowHeight(),
      minH: st.rowHeight(),
      shrink: 0,
      gap: 0,
      pr: 12,
      borderWidth: 0,
      bg: selected ? alpha(tk.accent, 0.08) : "#00000000",
      fg: tk.foreground,
      hover: { bg: mixOklab(tk.surface, tk.foreground, 0.03) },
      animate: st.reduce()
        ? { duration: -1, position: true, colors: true }
        : st.sortAnimating()
        ? { spring: uiarcSpring("smooth"), position: true, colors: true }
        : uiarcInputMotion(st.reduce()),
    };
  };
  const columns = st.columns();
  return (
    <Row
      role="row"
      label={key}
      ref={st.refForRow(key)}
      focusable
      tabStop={false}
      accessSelected={() => st.isSelected(key)}
      onPointer={(ev: EventPayload) => st.pointerFor(key)(ev)}
      onClick={() => st.clickFor(key)()}
      onKeyDown={(ev: EventPayload) => st.keyDownFor(key)(ev)}
      style={rowStyle}
    >
      <Box
        passThrough
        accessHidden
        style={(): StyleSpec => ({
          position: "absolute",
          left: 0,
          top: 0,
          w: "fill",
          h: "fill",
          bg: alpha(st.t().foreground, 0.01),
          opacity: st.isSelected(key) ? 1 : 0,
          animate: st.reduce()
            ? { duration: -1, opacity: true }
            : { spring: uiarcSpring("smooth"), opacity: true },
        })}
      />
      {columns.map((col) => {
        const cellKey = key + "|" + col.id;
        const value = st.cellValue(col, row);
        const text = st.cellText(col, row);
        return (
          <Box
            role="cell"
            key={cellKey}
            onPointer={(ev: EventPayload) => st.pointerFor(key)(ev)}
            onClick={() => st.clickFor(key)()}
            style={(): StyleSpec => ({
              ...st.bodyCellBase(col),
              bg: "#00000000",
              fg: st.t().foreground,
            })}
          >
            {st.renderCell ? (
              st.renderCell(col, row, index)
            ) : col.render ? (
              col.render(value, row, index)
            ) : (
              <Text
                style={(): StyleSpec => ({
                  fg: st.t().foreground,
                  fontSize: TypeScale.sm,
                  noWrap: true,
                })}
              >
                {text}
              </Text>
            )}
          </Box>
        );
      })}
    </Row>
  );
}

function DataTableDivider(props: { item: RowItem; state: RowState }) {
  const key = props.item.key;
  const st = props.state;
  return (
    <Show when={() => st.sortedIndexFor(key) > 0}>
      <Box
        passThrough
        accessHidden
        style={(): StyleSpec => {
          const sortedIndex = st.sortedIndexFor(key);
          return {
            position: "absolute",
            left: 0,
            right: 0,
            top: sortedIndex * st.rowHeight() + st.rowOffset(),
            w: "fill",
            minW: 0,
            h: 1,
            minH: 1,
            shrink: 0,
            bg: st.dividerColor(),
          };
        }}
      />
    </Show>
  );
}

export function ReferenceDataTable(props: ReferenceDataTableProps): unknown {
  const { t, reduce } = uiarcTheme();
  const columns = () => asArray<DataGridColumn>(readReactive<DataGridColumn[]>(props.columns, []));
  const rows = () => asArray<any>(readReactive<any[]>(props.rows, []));
  const loading = () => Boolean(readReactive(props.loading, false));
  const loadingLabel = () =>
    props.loadingLabel !== undefined ? readReactive<string>(props.loadingLabel, "") : "Loading...";
  const emptyLabel = () =>
    props.emptyLabel !== undefined ? readReactive<string>(props.emptyLabel, "") : "No rows";
  const rowHeight = () => Math.max(24, Number(props.rowHeight ?? 48) || 48);
  const headerHeight = () => Math.max(24, Number(props.headerHeight ?? 32) || 32);

  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      alignSelf: "start",
      gap: 0,
      radius: Radii.control,
      borderWidth: props.borderless ? 0 : 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      overflow: "clip",
      position: "relative",
    }),
    props.style
  );
  const panelSpec = (): StyleSpec => panelStyle();
  const styleHeight = (): number => {
    const st = panelSpec();
    const h = (st as any).h !== undefined ? (st as any).h : (st as any).height;
    return typeof h === "number" && Number.isFinite(h) && h > 0 ? h : 0;
  };
  const borderWidth = (): number => {
    const bw = panelSpec().borderWidth;
    if (typeof bw === "number" && Number.isFinite(bw) && bw >= 0) return bw;
    return props.borderless ? 0 : 1;
  };
  const explicitViewport = () =>
    props.viewportHeight !== undefined && Number(props.viewportHeight) > 0
      ? Math.max(1, Number(props.viewportHeight))
      : 0;
  const viewportHeight = (): number => {
    const explicit = explicitViewport();
    if (explicit > 0) return explicit;
    const h = styleHeight();
    if (h > 0) return Math.max(1, h - 2 * borderWidth() - headerHeight() - 1);
    return 240;
  };

  // Sort anchor motion keeps the ScrollView at its native offset and applies the
  // logical scroll shift to the content coordinates instead (rows sit below a
  // -maxOffset margin so their final layout slots stay integral). Native
  // position glides then match the reference move animation and settle cleanly;
  // the timer rebases the shift into the native ScrollView after the spring.
  const sortAnimating = signal(false);
  const sortAppliedOffset = signal(0);
  const sortTargetOffset = signal(0);
  let sortTimer: TimerHandle = null;
  onCleanup(() => cancelTimer(sortTimer));

  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });

  const sortCtrl = useValueControl<DataGridSort | null>({
    value: props.sort,
    defaultValue: props.defaultSort ?? null,
    onChange: props.onSortChange,
    normalize: normalizeSort,
  });
  const selectedCtrl = useValueControl<string[]>({
    value: props.selected,
    defaultValue: props.defaultSelected ?? [],
    onChange: props.onSelectionChange,
    normalize: asStringArray,
  });
  const selectionMode = () => props.selectionMode ?? "none";
  const sortState = () => normalizeSort(sortCtrl.read());
  const selectedKeys = () => asStringArray(selectedCtrl.read());
  const selectedKeySet = memo(() => {
    const set = new Set<string>();
    for (const key of selectedKeys()) set.add(key);
    return set;
  });
  const isSelected = (key: string) => selectedKeySet().has(key);
  const keyOf = (row: any, index: number) => keyText(row, index, props.rowKey);

  const rowCache = new Map<string, RowEntry>();
  const rowEntries = (): RowEntry[] => {
    const list = rows();
    const out: RowEntry[] = [];
    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      const key = keyOf(row, i);
      const cached = rowCache.get(key);
      if (cached && cached.row === row && cached.index === i && cached.key === key) {
        out.push(cached);
      } else {
        const entry = { row, index: i, key };
        rowCache.set(key, entry);
        out.push(entry);
      }
    }
    return out;
  };
  const sortEntries = (base: RowEntry[], s: DataGridSort | null): RowEntry[] => {
    if (!s) return base;
    const col = columns().find((c) => c.id === s.column);
    if (!col) return base;
    const dir = s.direction === "desc" ? -1 : 1;
    const copy = base.slice();
    copy.sort((a, b) => {
      const cmp = compareValues(cellValueOf(col, a.row), cellValueOf(col, b.row));
      if (cmp !== 0) return cmp * dir;
      return a.index - b.index;
    });
    return copy;
  };
  const unsortedEntries = memo(rowEntries);
  const sortedEntries = memo(() => sortEntries(unsortedEntries(), sortState()));
  const sortedIndexMap = memo(() => {
    const map = new Map<string, number>();
    const entries = sortedEntries();
    for (let i = 0; i < entries.length; i++) map.set(entries[i].key, i);
    return map;
  });
  const sortedIndexFor = (key: string): number => {
    const index = sortedIndexMap().get(key);
    return index === undefined ? -1 : index;
  };

  const totalHeight = memo((): number => sortedEntries().length * rowHeight());
  const measuredViewport = (): number => Math.max(1, scroll.viewportHeight(viewportHeight()));
  const maxOffset = memo((): number => Math.max(0, totalHeight() - measuredViewport()));
  const visualOffset = (): number => clampNumber(sortAppliedOffset.get() + scroll.offset(), 0, maxOffset());
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));

  interface WindowItem {
    entry: RowEntry;
    sortedIndex: number;
  }
  const windowEntries = (): WindowItem[] => {
    const entries = sortedEntries();
    if (entries.length === 0) return [];
    const off = visualOffset();
    const vh = measuredViewport();
    const rh = rowHeight();
    let start = Math.floor(off / rh);
    let end = Math.floor((off + vh - 1) / rh) + 1;
    const os = overscan();
    start = clampNumber(start - os, 0, entries.length);
    end = clampNumber(end + os, start, entries.length);
    const out: WindowItem[] = [];
    for (let i = start; i < end; i++) out.push({ entry: entries[i], sortedIndex: i });
    return out;
  };
  const rowItemPool = new Map<string, RowItem>();
  const windowItems = (): RowItem[] => {
    const entries = windowEntries();
    const next = new Map<string, RowItem>();
    const out: RowItem[] = [];
    for (const w of entries) {
      const e = w.entry;
      let item = rowItemPool.get(e.key);
      if (!item || item.row !== e.row || item.index !== e.index) {
        item = { key: e.key, row: e.row, index: e.index };
      }
      next.set(e.key, item);
      out.push(item);
    }
    rowItemPool.clear();
    for (const [k, v] of next) rowItemPool.set(k, v);
    return out;
  };

  const panelRef = createRef();
  const rowRefs = new Map<string, RefObject>();
  const refForRow = (key: string): RefObject => {
    let r = rowRefs.get(key);
    if (!r) {
      r = createRef();
      rowRefs.set(key, r);
    }
    return r;
  };
  const focusRow = (key: string) => {
    const handle = rowRefs.get(key)?.current;
    if (handle && typeof handle.focus === "function") {
      handle.focus({ preventScroll: true, focusVisible: false, noRing: true });
    }
  };
  const focusRoot = () => {
    const handle = panelRef.current;
    if (handle && typeof handle.focus === "function") {
      handle.focus({ preventScroll: true, focusVisible: false, noRing: true });
    }
  };

  const ensureRowVisible = (sortedIndex: number) => {
    const rh = rowHeight();
    const top = sortedIndex * rh;
    const bottom = top + rh;
    const offset = visualOffset();
    const vh = measuredViewport();
    if (top < offset) {
      scroll.setOffset(Math.max(0, top - sortAppliedOffset.get()));
    } else if (bottom > offset + vh) {
      scroll.setOffset(Math.max(0, bottom - vh - sortAppliedOffset.get()));
    }
  };

  const selectRow = (key: string, focus = true) => {
    if (selectionMode() !== "none") selectedCtrl.sync([key]);
    if (focus) focusRow(key);
  };

  const moveRow = (fromKey: string, delta: number, absolute?: number): boolean => {
    const entries = sortedEntries();
    if (entries.length === 0) return false;
    let pos = entries.findIndex((e) => e.key === fromKey);
    if (pos < 0) {
      const selected = selectedKeys()[0];
      pos = selected !== undefined ? entries.findIndex((e) => e.key === selected) : 0;
      if (pos < 0) pos = 0;
    }
    const target =
      absolute !== undefined
        ? clampNumber(absolute, 0, entries.length - 1)
        : clampNumber(pos + delta, 0, entries.length - 1);
    const key = entries[target].key;
    ensureRowVisible(target);
    if (selectionMode() !== "none") selectedCtrl.sync([key]);
    focusRow(key);
    return true;
  };

  const toggleSort = (colId: string) => {
    if (loading()) return;
    const col = columns().find((c) => c.id === colId);
    if (!col || col.sortable === false) return;
    const current = sortState();
    const next = nextSort(current, colId);
    const prevEntries = sortedEntries();
    const currentOffset = clampNumber(sortAppliedOffset.get() + scroll.offset(), 0, maxOffset());
    const anchorIndex = clampNumber(
      Math.floor(currentOffset / rowHeight()),
      0,
      Math.max(0, prevEntries.length - 1)
    );
    const anchorKey = prevEntries[anchorIndex]?.key;
    const anchorOff = currentOffset - anchorIndex * rowHeight();
    const nextEntries = sortEntries(unsortedEntries(), next);
    let targetOffset = currentOffset;
    if (anchorKey !== undefined && nextEntries.length > 0) {
      const nextIndex = nextEntries.findIndex((e) => e.key === anchorKey);
      if (nextIndex >= 0 && Math.abs(nextIndex - anchorIndex) <= 1000) {
        targetOffset = clampNumber(nextIndex * rowHeight() + anchorOff, 0, maxOffset());
      }
    }
    sortTargetOffset.set(targetOffset);
    const nativeOffset = scroll.offset();
    if (reduce()) {
      sortAppliedOffset.set(0);
      sortAnimating.set(false);
      cancelTimer(sortTimer);
      sortTimer = null;
      sortCtrl.sync(next);
      const handle = scroll.scrollRef.current;
      if (handle && typeof handle.scrollTo === "function") {
        handle.scrollTo({ y: targetOffset });
      }
      focusRoot();
      return;
    }
    sortAppliedOffset.set(targetOffset - nativeOffset);
    sortAnimating.set(true);
    cancelTimer(sortTimer);
    sortTimer = scheduleTimer(() => {
      sortTimer = null;
      const logical = clampNumber(sortAppliedOffset.get() + scroll.offset(), 0, maxOffset());
      if (Math.abs(logical - scroll.offset()) > 0.25) {
        scroll.setOffset(logical);
      }
      sortAppliedOffset.set(0);
      sortAnimating.set(false);
    }, 800);
    sortCtrl.sync(next);
    focusRoot();
  };

  const headerCellBase = (col: DataGridColumn): StyleSpec => ({
    ...columnMetrics(col),
    direction: "horizontal",
    align: "center",
    justify: alignOf(col),
    h: headerHeight(),
    minH: headerHeight(),
    px: 10,
    py: 0,
    gap: 4,
    borderWidth: 0,
    overflow: "clip",
  });
  const bodyCellBase = (col: DataGridColumn): StyleSpec => ({
    ...columnMetrics(col),
    direction: "horizontal",
    align: "center",
    justify: alignOf(col),
    h: rowHeight(),
    minH: rowHeight(),
    px: 10,
    py: 0,
    gap: 4,
    borderWidth: 0,
    overflow: "clip",
  });
  const dividerColor = () => props.dividerColor || t().borderSubtle;
  const showDividers = () => props.showDividers !== false;
  const sortDividerSlots = (): number[] => {
    const rh = rowHeight();
    const total = sortedEntries().length;
    if (total <= 1) return [];
    const off = sortTargetOffset.get();
    const vh = measuredViewport();
    const first = Math.max(1, Math.ceil(off / rh));
    const last = Math.min(total - 1, Math.floor((off + vh) / rh));
    const out: number[] = [];
    for (let slot = first; slot <= last; slot++) out.push(slot);
    return out;
  };

  const arrowLayers = (desc: boolean): DrawLayer[] => [
    {
      shape: "polyline",
      points: desc ? SORT_ARROW_DOWN_POINTS : SORT_ARROW_POINTS,
      fill: null,
      stroke: t().textMuted,
      strokeWidth: 1.5,
    },
  ];

  const rowPointer = (key: string) => (ev: EventPayload) => {
    if (loading()) return;
    if (String(ev.kind || "") === "press") selectRow(key);
  };
  const rowClick = (key: string) => () => {
    if (loading()) return;
    selectRow(key);
  };
  const rowKeyDown = (key: string) => (ev: EventPayload): boolean | void => {
    if (loading()) return false;
    const k = String(ev.key || "");
    if (!k) return false;
    const mods = Array.isArray(ev.mods) ? (ev.mods as unknown[]).map(String) : [];
    if (mods.length > 0) return false;
    switch (k) {
      case "down":
        return moveRow(key, 1);
      case "up":
        return moveRow(key, -1);
      case "home":
        return moveRow(key, 0, 0);
      case "end":
        return moveRow(key, 0, sortedEntries().length - 1);
      case "pagedown":
        return moveRow(key, Math.max(1, Math.floor(measuredViewport() / rowHeight())));
      case "pageup":
        return moveRow(key, -Math.max(1, Math.floor(measuredViewport() / rowHeight())));
      case "enter":
      case "space":
        selectRow(key);
        return true;
      default:
        return false;
    }
  };

  const rootKeyDown = (ev: EventPayload): boolean | void => {
    if (loading()) return false;
    const k = String(ev.key || "");
    if (!k) return false;
    const entries = sortedEntries();
    if (entries.length === 0) return false;
    const current = selectedKeys()[0] ?? "";
    const mods = Array.isArray(ev.mods) ? (ev.mods as unknown[]).map(String) : [];
    if (mods.length > 0) return false;
    switch (k) {
      case "down":
        return moveRow(current, current === "" ? 0 : 1);
      case "up":
        return moveRow(current, current === "" ? 0 : -1);
      case "home":
        return moveRow(current, 0, 0);
      case "end":
        return moveRow(current, 0, entries.length - 1);
      case "pagedown":
        return moveRow(current, Math.max(1, Math.floor(measuredViewport() / rowHeight())));
      case "pageup":
        return moveRow(current, -Math.max(1, Math.floor(measuredViewport() / rowHeight())));
      default:
        return false;
    }
  };

  const pointerCache = new Map<string, (ev: EventPayload) => void>();
  const clickCache = new Map<string, () => void>();
  const keyDownCache = new Map<string, (ev: EventPayload) => boolean | void>();
  const state: RowState = {
    t,
    reduce,
    rowHeight,
    columns,
    isSelected,
    sortedIndexFor,
    sortAnimating: () => sortAnimating.get(),
    rowOffset: () => Math.max(0, maxOffset()) - sortAppliedOffset.get(),
    bodyCellBase,
    cellValue: cellValueOf,
    cellText: cellTextOf,
    pointerFor: (key) => {
      let fn = pointerCache.get(key);
      if (!fn) {
        fn = rowPointer(key);
        pointerCache.set(key, fn);
      }
      return fn;
    },
    clickFor: (key) => {
      let fn = clickCache.get(key);
      if (!fn) {
        fn = rowClick(key);
        clickCache.set(key, fn);
      }
      return fn;
    },
    keyDownFor: (key) => {
      let fn = keyDownCache.get(key);
      if (!fn) {
        fn = rowKeyDown(key);
        keyDownCache.set(key, fn);
      }
      return fn;
    },
    refForRow,
    renderCell: props.renderCell,
    dividerColor,
    showDividers,
  };

  const hasRows = () => sortedEntries().length > 0;
  const explicit = explicitViewport() > 0;

  return (
    <Column
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={(): StyleSpec => ({ w: "fill", minW: 0, gap: 0, alignSelf: "start" })}
    >
      <Column
        role="table"
        label={props.label ?? "Data grid"}
        ref={panelRef}
        {...(hasRows() ? { focusable: true, tabStop: false } : {})}
        onKeyDown={rootKeyDown}
        style={panelStyle}
      >
        <Row
          role="row"
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            w: "fill",
            minW: 0,
            h: headerHeight(),
            minH: headerHeight(),
            shrink: 0,
            gap: 0,
            pr: 12,
            bg: t().surface,
            borderWidth: 0,
          })}
        >
          <For each={columns} key={(col: DataGridColumn) => col.id}>
            {(col: DataGridColumn) => {
              const sortable = col.sortable !== false;
              const sorted = () => {
                const s = sortState();
                return s !== null && s.column === col.id;
              };
              const descending = () => {
                const s = sortState();
                return s !== null && s.column === col.id && s.direction === "desc";
              };
              const cellStyle = (): StyleSpec => {
                const tk = t();
                const base: StyleSpec = {
                  ...headerCellBase(col),
                  bg: tk.surface,
                  fg: tk.textMuted,
                  cursor: sortable ? "pointer" : "default",
                  focusRing: false,
                  animate: { duration: MotionFast, easing: MotionStandard, colors: true },
                };
                if (sortable) {
                  base.hover = { bg: tk.surfaceHover, fg: tk.foreground };
                  base.focusVisible = { bg: mixOklab(tk.surface, tk.foreground, 0.02) };
                }
                return base;
              };
              const title = (
                <Text
                  accessHidden
                  style={(): StyleSpec => ({
                    fg: t().textMuted,
                    fontSize: TypeScale.sm,
                    fontWeight: 600,
                    singleLine: true,
                    noWrap: true,
                    shrink: 0,
                  })}
                >
                  {col.header}
                </Text>
              );
              const arrow = (
                <Show when={sorted}>
                  <Text
                    style={(): StyleSpec => ({
                      fontSize: TypeScale.sm * 0.75,
                      fg: t().textMuted,
                      shrink: 0,
                    })}
                  >
                    {""}
                  </Text>
                  <Box
                    style={(): StyleSpec => ({
                      w: 10,
                      h: 10,
                      minW: 10,
                      minH: 10,
                      shrink: 0,
                    })}
                  >
                    <Draw style={{ w: 10, h: 10 }} layers={() => arrowLayers(descending())} />
                  </Box>
                </Show>
              );
              if (!sortable) {
                return (
                  <Box role="columnheader" label={col.header} style={cellStyle}>
                    {title}
                  </Box>
                );
              }
              return (
                <ButtonBase
                  role="columnheader"
                  label={col.header}
                  style={cellStyle}
                  onClick={() => toggleSort(col.id)}
                  onKeyDown={(ev: EventPayload): boolean | void => {
                    const k = String(ev.key || "");
                    if (k === "enter" || k === "space") {
                      toggleSort(col.id);
                      return true;
                    }
                    return false;
                  }}
                >
                  {title}
                  {arrow}
                </ButtonBase>
              );
            }}
          </For>
        </Row>
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            h: 1,
            minH: 1,
            shrink: 0,
            bg: t().border,
          })}
        />

        <Show when={loading}>
          <Box
            role="status"
            label={loadingLabel}
            style={(): StyleSpec => ({
              w: "fill",
              px: 12,
              py: 14,
              fg: t().textMuted,
              fontSize: TypeScale.sm,
              noWrap: true,
            })}
          >
            <Text style={{ noWrap: true }}>{loadingLabel}</Text>
          </Box>
        </Show>
        <Show when={() => !loading() && !hasRows()}>
          <UIArcEmptyState title={emptyLabel} />
        </Show>
        <Show when={() => !loading() && hasRows()}>
          <ScrollView
            {...scroll.scrollProps()}
            role="none"
            keepScrollbars={false}
            fadeEdges={props.fadeEdges}
            scrollbar={() => ({ thumb: alpha(t().foreground, t().dark ? 0.35 : 0.32) })}
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              minH: 0,
              shrink: explicit ? 0 : 1,
              ...(explicit ? { h: viewportHeight(), minH: viewportHeight() } : { grow: 1 }),
              overflow: "scroll",
            })}
          >
            <Box
              style={(): StyleSpec => ({
                position: "relative",
                w: "fill",
                minW: 0,
                h: totalHeight(),
                shrink: 0,
              })}
            >
              {/* Negative margin shifts the logical content frame while the
                  outer box keeps the native scroll extent (scrollbar/range). */}
              <Box
                style={(): StyleSpec => ({
                  position: "relative",
                  mt: -Math.max(0, maxOffset()),
                  w: "fill",
                  minW: 0,
                  h: totalHeight(),
                  shrink: 0,
                })}
              >
                <For each={windowItems} key={(item: RowItem) => item.key}>
                  {(item: RowItem) => <DataTableRow item={item} state={state} />}
                </For>
                <Show when={() => showDividers() && !sortAnimating.get()}>
                  <For each={windowItems} key={(item: RowItem) => "divider:" + item.key}>
                    {(item: RowItem) => <DataTableDivider item={item} state={state} />}
                  </For>
                </Show>
              </Box>
            </Box>
          </ScrollView>
        </Show>
        {/* Reference sort moves rows over fixed dividers and keeps the
            scrollbar asleep while the pointer is on the header. */}
        <Show when={() => sortAnimating.get() && hasRows()}>
          <Box
            passThrough
            accessHidden
            style={(): StyleSpec => ({
              position: "absolute",
              left: 0,
              top: headerHeight() + 1,
              w: "fill",
              h: measuredViewport(),
              minH: 0,
              direction: "horizontal",
              justify: "end",
              align: "stretch",
            })}
          >
            <Box
              passThrough
              accessHidden
              style={(): StyleSpec => ({
                w: 10,
                h: "fill",
                minH: 0,
                shrink: 0,
                bg: t().surface,
              })}
            />
          </Box>
        </Show>
        <Show when={() => sortAnimating.get() && showDividers()}>
          <For each={sortDividerSlots} key={(slot: number) => "sort-divider:" + slot}>
            {(slot: number) => (
              <Box
                passThrough
                accessHidden
                style={(): StyleSpec => ({
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: headerHeight() + 1 + slot * rowHeight() - sortTargetOffset.get(),
                  w: "fill",
                  minW: 0,
                  h: 1,
                  minH: 1,
                  shrink: 0,
                  bg: dividerColor(),
                })}
              />
            )}
          </For>
        </Show>
      </Column>
    </Column>
  );
}

const MotionFast = 160;
const MotionStandard: [number, number, number, number] = [0.22, 1, 0.36, 1];
