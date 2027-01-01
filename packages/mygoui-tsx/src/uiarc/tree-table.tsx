// UIArc tree table: hierarchical table with tri-state cascading selection,
// select-all header, expand/collapse-all, hierarchy-preserving sort, lazy
// children loading with retry, column resizing and an optional footer summary.

import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import type { TreeNode } from "../headless/collections/index";
import { asStringArray } from "../headless/collections/utils";
import { readReactive, strOf } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale, alpha, mixOklab } from "../theme";
import { checkboxMark } from "./checkbox-parts";
import { uiarcInputMotion } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface TreeTableColumn {
  id?: string;
  header?: string;
  title?: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  fixed?: boolean;
  align?: "start" | "center" | "end";
  sortable?: boolean;
  compare?: (a: any, b: any) => number;
  accessor?: (node: TreeNode) => string | number | null | undefined;
  render?: (node: TreeNode, depth: number, state?: TreeTableCellState) => unknown;
}

export interface TreeTableSort {
  column?: string;
  descending?: boolean;
}

export interface TreeTableCellState {
  depth: number;
  expanded: () => boolean;
  hasChildren: () => boolean;
  loading: () => boolean;
  loadError: () => boolean;
}

export interface UIArcTreeTableProps {
  items: Reactive<TreeNode[]>;
  columns: Reactive<TreeTableColumn[]>;
  label?: Reactive<string>;
  rowHeight?: number;
  headerHeight?: number;
  /** Visible body viewport height in DIPs; defaults to the styled panel height minus the header. */
  viewportHeight?: number;
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  selectable?: boolean;
  selected?: Reactive<string[]> | Reactive<string>;
  defaultSelected?: string[];
  onSelectionChange?: (keys: string[]) => void;
  expanded?: Reactive<string[]>;
  defaultExpanded?: string[];
  onExpandedChange?: (keys: string[]) => void;
  sort?: Reactive<TreeTableSort>;
  defaultSort?: TreeTableSort;
  onSortChange?: (sort: TreeTableSort) => void;
  hasChildren?: (node: TreeNode) => boolean;
  loadChildren?: (node: TreeNode) => Promise<TreeNode[]> | TreeNode[];
  rowLabel?: (node: TreeNode) => string;
  onActivate?: (node: TreeNode) => void;
  showFooter?: boolean;
  summary?: (selectedKeys: string[]) => string;
  footer?: unknown;
  onReset?: () => void;
  emptyLabel?: Reactive<string>;
  borderless?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface LazyEntry {
  phase: "loading" | "loaded" | "failed";
  kids: TreeNode[];
}

interface TreeLine {
  kind: "row" | "loading" | "error";
  key: string;
  item: TreeNode;
  depth: number;
  parentKey: string;
  hasParent: boolean;
  lineIndex: number;
}

interface TreeTableModel {
  roots: string[];
  allKeys: string[];
  childrenMap: Record<string, string[]>;
  parentMap: Record<string, string>;
  expandables: Record<string, TreeNode>;
  itemByKey: Record<string, TreeNode>;
  lines: TreeLine[];
  rowByKey: Record<string, number>;
  expandableKeys: string[];
}

function nodeKey(node: TreeNode, index: number): string {
  if (node && (node as any).id !== undefined && (node as any).id !== null) return String((node as any).id);
  if (node && (node as any).key !== undefined && (node as any).key !== null) return String((node as any).key);
  if (node && (node as any).label !== undefined && (node as any).label !== null) return String((node as any).label);
  return String(index);
}

function nodeLabel(node: TreeNode): string {
  if (!node) return "";
  const raw = (node as any).label ?? (node as any).name ?? (node as any).title ?? (node as any).id ?? "";
  return String(raw);
}

function colId(col: TreeTableColumn, index = 0): string {
  return col.id !== undefined && col.id !== "" ? String(col.id) : (col.title ?? col.header ?? "col" + index);
}

function colTitle(col: TreeTableColumn): string {
  return String(col.title ?? col.header ?? col.id ?? "");
}

function colValue(col: TreeTableColumn, node: TreeNode): unknown {
  if (col.accessor) return col.accessor(node);
  const id = colId(col);
  return (node as any)[id];
}

function compareRaw(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  const na = Number(a);
  const nb = Number(b);
  if (Number.isFinite(na) && Number.isFinite(nb) && typeof a !== "boolean" && typeof b !== "boolean") {
    return na - nb;
  }
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

function normalizeSort(raw: unknown): TreeTableSort {
  if (!raw || typeof raw !== "object") return { column: "", descending: false };
  const obj = raw as Record<string, unknown>;
  const column = obj.column === undefined ? "" : String(obj.column);
  return { column, descending: Boolean(obj.descending) };
}

function normalizeSelected(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  if (typeof raw === "string") return raw === "" ? [] : [raw];
  if (raw && typeof raw === "object" && typeof (raw as any)[Symbol.iterator] === "function") {
    const out: string[] = [];
    for (const v of raw as Iterable<unknown>) out.push(String(v));
    return out;
  }
  return [];
}

/** Hierarchical table with tri-state selection, sort, resize and lazy loading. */
export function UIArcTreeTable(props: UIArcTreeTableProps): unknown {
  const { t, reduce } = uiarcTheme();
  const rowHeight = () => Math.max(24, Number(props.rowHeight ?? 44) || 44);
  const headerHeight = () => Math.max(24, Number(props.headerHeight ?? 40) || 40);
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const panelHeight = (): number => {
    const raw = props.style;
    const st = typeof raw === "function" ? (raw as () => StyleSpec)() : raw;
    const h = st ? (st as any).h !== undefined ? (st as any).h : (st as any).height : undefined;
    return typeof h === "number" && Number.isFinite(h) && h > 0 ? h : 320;
  };
  const border = () => (props.borderless ? 0 : 1);
  const viewportHeight = (): number => {
    if (props.viewportHeight !== undefined && Number(props.viewportHeight) > 0) {
      return Math.max(1, Number(props.viewportHeight));
    }
    return Math.max(1, panelHeight() - 2 * border() - headerHeight() - 6);
  };
  const measuredViewport = () => Math.max(1, scroll.viewportHeight(viewportHeight()));
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
  const indent = 20;
  const chevron = 24;
  const checkCol = 44;
  const leadPad = 10;

  const expandedCtrl = useValueControl<string[]>({
    value: props.expanded,
    defaultValue: props.defaultExpanded ?? [],
    onChange: props.onExpandedChange,
    normalize: asStringArray,
  });
  const selectedCtrl = useValueControl<string[]>({
    value: props.selected as Reactive<string[]>,
    defaultValue: props.defaultSelected ?? [],
    onChange: props.onSelectionChange,
    normalize: normalizeSelected,
  });
  const sortCtrl = useValueControl<TreeTableSort>({
    value: props.sort,
    defaultValue: props.defaultSort ?? { column: "", descending: false },
    onChange: props.onSortChange,
    normalize: normalizeSort,
  });
  const widths = signal<Record<string, number>>({});
  const focusKey = signal("");
  const hoverKey = signal("");
  const lazyMap: Record<string, LazyEntry> = {};
  const lazyTick = signal(0);
  // Retain row line objects across model rebuilds so existing rows keep their
  // mounted nodes (and running chevron/row transitions) when branches toggle.
  let linePool = new Map<string, TreeLine>();

  const readItems = (): TreeNode[] => {
    const raw = readReactive(props.items, [] as TreeNode[]);
    return Array.isArray(raw) ? (raw as TreeNode[]) : [];
  };
  const readColumns = (): TreeTableColumn[] => {
    const raw = readReactive(props.columns, [] as TreeTableColumn[]);
    return Array.isArray(raw) ? (raw as TreeTableColumn[]) : [];
  };
  const expandedIds = () => expandedCtrl.read();
  const selectedIds = () => selectedCtrl.read();
  const sortState = () => sortCtrl.read();
  const label = () => {
    const explicit = strOf(props.label);
    return explicit !== "" ? explicit : "Tree table";
  };
  const isExpanded = (key: string) => expandedIds().includes(key);
  const rowLabelOf = (node: TreeNode, key: string) => (props.rowLabel ? props.rowLabel(node) : nodeLabel(node) || key);

  const kidsOf = (node: TreeNode, key: string): TreeNode[] => {
    const direct = Array.isArray((node as any).children) ? ((node as any).children as TreeNode[]) : [];
    if (direct.length > 0) return direct;
    const lazy = lazyMap[key];
    if (lazy && lazy.phase === "loaded") return lazy.kids;
    return [];
  };
  const isExpandable = (node: TreeNode, key: string): boolean => {
    if (kidsOf(node, key).length > 0) return true;
    const lazy = lazyMap[key];
    if (lazy) return lazy.phase !== "loaded" || lazy.kids.length > 0;
    return Boolean(props.hasChildren && props.hasChildren(node));
  };

  const compareNodes = (colIdName: string, a: TreeNode, b: TreeNode): number => {
    const cols = readColumns();
    const col = cols.find((c, i) => colId(c, i) === colIdName || colTitle(c) === colIdName);
    if (!col) return 0;
    if (col.compare) return col.compare(a, b);
    return compareRaw(colValue(col, a), colValue(col, b));
  };
  const sortSiblings = (list: TreeNode[]): TreeNode[] => {
    const order = sortState();
    const column = order.column || "";
    if (column === "" || list.length < 2) return list;
    const dir = order.descending ? -1 : 1;
    const copy = list.slice();
    copy.sort((a, b) => {
      const cmp = compareNodes(column, a, b);
      return cmp !== 0 ? cmp * dir : 0;
    });
    return copy;
  };

  const buildModel = (): TreeTableModel => {
    lazyTick.get();
    const model: TreeTableModel = {
      roots: [],
      allKeys: [],
      childrenMap: {},
      parentMap: {},
      expandables: {},
      itemByKey: {},
      lines: [],
      rowByKey: {},
      expandableKeys: [],
    };
    const items = readItems();
    const visit = (list: TreeNode[], parentKey: string, depth: number) => {
      for (let i = 0; i < list.length; i++) {
        const node = list[i];
        const key = nodeKey(node, i);
        model.itemByKey[key] = node;
        model.allKeys.push(key);
        if (parentKey) {
          model.parentMap[key] = parentKey;
          if (!model.childrenMap[parentKey]) model.childrenMap[parentKey] = [];
          model.childrenMap[parentKey].push(key);
        } else {
          model.roots.push(key);
        }
        if (isExpandable(node, key)) {
          model.expandables[key] = node;
          model.expandableKeys.push(key);
        }
        const kids = kidsOf(node, key);
        if (kids.length > 0) visit(kids, key, depth + 1);
      }
    };
    visit(items, "", 0);
    const expanded = expandedIds();
    const nextPool = new Map<string, TreeLine>();
    const internLine = (
      kind: TreeLine["kind"],
      key: string,
      item: TreeNode,
      depth: number,
      parentKey: string,
      hasParent: boolean
    ): TreeLine => {
      const lineIndex = model.lines.length;
      const pid = kind + "|" + key + "|" + depth + "|" + parentKey + "|" + hasParent;
      const prev = linePool.get(pid);
      const line =
        prev && prev.item === item && prev.lineIndex === lineIndex
          ? prev
          : { kind, key, item, depth, parentKey, hasParent, lineIndex };
      nextPool.set(pid, line);
      return line;
    };
    const pushRows = (list: TreeNode[], parentKey: string, depth: number) => {
      const sorted = sortSiblings(list);
      for (let i = 0; i < sorted.length; i++) {
        const node = sorted[i];
        const key = nodeKey(node, i);
        model.rowByKey[key] = model.lines.length;
        model.lines.push(internLine("row", key, node, depth, parentKey, parentKey !== ""));
        if (model.expandables[key] && expanded.includes(key)) {
          const kids = kidsOf(node, key);
          if (kids.length > 0) {
            pushRows(kids, key, depth + 1);
          } else {
            const phase = lazyMap[key]?.phase;
            model.lines.push(
              internLine(phase === "failed" ? "error" : "loading", key, node, depth + 1, key, true)
            );
          }
        }
      }
    };
    pushRows(items, "", 0);
    linePool = nextPool;
    return model;
  };

  const maxOffsetFor = (lineCount: number): number =>
    Math.max(0, lineCount * rowHeight() - measuredViewport());
  const effectiveOffset = (lineCount: number): number =>
    Math.max(0, Math.min(scroll.offset(), maxOffsetFor(lineCount)));
  const windowLines = (lines: TreeLine[]): { lines: TreeLine[]; start: number; end: number } => {
    if (lines.length === 0) return { lines: [], start: 0, end: 0 };
    const offset = effectiveOffset(lines.length);
    const vh = measuredViewport();
    const rh = rowHeight();
    let start = Math.floor(offset / rh);
    let end = Math.floor((offset + vh - 1) / rh) + 1;
    const os = overscan();
    start = Math.max(0, Math.min(lines.length, start - os));
    end = Math.max(start, Math.min(lines.length, end + os));
    return { lines: lines.slice(start, end), start, end };
  };
  const topHeight = (lines: TreeLine[]): number => {
    const w = windowLines(lines);
    return w.lines.length === 0 ? 0 : w.start * rowHeight();
  };
  const bottomHeight = (lines: TreeLine[]): number => {
    const w = windowLines(lines);
    if (w.lines.length === 0) return 0;
    return Math.max(0, lines.length * rowHeight() - w.end * rowHeight());
  };
  const ensureLineVisible = (lineIndex: number, lineCount: number) => {
    if (lineIndex < 0) return;
    const top = lineIndex * rowHeight();
    const bottom = top + rowHeight();
    const offset = effectiveOffset(lineCount);
    const vh = measuredViewport();
    if (top < offset) scroll.setOffset(top);
    else if (bottom > offset + vh) scroll.setOffset(bottom - vh);
  };

  const startLoad = (key: string, node: TreeNode) => {
    if (!props.loadChildren) return;
    lazyMap[key] = { phase: "loading", kids: [] };
    lazyTick.update((n) => n + 1);
    const fail = () => {
      lazyMap[key] = { phase: "failed", kids: [] };
      lazyTick.update((n) => n + 1);
    };
    const applyKids = (loaded: TreeNode[]) => {
      const kids = Array.isArray(loaded) ? loaded : [];
      lazyMap[key] = { phase: "loaded", kids };
      lazyTick.update((n) => n + 1);
      if (selectedIds().includes(key) && kids.length > 0) {
        const set = new Set(selectedIds());
        const collect = (list: TreeNode[]) => {
          for (let i = 0; i < list.length; i++) {
            const k = nodeKey(list[i], i);
            set.add(k);
            const sub = Array.isArray((list[i] as any).children) ? (list[i] as any).children : [];
            if (sub.length > 0) collect(sub);
          }
        };
        collect(kids);
        selectedCtrl.sync(Array.from(set));
      }
    };
    let result: Promise<TreeNode[]> | TreeNode[];
    try {
      result = props.loadChildren(node);
    } catch {
      fail();
      return;
    }
    if (result && typeof (result as any).then === "function") {
      (result as Promise<TreeNode[]>).then(applyKids).catch(fail);
    } else {
      applyKids(result as TreeNode[]);
    }
  };

  // Ensure initially expanded lazy branches start loading.
  effect(() => {
    if (!props.loadChildren) return;
    lazyTick.get();
    const expanded = expandedIds();
    const model = buildModel();
    for (const key of model.expandableKeys) {
      if (!expanded.includes(key)) continue;
      const node = model.itemByKey[key];
      if (!node) continue;
      if (kidsOf(node, key).length > 0) continue;
      const entry = lazyMap[key];
      if (entry === undefined) startLoad(key, node);
    }
  });

  const retryLoad = (key: string, node: TreeNode) => {
    if (lazyMap[key]?.phase === "failed") {
      delete lazyMap[key];
      lazyTick.update((n) => n + 1);
    } else if (!lazyMap[key]) {
      startLoad(key, node);
    }
  };

  const toggleExpand = (key: string) => {
    const cur = expandedIds();
    if (cur.includes(key)) expandedCtrl.sync(cur.filter((k) => k !== key));
    else expandedCtrl.sync([...cur, key]);
  };
  const setSubtreeExpanded = (root: string, open: boolean, model: TreeTableModel) => {
    const next = new Set(expandedIds());
    const stack = [root];
    while (stack.length > 0) {
      const key = stack.pop() as string;
      if (model.expandables[key]) {
        if (open) next.add(key);
        else next.delete(key);
      }
      const kids = model.childrenMap[key];
      if (kids) for (const kid of kids) stack.push(kid);
    }
    expandedCtrl.sync(Array.from(next));
  };
  const toggleExpandAll = () => {
    const model = buildModel();
    const cur = new Set(expandedIds());
    const allOpen = model.expandableKeys.length > 0 && model.expandableKeys.every((k) => cur.has(k));
    if (allOpen) expandedCtrl.sync([]);
    else expandedCtrl.sync(Array.from(new Set([...Array.from(cur), ...model.expandableKeys])));
  };

  const cycleSort = (id: string) => {
    const cur = sortState();
    const column = cur.column || "";
    if (column !== id) sortCtrl.sync({ column: id, descending: false });
    else if (!cur.descending) sortCtrl.sync({ column: id, descending: true });
    else sortCtrl.sync({ column: "", descending: false });
  };

  const normalizeSelection = (set: Set<string>, model: TreeTableModel): string[] => {
    for (let i = model.allKeys.length - 1; i >= 0; i--) {
      const key = model.allKeys[i];
      const kids = model.childrenMap[key];
      if (!kids || kids.length === 0) continue;
      let all = true;
      for (const kid of kids) {
        if (!set.has(kid)) {
          all = false;
          break;
        }
      }
      if (all) set.add(key);
      else set.delete(key);
    }
    return model.allKeys.filter((k) => set.has(k));
  };
  const toggleSelect = (key: string) => {
    const model = buildModel();
    const next = new Set(selectedIds());
    const turnOn = !next.has(key);
    const stack = [key];
    while (stack.length > 0) {
      const k = stack.pop() as string;
      if (turnOn) next.add(k);
      else next.delete(k);
      const kids = model.childrenMap[k];
      if (kids) for (const kid of kids) stack.push(kid);
    }
    selectedCtrl.sync(normalizeSelection(next, model));
  };
  const isMixed = (key: string, model: TreeTableModel): boolean => {
    const selected = selectedIds();
    if (selected.length === 0 || selected.includes(key)) return false;
    const set = new Set(selected);
    const stack = [key];
    while (stack.length > 0) {
      const k = stack.pop() as string;
      const kids = model.childrenMap[k];
      if (!kids) continue;
      for (const kid of kids) {
        if (set.has(kid)) return true;
        stack.push(kid);
      }
    }
    return false;
  };
  const headerCheckState = (model: TreeTableModel): "off" | "on" | "mixed" => {
    const selected = selectedIds();
    if (selected.length === 0) return "off";
    if (model.roots.length > 0 && model.roots.every((k) => selected.includes(k))) return "on";
    for (const key of model.allKeys) if (selected.includes(key)) return "mixed";
    return "off";
  };
  const toggleAll = () => {
    const model = buildModel();
    if (headerCheckState(model) === "on") selectedCtrl.sync([]);
    else selectedCtrl.sync(model.allKeys.slice());
  };

  const focusRow = (key: string) => {
    focusKey.set(key);
  };
  const focusList = () => {
    const h = scroll.scrollRef.current;
    if (h && typeof h.focus === "function") h.focus({ preventScroll: true });
  };

  const onRootKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    const mods = Array.isArray(e.mods) ? (e.mods as unknown[]).map(String) : [];
    const model = buildModel();
    const rows = model.lines.filter((l) => l.kind === "row");
    if (rows.length === 0) return false;
    const curKey = focusKey.get();
    let pos = rows.findIndex((r) => r.key === curKey);
    const pageStep = (): number => {
      const h = measuredViewport();
      if (h > rowHeight()) return Math.max(1, Math.floor(h / rowHeight()));
      return 8;
    };
    const moveTo = (targetPos: number): boolean => {
      const clamped = Math.max(0, Math.min(rows.length - 1, targetPos));
      const key = rows[clamped].key;
      focusKey.set(key);
      ensureLineVisible(model.rowByKey[key] ?? 0, model.lines.length);
      return true;
    };
    const currentLine = pos >= 0 ? model.lines[model.rowByKey[rows[pos].key]] : null;
    if (mods.length === 0) {
      switch (key) {
        case "down":
          return moveTo(pos < 0 ? 0 : pos + 1);
        case "up":
          return moveTo(pos < 0 ? rows.length - 1 : pos - 1);
        case "pagedown":
          return moveTo(pos < 0 ? 0 : pos + pageStep());
        case "pageup":
          return moveTo(pos < 0 ? rows.length - 1 : pos - pageStep());
        case "home":
          return moveTo(0);
        case "end":
          return moveTo(rows.length - 1);
        case "right": {
          if (!currentLine) return moveTo(0);
          const line = currentLine;
          if (model.expandables[line.key] && !isExpanded(line.key)) {
            toggleExpand(line.key);
            return true;
          }
          const lineIdx = model.rowByKey[line.key];
          const nextLine = model.lines[lineIdx + 1];
          if (nextLine && nextLine.kind === "row" && nextLine.depth > line.depth) {
            focusKey.set(nextLine.key);
            return true;
          }
          return false;
        }
        case "left": {
          if (!currentLine) return false;
          const line = currentLine;
          if (model.expandables[line.key] && isExpanded(line.key)) {
            toggleExpand(line.key);
            return true;
          }
          if (line.hasParent) {
            const pkey = model.parentMap[line.key];
            if (pkey) focusKey.set(pkey);
            return true;
          }
          return false;
        }
        case "space":
          if (!props.selectable || !currentLine) return false;
          toggleSelect(currentLine.key);
          return true;
        case "enter":
          if (!currentLine) return false;
          if (model.expandables[currentLine.key]) toggleExpand(currentLine.key);
          else if (props.onActivate) props.onActivate(currentLine.item);
          return true;
        default:
          return false;
      }
    }
    if (mods.length === 1 && (mods[0] === "shift" || mods[0] === "alt")) {
      if (!currentLine) return false;
      if (key === "right") {
        if (!model.expandables[currentLine.key]) return false;
        setSubtreeExpanded(currentLine.key, true, model);
        return true;
      }
      if (key === "left") {
        let target = currentLine.key;
        if (!(model.expandables[target] && isExpanded(target))) {
          if (!currentLine.hasParent) return false;
          target = model.parentMap[target] || target;
          focusKey.set(target);
        }
        setSubtreeExpanded(target, false, model);
        return true;
      }
    }
    if (props.selectable && (mods.includes("ctrl") || mods.includes("super"))) {
      if (key === "a") {
        toggleAll();
        return true;
      }
      if (key === "home") return moveTo(0);
      if (key === "end") return moveTo(rows.length - 1);
    }
    return false;
  };

  const columnStyle = (col: TreeTableColumn, index: number): StyleSpec => {
    const id = colId(col, index);
    const resize = widths.get()[id];
    const override = !col.fixed && resize && resize > 0 ? resize : 0;
    let rawW = col.width && col.width > 0 ? col.width : 0;
    if (override > 0) {
      const minW = Math.max(16, col.minWidth ?? 16);
      const maxW = col.maxWidth && col.maxWidth > 0 ? col.maxWidth : Infinity;
      rawW = Math.max(minW, Math.min(maxW, override));
    }
    if (rawW > 0) {
      if (override > 0) {
        return { w: rawW, minW: Math.max(16, col.minWidth ?? 16), maxW: col.maxWidth };
      }
      return { w: rawW, minW: rawW, maxW: col.maxWidth, shrink: 0 };
    }
    return { grow: 1, minW: col.minWidth && col.minWidth > 0 ? col.minWidth : 60, basis: { percent: 0 } };
  };

  const activeBranchKey = (model: TreeTableModel): string => {
    const active = hoverKey.get() || focusKey.get();
    if (!active) return "";
    const idx = model.rowByKey[active];
    if (idx === undefined) return "";
    const line = model.lines[idx];
    if (!line || line.kind !== "row") return "";
    if (model.expandables[line.key] && isExpanded(line.key)) return line.key;
    if (line.hasParent) return model.parentMap[line.key] || "";
    return "";
  };

  const ancestorAtLevel = (model: TreeTableModel, key: string, level: number): string => {
    const chain: string[] = [];
    let cur = model.parentMap[key];
    while (cur !== undefined && cur !== "") {
      chain.push(cur);
      cur = model.parentMap[cur];
    }
    chain.reverse();
    return chain[level] || "";
  };

  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      minW: 0,
      h: 320,
      radius: Radii.panel,
      borderWidth: props.borderless ? 0 : 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      position: "relative",
      overflow: "clip",
      gap: 0,
    }),
    props.style
  );

  const emptyLabel = () => (props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No rows");
  const summaryText = (): string => {
    const keys = selectedIds();
    if (props.summary) return props.summary(keys);
    if (keys.length > 0) return keys.length + " selected";
    return "No rows selected";
  };
  const rowMotion = () => uiarcInputMotion(reduce());
  const chevronMotion = () =>
    reduce()
      ? { duration: -1, pose: true, colors: true }
      : { spring: uiarcSpring("snappy"), pose: true, colors: true };

  return (
    <Column
      style={(): StyleSpec => ({ gap: 10, minW: 0 })}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Column label={label} style={panelStyle}>
        <Row
          role="row"
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            minW: 0,
            h: headerHeight(),
            minH: headerHeight(),
            shrink: 0,
            bg: t().surface,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderColor: t().border,
          })}
        >
          <Show when={() => props.selectable === true}>
            <ButtonBase
              role="columnheader"
              label="Select all rows"
              group
              style={(): StyleSpec => ({
                direction: "horizontal",
                align: "center",
                justify: "center",
                w: checkCol,
                minW: checkCol,
                h: "fill",
                pl: 6,
                shrink: 0,
                borderWidth: 0,
                bg: "#00000000",
                cursor: "pointer",
                animate: rowMotion(),
              })}
              onClick={toggleAll}
            >
              {checkboxMark(
                t,
                reduce,
                () => headerCheckState(buildModel()) === "on",
                () => headerCheckState(buildModel()) === "mixed"
              )}
            </ButtonBase>
          </Show>
          <For each={readColumns} key={(col: TreeTableColumn, i: number) => colId(col, i) + ":" + colTitle(col)}>
            {(col: TreeTableColumn, colIndex: number) => {
              const id = () => colId(col, colIndex);
              const title = () => colTitle(col);
              const sortable = () => col.sortable === true;
              const sortDown = () => sortState().column === id() && Boolean(sortState().descending);
              const sortActive = () => sortState().column === id();
              let dragOn = false;
              let dragX = 0;
              let startW = 0;
              const onResizePointer = (ev: EventPayload) => {
                const kind = String(ev.kind || "");
                const wx = Number(ev.windowX !== undefined ? ev.windowX : ev.x ?? 0);
                const button = ev.button === undefined ? 0 : Number(ev.button);
                if (kind === "press") {
                  if (button !== 0) return;
                  if (Number(ev.clicks) === 2) {
                    const next = { ...widths.get() };
                    delete next[id()];
                    widths.set(next);
                    return;
                  }
                  dragOn = true;
                  dragX = wx;
                  startW = widths.get()[id()] || col.width || 120;
                } else if (kind === "move") {
                  if (!dragOn) return;
                  const minW = Math.max(16, col.minWidth ?? 60);
                  const maxW = col.maxWidth && col.maxWidth > 0 ? col.maxWidth : 2000;
                  const nextW = Math.max(minW, Math.min(maxW, startW + wx - dragX));
                  widths.set({ ...widths.get(), [id()]: nextW });
                } else if (kind === "release" || kind === "cancel") {
                  if (dragOn) dragOn = false;
                }
              };
              const toggleSort = () => {
                if (sortable()) cycleSort(id());
              };
              const cellStyle = (): StyleSpec => ({
                direction: "horizontal",
                align: "center",
                h: "fill",
                gap: colIndex === 0 ? 2 : 0,
                pl: colIndex === 0 ? 8 : 12,
                pr: 12,
                py: 0,
                justify: col.align === "end" ? "end" : col.align === "center" ? "center" : "start",
                borderWidth: 0,
                bg: "#00000000",
                ...columnStyle(col, colIndex),
              });
              const sortButtonStyle = (): StyleSpec => {
                const tk = t();
                return {
                  direction: "horizontal",
                  align: "center",
                  h: 28,
                  minH: 28,
                  px: 8,
                  mx: -8,
                  gap: 4,
                  radius: 10,
                  borderWidth: 0,
                  bg: "#00000000",
                  fg: sortActive() ? tk.foreground : tk.textMuted,
                  cursor: "pointer",
                  hover: { bg: tk.surfaceMuted, fg: tk.foreground },
                  animate: rowMotion(),
                };
              };
              const glyph = (
                <UIArcIcon
                  name="ArrowUp"
                  size={14}
                  tone="foreground"
                  style={(): StyleSpec => ({
                    opacity: sortActive() ? 1 : 0,
                    rotate: sortDown() ? 180 : 0,
                    animate: chevronMotion(),
                  })}
                />
              );
              const expandAllIcon = (name: "ChevronsDownUp" | "ChevronsUpDown") => (
                <UIArcIcon
                  name={name}
                  size={15}
                  tone="muted"
                  contentTransition={{ animation: { spring: uiarcSpring("snappy") } }}
                />
              );
              return (
                <Row role="columnheader" style={cellStyle}>
                  {colIndex === 0 ? (
                    <Show
                      when={() => buildModel().expandableKeys.length > 0}
                      fallback={<Box style={{ w: chevron, minW: chevron, mr: 4, shrink: 0 }} />}
                    >
                      <ButtonBase
                        role="button"
                        label="Expand or collapse all"
                        style={(): StyleSpec => {
                          const tk = t();
                          return {
                            w: 28,
                            h: 28,
                            minW: 28,
                            minH: 28,
                            p: 0,
                            radius: 10,
                            align: "center",
                            justify: "center",
                            shrink: 0,
                            borderWidth: 0,
                            bg: "#00000000",
                            cursor: "pointer",
                            hover: { bg: tk.surfaceMuted },
                            pressed: { scale: reduce() ? 1 : 0.94 },
                            animate: rowMotion(),
                          };
                        }}
                        onClick={toggleExpandAll}
                      >
                        <Show
                          when={() => {
                            const model = buildModel();
                            return (
                              model.expandableKeys.length > 0 &&
                              model.expandableKeys.every((k) => isExpanded(k))
                            );
                          }}
                          fallback={expandAllIcon("ChevronsUpDown")}
                        >
                          {expandAllIcon("ChevronsDownUp")}
                        </Show>
                      </ButtonBase>
                    </Show>
                  ) : null}
                  <Show
                    when={sortable}
                    fallback={
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().textMuted,
                          fontSize: TypeScale.xs,
                          fontWeight: TypeScale.labelWeight,
                          singleLine: true,
                          noWrap: true,
                        })}
                      >
                        {() => title()}
                      </Text>
                    }
                  >
                    <ButtonBase
                      role="button"
                      label={title}
                      style={sortButtonStyle}
                      onClick={toggleSort}
                      onKeyDown={(ev: EventPayload): boolean | void => {
                        const k = String(ev.key || "");
                        if (k === "enter" || k === "space") {
                          toggleSort();
                          return true;
                        }
                        return false;
                      }}
                    >
                      {col.align === "end" ? glyph : null}
                      <Text
                        style={(): StyleSpec => ({
                          fontSize: TypeScale.xs,
                          fontWeight: TypeScale.labelWeight,
                          singleLine: true,
                          noWrap: true,
                        })}
                      >
                        {() => title()}
                      </Text>
                      {col.align !== "end" ? glyph : null}
                    </ButtonBase>
                  </Show>
                  <Show when={() => col.fixed !== true}>
                    <Box
                      accessHidden
                      onPointer={onResizePointer}
                      hidden={() => {
                        if (col.width && col.width > 0) return false;
                        const columns = readColumns();
                        return columns.length > 0 && colIndex === columns.length - 1;
                      }}
                      style={(): StyleSpec => ({
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        right: 0,
                        w: 8,
                        minW: 8,
                        cursor: "ew-resize",
                        bg: "#00000000",
                      })}
                    />
                  </Show>
                </Row>
              );
            }}
          </For>
        </Row>

        <Show
          when={() => buildModel().lines.length > 0}
          fallback={
            <Text
              style={(): StyleSpec => ({
                fg: t().foreground,
                fontSize: TypeScale.sm,
              })}
            >
              {() => emptyLabel()}
            </Text>
          }
        >
          <ScrollView
            {...scroll.scrollProps()}
            role="treegrid"
            focusable
            onKeyDown={onRootKeyDown}
            scrollbar={() => ({ thumb: alpha(t().foreground, t().dark ? 0.35 : 0.32) })}
            style={(): StyleSpec => ({
              position: "absolute",
              left: 0,
              right: 0,
              top: headerHeight(),
              bottom: 6,
              minW: 0,
              minH: 0,
              overflow: "scroll",
            })}
          >
            <Column style={{ minW: 0, gap: 0 }}>
              <Box style={() => ({ h: topHeight(buildModel().lines), shrink: 0 })} />
              <For
                each={() => windowLines(buildModel().lines).lines}
                key={(line: TreeLine) => line.kind + ":" + line.key + ":" + line.depth}
              >
                {(line: TreeLine) => <TreeRow line={line} />}
              </For>
              <Box style={() => ({ h: bottomHeight(buildModel().lines), shrink: 0 })} />
            </Column>
          </ScrollView>
        </Show>
        <Box style={{ h: 6, minH: 6, shrink: 0 }} />
      </Column>

      <Show when={() => props.footer !== undefined || props.showFooter === true || props.summary !== undefined || props.onReset !== undefined}>
        {props.footer !== undefined ? (
          props.footer
        ) : (
          <Row
            style={(): StyleSpec => ({
              minW: 0,
              direction: "horizontal",
              align: "center",
              py: 2,
              px: 4,
              gap: 10,
              shrink: 0,
            })}
          >
            <Text
              style={(): StyleSpec => ({
                fg: selectedIds().length > 0 ? t().foreground : t().textMuted,
                fontSize: TypeScale.sm,
                fontFeatures: "tnum",
              })}
            >
              {() => summaryText()}
            </Text>
            <Box style={{ grow: 1, w: "minContent" }} />
            <ButtonBase
              role="button"
              label="Clear"
              style={(): StyleSpec => ({
                direction: "horizontal",
                align: "center",
                justify: "center",
                w: "fit",
                h: "fit",
                minH: 32,
                px: 10,
                py: 0,
                gap: 8,
                radius: 12,
                borderWidth: 1,
                borderColor: "#00000000",
                bg: "#00000000",
                fg: t().textSecondary,
                fontWeight: TypeScale.labelWeight,
                shrink: 0,
                cursor: "pointer",
                hover: { bg: t().surfaceMuted, fg: t().foreground },
                pressed: { bg: t().surfaceMuted, fg: t().foreground, scale: reduce() ? 1 : 0.97 },
                animate: reduce() ? { duration: -1, colors: true, pose: true, shadow: true } : { spring: uiarcSpring("snappy"), colors: true, pose: true, shadow: true },
              })}
              onClick={() => selectedCtrl.sync([])}
            >
              <UIArcIcon name="X" size={14} />
              <Text style={{ noWrap: true, singleLine: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>Clear</Text>
            </ButtonBase>
            <ButtonBase
              role="button"
              label="Reset"
              style={(): StyleSpec => ({
                direction: "horizontal",
                align: "center",
                justify: "center",
                w: "fit",
                h: "fit",
                minH: 32,
                px: 12,
                py: 0,
                gap: 8,
                radius: 12,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
                fg: t().foreground,
                fontWeight: TypeScale.labelWeight,
                shrink: 0,
                cursor: "pointer",
                hover: { bg: t().surfaceMuted, borderColor: t().borderStrong, shadow: t().shadows.resting },
                pressed: { bg: t().surfaceMuted, borderColor: t().borderStrong, scale: reduce() ? 1 : 0.97 },
                animate: reduce() ? { duration: -1, colors: true, pose: true, shadow: true } : { spring: uiarcSpring("snappy"), colors: true, pose: true, shadow: true },
              })}
              onClick={() => {
                if (props.onReset) {
                  props.onReset();
                  return;
                }
                selectedCtrl.sync([]);
                sortCtrl.sync({ column: "", descending: false });
              }}
            >
              <UIArcIcon name="RotateCcw" size={14} />
              <Text style={{ noWrap: true, singleLine: true, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight }}>Reset</Text>
            </ButtonBase>
          </Row>
        )}
      </Show>
    </Column>
  );

  function TreeRow(propsRow: { line: TreeLine }): unknown {
    const line = propsRow.line;
    const item = line.item;
    const key = line.key;
    const isRow = line.kind === "row";
    const ctx: TreeTableCellState = {
      depth: line.depth,
      expanded: () => isExpanded(key),
      hasChildren: () => Boolean(buildModel().expandables[key]),
      loading: () => lazyMap[key]?.phase === "loading",
      loadError: () => lazyMap[key]?.phase === "failed",
    };
    const selectedNow = () => props.selectable === true && selectedIds().includes(key);
    const mixedNow = () => isMixed(key, buildModel());
    const focusedNow = () => focusKey.get() === key;
    const rowStyle = (): StyleSpec => {
      const tk = t();
      const sel = selectedNow();
      const foc = focusedNow();
      let bg = tk.surface;
      let hoverBg = tk.surfaceMuted;
      if (sel) {
        bg = tk.accentSubtle;
        hoverBg = mixOklab(tk.accentSubtle, tk.foreground, 0.04);
      } else if (foc) {
        bg = tk.surfaceMuted;
      }
      return {
        position: "relative",
        direction: "horizontal",
        align: "center",
        minW: 0,
        h: rowHeight(),
        minH: rowHeight(),
        shrink: 0,
        bg,
        fg: tk.foreground,
        hover: { bg: hoverBg },
        animate: rowMotion(),
      };
    };
    const rowClick = isRow
      ? () => {
          focusRow(key);
          focusList();
          if (buildModel().expandables[key]) toggleExpand(key);
          else if (props.onActivate) props.onActivate(item);
        }
      : undefined;
    const firstCellStyle = (col: TreeTableColumn, colIndex: number): StyleSpec => ({
      position: "relative",
      direction: "horizontal",
      align: "center",
      h: "fill",
      shrink: 0,
      pl: leadPad,
      pr: 12,
      gap: 4,
      ...columnStyle(col, colIndex),
    });
    const otherCellStyle = (col: TreeTableColumn, colIndex: number, align: "start" | "center" | "end"): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: align,
      h: "fill",
      shrink: 0,
      px: 12,
      fg: t().textSecondary,
      fontFeatures: align === "end" ? "tnum" : undefined,
      ...columnStyle(col, colIndex),
    });
    const alignOf = (col: TreeTableColumn): "start" | "center" | "end" =>
      col.align === "end" ? "end" : col.align === "center" ? "center" : "start";
    const cellText = (col: TreeTableColumn): string => {
      const v = colValue(col, item);
      return v === undefined || v === null ? "" : String(v);
    };
    return (
      <Row
        role="row"
        label={isRow && props.rowLabel ? rowLabelOf(item, key) : undefined}
        tabStop={false}
        onPointerEnter={isRow ? () => hoverKey.set(key) : undefined}
        onPointerLeave={
          isRow
            ? () => {
                if (hoverKey.get() === key) hoverKey.set("");
              }
            : undefined
        }
        onPointer={
          isRow
            ? (ev: EventPayload) => {
                // The list container owns keyboard focus, as the reference
                // List does; pressing a row focuses the list, not the row.
                if (String(ev.kind || "") === "press") focusList();
              }
            : undefined
        }
        onClick={rowClick}
        style={rowStyle}
      >
        <Show when={() => props.selectable === true}>
          <Row
            role="cell"
            style={(): StyleSpec => ({
              w: checkCol,
              minW: checkCol,
              h: "fill",
              align: "center",
              justify: "center",
              pl: 6,
              shrink: 0,
            })}
          >
            {isRow ? (
              <ButtonBase
                role="button"
                label={props.rowLabel ? "Select " + rowLabelOf(item, key) : "Select row"}
                group
                style={(): StyleSpec => ({
                  w: 32,
                  h: 32,
                  minW: 32,
                  minH: 32,
                  p: 0,
                  align: "center",
                  justify: "center",
                  shrink: 0,
                  borderWidth: 0,
                  bg: "#00000000",
                  cursor: "pointer",
                })}
                onClick={() => {
                  focusRow(key);
                  toggleSelect(key);
                }}
              >
                {checkboxMark(t, reduce, () => selectedNow() || mixedNow(), mixedNow)}
              </ButtonBase>
            ) : null}
          </Row>
        </Show>
        <For each={() => readColumns()} key={(col: TreeTableColumn, i: number) => colId(col, i) + ":" + colTitle(col)}>
          {(col: TreeTableColumn, colIndex: number) => {
            if (colIndex === 0) {
              return (
                <Row role="cell" style={firstCellStyle(col, colIndex)}>
                  {isRow && line.depth > 0
                    ? Array.from({ length: line.depth }).map((_, level) => {
                        const model = buildModel();
                        const branch = activeBranchKey(model);
                        const anc = ancestorAtLevel(model, key, level);
                        const strong = branch !== "" && anc === branch;
                        return (
                          <Box
                            key={"guide-" + level}
                            style={(): StyleSpec => ({
                              position: "absolute",
                              left: leadPad + chevron / 2 + level * indent,
                              top: 0,
                              bottom: 0,
                              w: 1,
                              minW: 1,
                              shrink: 0,
                              bg: strong ? t().borderStrong : t().border,
                            })}
                          />
                        );
                      })
                    : null}
                  {line.kind === "loading" ? (
                    <Row
                      style={(): StyleSpec => ({
                        direction: "horizontal",
                        align: "center",
                        gap: 8,
                        pl: line.depth * indent + chevron + 4,
                        shrink: 0,
                      })}
                    >
                      <UIArcIcon name="LoaderCircle" size={15} tone="muted" />
                      <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true })}>
                        Loading…
                      </Text>
                    </Row>
                  ) : line.kind === "error" ? (
                    <Row
                      style={(): StyleSpec => ({
                        direction: "horizontal",
                        align: "center",
                        gap: 8,
                        pl: line.depth * indent + chevron + 4,
                        shrink: 0,
                      })}
                    >
                      <Text style={(): StyleSpec => ({ fg: t().danger, fontSize: TypeScale.sm, noWrap: true })}>
                        Couldn't load
                      </Text>
                      <ButtonBase
                        role="button"
                        label="Retry"
                        style={(): StyleSpec => {
                          const tk = t();
                          return {
                            direction: "horizontal",
                            align: "center",
                            gap: 5,
                            h: 26,
                            minH: 26,
                            px: 10,
                            py: 0,
                            radius: Radii.pill,
                            shrink: 0,
                            borderWidth: 0,
                            bg: tk.surfaceMuted,
                            fg: tk.foreground,
                            fontSize: TypeScale.xs,
                            fontWeight: TypeScale.labelWeight,
                            cursor: "pointer",
                            hover: { bg: tk.border },
                          };
                        }}
                        onClick={() => retryLoad(line.key, line.item)}
                      >
                        <UIArcIcon name="RotateCw" size={13} />
                        <Text style={{ noWrap: true, fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight }}>
                          Retry
                        </Text>
                      </ButtonBase>
                    </Row>
                  ) : (
                    <>
                      <Box style={{ direction: "horizontal", align: "center", shrink: 0, gap: 0 }}>
                        {line.depth > 0 ? (
                          <Box style={{ w: line.depth * indent, minW: line.depth * indent, shrink: 0 }} />
                        ) : null}
                        <Show
                          when={() => Boolean(buildModel().expandables[key])}
                          fallback={<Box style={{ w: chevron, minW: chevron, h: chevron, minH: chevron, shrink: 0 }} />}
                        >
                          <ButtonBase
                            role="button"
                            label="Toggle expand"
                            style={(): StyleSpec => ({
                              w: chevron,
                              h: chevron,
                              minW: chevron,
                              minH: chevron,
                              p: 0,
                              radius: 8,
                              align: "center",
                              justify: "center",
                              shrink: 0,
                              borderWidth: 0,
                              bg: "#00000000",
                              cursor: "pointer",
                              hover: { bg: t().surfaceMuted },
                              animate: rowMotion(),
                            })}
                            onClick={() => {
                              focusRow(key);
                              toggleExpand(key);
                            }}
                          >
                            <UIArcIcon
                              name="ChevronRight"
                              size={15}
                              tone="muted"
                              style={(): StyleSpec => ({
                                rotate: isExpanded(key) ? 90 : 0,
                                animate: chevronMotion(),
                              })}
                            />
                          </ButtonBase>
                        </Show>
                      </Box>
                      <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0, overflow: "clip" }}>
                        {col.render ? (
                          col.render(item, line.depth, ctx)
                        ) : (
                          <Text
                            style={(): StyleSpec => ({
                              fg: t().foreground,
                              fontSize: TypeScale.sm,
                              fontWeight: line.depth === 0 ? TypeScale.labelWeight : TypeScale.bodyWeight,
                              noWrap: true,
                            })}
                          >
                            {() => cellText(col)}
                          </Text>
                        )}
                      </Row>
                    </>
                  )}
                </Row>
              );
            }
            const align = alignOf(col);
            return (
              <Row role="cell" style={otherCellStyle(col, colIndex, align)}>
                {isRow ? (
                  <Row style={{ direction: "horizontal", align: "center", justify: align, gap: 4, grow: 1, minW: 0, overflow: "clip" }}>
                    {col.render ? (
                      col.render(item, line.depth, ctx)
                    ) : (
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().textSecondary,
                          fontSize: TypeScale.sm,
                          fontFeatures: align === "end" ? "tnum" : undefined,
                          noWrap: true,
                        })}
                      >
                        {() => cellText(col)}
                      </Text>
                    )}
                  </Row>
                ) : null}
              </Row>
            );
          }}
        </For>
        {line.lineIndex > 0 ? (
          <Box
            style={(): StyleSpec => ({
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              h: 1,
              minH: 1,
              bg: t().borderSubtle,
            })}
          />
        ) : null}
      </Row>
    );
  }
}

