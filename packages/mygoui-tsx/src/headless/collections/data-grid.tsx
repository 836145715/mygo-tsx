import { Box, ButtonBase, CheckboxBase, Column, For, Row, ScrollView, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, RefObject, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { createVirtualScroll } from "../../shared/scroll-window";
import { asArray, asStringArray, clampNumber, keyText, resolveStyle } from "./utils";

export interface DataGridSort {
  column: string;
  direction: "asc" | "desc";
}

export interface DataGridColumn {
  id: string;
  header: string;
  key?: string;
  accessor?: (row: any) => unknown;
  render?: (value: unknown, row: any, rowIndex: number) => unknown;
  width?: number;
  minWidth?: number;
  align?: "start" | "center" | "end";
  sortable?: boolean;
}

export interface DataGridProps {
  columns: Reactive<DataGridColumn[]>;
  rows: Reactive<any[]>;
  rowKey?: (row: any, index: number) => string | number;
  label?: Reactive<string>;
  selectionMode?: "none" | "single" | "multi" | "checkbox";
  /** Row height in DIPs (default 34). */
  rowHeight?: number;
  /** Header row height in DIPs (default 34). */
  headerHeight?: number;
  /** Visible body viewport height in DIPs; defaults to the styled panel height minus the header. */
  viewportHeight?: number;
  /** Extra rows rendered above and below the viewport (default 2). */
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  /** Keep the content end in view as rows grow (native ScrollView FollowEnd). */
  followEnd?: Reactive<boolean>;
  /** Native ScrollView edge fades. */
  fadeEdges?: Reactive<ScrollFadeSpec>;
  /** Draw subtle 1px row dividers (default false). */
  showDividers?: boolean;
  /** Divider color token/hex used when showDividers is true. */
  dividerColor?: string;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  onSelectionChange?: (keys: string[]) => void;
  sort?: Reactive<DataGridSort | null>;
  defaultSort?: DataGridSort | null;
  onSortChange?: (sort: DataGridSort | null) => void;
  loading?: Reactive<boolean>;
  loadingLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  renderCell?: (column: DataGridColumn, row: any, rowIndex: number) => unknown;
  renderCheckbox?: (state: {
    checked: () => boolean;
    mixed: () => boolean;
    label: string;
  }) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  headerCellStyle?: (column: DataGridColumn) => StyleSpec | (() => StyleSpec);
  rowStyle?: (
    row: any,
    index: number,
    state: { selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  cellStyle?: (
    column: DataGridColumn,
    row: any,
    index: number,
    state: { selected: () => boolean; active: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  checkboxStyle?: StyleSpec | (() => StyleSpec);
  stateStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface RowEntry {
  row: any;
  index: number;
  key: string;
}

function normalizeSort(raw: unknown): DataGridSort | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const column = obj.column === undefined ? "" : String(obj.column);
  const direction = obj.direction === "desc" ? "desc" : obj.direction === "asc" ? "asc" : "";
  if (!column || !direction) return null;
  return { column, direction };
}

function cellValue(col: DataGridColumn, row: any): unknown {
  if (col.accessor) return col.accessor(row);
  const key = col.key ?? col.id;
  if (row && typeof row === "object") return (row as Record<string, unknown>)[key];
  return undefined;
}

function cellText(col: DataGridColumn, row: any): string {
  const value = cellValue(col, row);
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

/**
 * Config-driven sortable grid with single/multi/checkbox row selection,
 * loading/empty states and keyboard cell navigation (G25 focus/consume).
 * Header cells are columnheaders inside role=row, body cells are focusable
 * role=cell boxes; Arrow keys move the active cell, Home/End move within a
 * row, PageUp/PageDown jump rows, Enter/Space toggles row selection and
 * Ctrl/Cmd+A toggles select-all in multi modes.
 */
export function HeadlessDataGrid(props: DataGridProps): unknown {
  const columns = () => asArray<DataGridColumn>(readReactive<DataGridColumn[]>(props.columns, []));
  const rows = () => asArray<any>(readReactive<any[]>(props.rows, []));
  const loading = () => Boolean(readReactive(props.loading, false));
  const loadingLabel = () => (props.loadingLabel !== undefined ? strOf(props.loadingLabel) : "Loading...");
  const emptyLabel = () => (props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No rows");
  const rowHeight = () => Math.max(24, Number(props.rowHeight ?? 34) || 34);
  const headerHeight = () => Math.max(24, Number(props.headerHeight ?? 34) || 34);
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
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
    if (h > headerHeight()) return Math.max(1, h - headerHeight());
    return 320;
  };
  const measuredViewport = () => Math.max(1, viewportHeight());
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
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
  const active = signal<{ key: string; col: string }>({ key: "", col: "" });
  const selectionMode = () => props.selectionMode ?? "none";
  const hasCheckboxes = () => selectionMode() === "multi" || selectionMode() === "checkbox";
  const sortState = () => normalizeSort(sortCtrl.read());
  const selectedKeys = () => asStringArray(selectedCtrl.read());
  const isSelected = (key: string) => selectedKeys().includes(key);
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
  const sortedEntries = (): RowEntry[] => {
    const base = rowEntries();
    const s = sortState();
    if (!s) return base;
    const col = columns().find((c) => c.id === s.column);
    if (!col) return base;
    const dir = s.direction === "desc" ? -1 : 1;
    const copy = base.slice();
    copy.sort((a, b) => {
      const cmp = compareValues(cellValue(col, a.row), cellValue(col, b.row));
      if (cmp !== 0) return cmp * dir;
      return a.index - b.index;
    });
    return copy;
  };
  const totalHeight = (): number => sortedEntries().length * rowHeight();
  const maxOffset = (): number => Math.max(0, totalHeight() - measuredViewport());
  const effectiveOffset = (): number => clampNumber(scroll.offset(), 0, maxOffset());
  const visibleWindow = (): { entries: RowEntry[]; start: number; end: number } => {
    const entries = sortedEntries();
    if (entries.length === 0) return { entries: [], start: 0, end: 0 };
    const offset = effectiveOffset();
    const vh = measuredViewport();
    const rh = rowHeight();
    let start = Math.floor(offset / rh);
    let end = Math.floor((offset + vh - 1) / rh) + 1;
    const os = overscan();
    start = clampNumber(start - os, 0, entries.length);
    end = clampNumber(end + os, start, entries.length);
    return { entries: entries.slice(start, end), start, end };
  };
  const topHeight = (): number => {
    const w = visibleWindow();
    return w.entries.length === 0 ? 0 : w.start * rowHeight();
  };
  const bottomHeight = (): number => {
    const w = visibleWindow();
    if (w.entries.length === 0) return 0;
    return Math.max(0, totalHeight() - w.end * rowHeight());
  };
  const ensureRowVisible = (rowIndex: number) => {
    if (rowIndex < 0) return;
    const top = rowIndex * rowHeight();
    const bottom = top + rowHeight();
    const offset = effectiveOffset();
    const vh = measuredViewport();
    if (top < offset) {
      scroll.setOffset(top);
    } else if (bottom > offset + vh) {
      scroll.setOffset(bottom - vh);
    }
  };
  const toggleSort = (colId: string) => {
    const col = columns().find((c) => c.id === colId);
    if (!col || col.sortable === false) return;
    const cur = sortState();
    if (!cur || cur.column !== colId) {
      sortCtrl.sync({ column: colId, direction: "asc" });
    } else if (cur.direction === "asc") {
      sortCtrl.sync({ column: colId, direction: "desc" });
    } else {
      sortCtrl.sync(null);
    }
  };
  const sortIndicator = (colId: string): string => {
    const s = sortState();
    if (!s || s.column !== colId) return "";
    return s.direction === "asc" ? "▲" : "▼";
  };
  const toggleSelect = (key: string, checked?: boolean) => {
    const mode = selectionMode();
    if (mode === "none") return;
    if (mode === "single") {
      selectedCtrl.sync([key]);
      return;
    }
    const cur = selectedKeys();
    const has = cur.includes(key);
    const on = checked === undefined ? !has : checked;
    if (on) {
      if (!has) selectedCtrl.sync([...cur, key]);
    } else if (has) {
      selectedCtrl.sync(cur.filter((k) => k !== key));
    }
  };
  const allSelected = () => {
    const entries = sortedEntries();
    return entries.length > 0 && entries.every((e) => isSelected(e.key));
  };
  const someSelected = () => sortedEntries().some((e) => isSelected(e.key));
  const toggleAll = (checked: boolean) => {
    const keys = sortedEntries().map((e) => e.key);
    if (checked) {
      const next = selectedKeys().slice();
      for (const key of keys) if (!next.includes(key)) next.push(key);
      selectedCtrl.sync(next);
    } else {
      const remove = new Set(keys);
      selectedCtrl.sync(selectedKeys().filter((key) => !remove.has(key)));
    }
  };
  const cellRefs = new Map<string, RefObject>();
  const refForCell = (cellKey: string): RefObject => {
    let r = cellRefs.get(cellKey);
    if (!r) {
      r = createRef();
      cellRefs.set(cellKey, r);
    }
    return r;
  };
  const focusCell = (entryKey: string, colId: string) => {
    active.set({ key: entryKey, col: colId });
    const handle = refForCell(entryKey + "|" + colId).current;
    if (handle) handle.focus({ preventScroll: true });
  };
  const moveCell = (entryKey: string, colId: string, dRow: number, dCol: number) => {
    const entries = sortedEntries();
    const cols = columns();
    if (entries.length === 0 || cols.length === 0) return;
    let ri = entries.findIndex((e) => e.key === entryKey);
    if (ri < 0) ri = 0;
    let ci = cols.findIndex((c) => c.id === colId);
    if (ci < 0) ci = 0;
    const nri = clampNumber(ri + dRow, 0, entries.length - 1);
    const nci = clampNumber(ci + dCol, 0, cols.length - 1);
    ensureRowVisible(nri);
    focusCell(entries[nri].key, cols[nci].id);
  };
  const onCellKeyDown = (e: EventPayload, entryKey: string, colId: string): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    const mods = Array.isArray(e.mods) ? (e.mods as unknown[]).map(String) : [];
    switch (key) {
      case "right":
        moveCell(entryKey, colId, 0, 1);
        return true;
      case "left":
        moveCell(entryKey, colId, 0, -1);
        return true;
      case "down":
        moveCell(entryKey, colId, 1, 0);
        return true;
      case "up":
        moveCell(entryKey, colId, -1, 0);
        return true;
      case "pagedown":
        moveCell(entryKey, colId, 5, 0);
        return true;
      case "pageup":
        moveCell(entryKey, colId, -5, 0);
        return true;
      case "home": {
        const cols = columns();
        if (mods.includes("ctrl") || mods.includes("super")) {
          moveCell(entryKey, colId, -99999, -99999);
        } else if (cols.length > 0) {
          focusCell(entryKey, cols[0].id);
        }
        return true;
      }
      case "end": {
        const cols = columns();
        const entries = sortedEntries();
        if (mods.includes("ctrl") || mods.includes("super")) {
          focusCell(entries.length > 0 ? entries[entries.length - 1].key : entryKey, cols.length > 0 ? cols[cols.length - 1].id : colId);
        } else if (cols.length > 0) {
          focusCell(entryKey, cols[cols.length - 1].id);
        }
        return true;
      }
      case "enter":
      case "space":
        toggleSelect(entryKey);
        return true;
      case "a":
        if ((mods.includes("ctrl") || mods.includes("super")) && hasCheckboxes()) {
          toggleAll(!allSelected());
          return true;
        }
        return false;
      default:
        return false;
    }
  };
  const cellBase = (col: DataGridColumn): StyleSpec => ({
    w: col.width ?? "fill",
    minW: col.width ?? 0,
    shrink: col.width ? 0 : 1,
    direction: "horizontal",
    align: "center",
    justify: col.align === "center" ? "center" : col.align === "end" ? "end" : "start",
    px: 8,
    h: rowHeight(),
    minH: rowHeight(),
    gap: 4,
  });
  const headerCellBase = (col: DataGridColumn): StyleSpec => ({
    w: col.width ?? "fill",
    minW: col.width ?? 0,
    shrink: col.width ? 0 : 1,
    direction: "horizontal",
    align: "center",
    justify: col.align === "center" ? "center" : col.align === "end" ? "end" : "start",
    px: 8,
    h: headerHeight(),
    minH: headerHeight(),
    gap: 4,
  });
  return (
    <Column
      role="grid"
      label={props.label ?? "Data grid"}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        role="row"
        label="Header row"
        style={() => ({
          position: "relative",
          direction: "horizontal",
          align: "center",
          w: "fill",
          minW: 0,
          h: headerHeight(),
          minH: headerHeight(),
          gap: 0,
          shrink: 0,
          ...resolveStyle(props.headerStyle),
        })}
      >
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
        <Show when={hasCheckboxes}>
          <Box
            role="columnheader"
            label="Select"
            style={() => ({
              w: 36,
              minW: 36,
              shrink: 0,
              h: headerHeight(),
              minH: headerHeight(),
              direction: "horizontal",
              align: "center",
              justify: "center",
              ...resolveStyle(props.headerCellStyle?.({ id: "__select__", header: "Select" })),
            })}
          >
            <CheckboxBase
              label="Select all rows"
              checked={allSelected}
              mixed={() => someSelected() && !allSelected()}
              style={() => ({
                w: 18,
                h: 18,
                minW: 18,
                minH: 18,
                shrink: 0,
                direction: "horizontal",
                align: "center",
                justify: "center",
                borderWidth: 0,
                ...resolveStyle(props.checkboxStyle),
              })}
              disabled={props.disabled}
              onChange={(e: EventPayload<boolean>) => toggleAll(Boolean(e.value))}
            >
              {props.renderCheckbox
                ? props.renderCheckbox({
                    checked: allSelected,
                    mixed: () => someSelected() && !allSelected(),
                    label: "Select all rows",
                  })
                : (
                  <Box style={{ w: 14, h: 14, align: "center", justify: "center", shrink: 0 }}>
                    <Show when={() => allSelected() || someSelected()}>
                      <Text style={{ noWrap: true }}>{() => (allSelected() ? "✓" : "-")}</Text>
                    </Show>
                  </Box>
                )}
            </CheckboxBase>
          </Box>
        </Show>
        <For each={columns} key={(col: DataGridColumn) => col.id}>
          {(col: DataGridColumn) =>
            col.sortable === false ? (
              <Box
                role="columnheader"
                label={col.header}
                style={() => ({
                  ...headerCellBase(col),
                  ...resolveStyle(props.headerCellStyle?.(col)),
                })}
              >
                <Text style={{ noWrap: true }}>{col.header}</Text>
              </Box>
            ) : (
              <ButtonBase
                role="columnheader"
                label={col.header}
                style={() => ({
                  ...headerCellBase(col),
                  borderWidth: 0,
                  ...resolveStyle(props.headerCellStyle?.(col)),
                })}
                onClick={() => toggleSort(col.id)}
              >
                <Text style={{ noWrap: true }}>{col.header}</Text>
                <Text style={{ noWrap: true }}>{() => sortIndicator(col.id)}</Text>
              </ButtonBase>
            )
          }
        </For>
      </Row>
      <Show when={loading}>
        <Box role="status" label={loadingLabel} style={props.stateStyle}>
          <Text style={props.stateStyle}>{loadingLabel}</Text>
        </Box>
      </Show>
      <Show when={() => !loading() && sortedEntries().length === 0}>
        <Box role="status" label={emptyLabel} style={props.stateStyle}>
          <Text style={props.stateStyle}>{emptyLabel}</Text>
        </Box>
      </Show>
      <Show when={() => !loading() && sortedEntries().length > 0}>
        <ScrollView
          {...scroll.scrollProps()}
          label={() => (strOf(props.label) || "Data grid") + " rows"}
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
            <For each={() => visibleWindow().entries} key={(entry: RowEntry) => entry.key}>
              {(entry: RowEntry) => {
          const rowState = { selected: () => isSelected(entry.key) };
          return (
            <Row
              role="row"
              label={entry.key}
              style={() => ({
                position: "relative",
                direction: "horizontal",
                align: "center",
                w: "fill",
                minW: 0,
                gap: 0,
                h: rowHeight(),
                minH: rowHeight(),
                shrink: 0,
                ...resolveStyle(props.rowStyle?.(entry.row, entry.index, rowState)),
              })}
            >
              <Show when={hasCheckboxes}>
                <Box
                  role="cell"
                  label={"Select row " + entry.key}
                  style={() => ({
                    w: 36,
                    minW: 36,
                    shrink: 0,
                    h: rowHeight(),
                    minH: rowHeight(),
                    direction: "horizontal",
                    align: "center",
                    justify: "center",
                  })}
                >
                  <CheckboxBase
                    label={"Select " + entry.key}
                    checked={() => isSelected(entry.key)}
                    style={() => ({
                      w: 18,
                      h: 18,
                      minW: 18,
                      minH: 18,
                      shrink: 0,
                      direction: "horizontal",
                      align: "center",
                      justify: "center",
                      borderWidth: 0,
                      ...resolveStyle(props.checkboxStyle),
                    })}
                    disabled={props.disabled}
                    onChange={(e: EventPayload<boolean>) => toggleSelect(entry.key, Boolean(e.value))}
                  >
                    {props.renderCheckbox
                      ? props.renderCheckbox({
                          checked: () => isSelected(entry.key),
                          mixed: () => false,
                          label: "Select " + entry.key,
                        })
                      : (
                        <Box style={{ w: 14, h: 14, align: "center", justify: "center", shrink: 0 }}>
                          <Show when={() => isSelected(entry.key)}>
                            <Text style={{ noWrap: true }}>✓</Text>
                          </Show>
                        </Box>
                      )}
                  </CheckboxBase>
                </Box>
              </Show>
              <For each={columns} key={(col: DataGridColumn) => col.id}>
                {(col: DataGridColumn) => {
                  const cellKey = entry.key + "|" + col.id;
                  const value = cellValue(col, entry.row);
                  const text = cellText(col, entry.row);
                  const state = {
                    selected: () => isSelected(entry.key),
                    active: () => active.get().key === entry.key && active.get().col === col.id,
                  };
                  return (
                    <Box
                      role="cell"
                      label={col.header + ": " + text}
                      focusable
                      ref={refForCell(cellKey)}
                      accessSelected={() => isSelected(entry.key)}
                      onClick={() => {
                        active.set({ key: entry.key, col: col.id });
                        if (selectionMode() !== "none") toggleSelect(entry.key);
                      }}
                      onKeyDown={(e: EventPayload) => onCellKeyDown(e, entry.key, col.id)}
                      style={() => ({
                        ...cellBase(col),
                        ...resolveStyle(props.cellStyle?.(col, entry.row, entry.index, state)),
                      })}
                    >
                      {props.renderCell ? (
                        props.renderCell(col, entry.row, entry.index)
                      ) : col.render ? (
                        col.render(value, entry.row, entry.index)
                      ) : (
                        <Text style={{ noWrap: true }}>{text}</Text>
                      )}
                    </Box>
                  );
                }}
              </For>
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
          );
        }}
            </For>
            <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
          </Column>
        </ScrollView>
      </Show>
    </Column>
  );
}
