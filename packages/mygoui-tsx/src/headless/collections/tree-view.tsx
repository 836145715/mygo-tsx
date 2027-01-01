import { Box, Column, For, ScrollView, Text, createRef, signal } from "@mygo-tsx/core";
import type {
  EventPayload,
  NodeHandle,
  Reactive,
  RefObject,
  ScrollFadeSpec,
  StyleSpec,
} from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { createVirtualScroll } from "../../shared/scroll-window";
import { asArray, asStringArray, clampNumber, resolveStyle } from "./utils";

export interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
  disabled?: boolean;
  [key: string]: unknown;
}

export interface TreeViewState {
  depth: () => number;
  expanded: () => boolean;
  selected: () => boolean;
  toggle: () => void;
  select: () => void;
}

export interface HeadlessTreeViewProps {
  items: Reactive<TreeNode[]>;
  expanded?: Reactive<string[]>;
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelectionChange?: (id: string) => void;
  label?: Reactive<string>;
  renderNode?: (node: TreeNode, state: TreeViewState) => unknown;
  renderIndicator?: (state: TreeViewState, hasChildren: () => boolean) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  viewportStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: (node: TreeNode, state: TreeViewState) => StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  /** Indent per depth level in DIPs (default 14). */
  indentSize?: number;
  /** Leading padding before the first depth level (default 4). */
  basePadding?: number;
  /** Gap between prefix and label cell (default 2). */
  rowGap?: number;
  /** Draw 1px ancestor guide lines for nested rows. */
  showGuides?: boolean;
  /** Offset of the first guide line from the row start (default 17). */
  guideOffset?: number;
  /** Height of each guide line in DIPs (default row height). */
  guideHeight?: number;
  /** Style for each guide line (background color etc.). */
  guideStyle?: StyleSpec | (() => StyleSpec);
  /** Fixed row height in DIPs (default 30). */
  rowHeight?: number;
  /** Visible viewport height in DIPs; defaults to the styled container height. */
  viewportHeight?: number;
  /** Extra rows rendered above and below the viewport (default 2). */
  overscan?: number;
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  followEnd?: Reactive<boolean>;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface VisibleNode {
  node: TreeNode;
  depth: number;
  parentId: string;
  hasChildren: boolean;
}

function flattenVisible(
  items: TreeNode[],
  expanded: string[],
  parentId = "",
  depth = 0,
  out: VisibleNode[] = []
): VisibleNode[] {
  for (const node of items) {
    const children = Array.isArray(node.children) ? node.children : [];
    const hasChildren = children.length > 0;
    out.push({ node, depth, parentId, hasChildren });
    if (hasChildren && expanded.includes(node.id)) {
      flattenVisible(children, expanded, node.id, depth + 1, out);
    }
  }
  return out;
}

/**
 * Nested tree with expand/collapse, single selection and full keyboard
 * navigation. Rows render through a windowed native ScrollView so wheel,
 * keyboard, controlled offset, scrollTo and FollowEnd stay in sync for large
 * trees while keeping G25 focus/consume keyboard semantics.
 */
export function HeadlessTreeView(props: HeadlessTreeViewProps): unknown {
  const scroll = createVirtualScroll({
    scrollOffset: props.scrollOffset,
    defaultScrollOffset: props.defaultScrollOffset,
    onScrollOffsetChange: props.onScrollOffsetChange,
    followEnd: props.followEnd,
  });
  const expandedCtrl = useValueControl<string[]>({
    value: props.expanded,
    defaultValue: props.defaultExpanded ?? [],
    onChange: props.onExpandedChange,
    normalize: asStringArray,
  });
  const selectedCtrl = useStringControl({
    value: props.selected,
    defaultValue: props.defaultSelected ?? "",
    onChange: props.onSelectionChange,
  });
  const rootRef = createRef();
  const refsVersion = signal(0);
  const items = () => asArray<TreeNode>(readReactive<TreeNode[]>(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const rowHeight = () => Math.max(1, Number(props.rowHeight ?? 30) || 30);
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
    return h > 12 ? Math.max(1, h - 12) : 240;
  };
  const measuredViewport = () => Math.max(1, scroll.viewportHeight(viewportHeight()));
  const overscan = () => Math.max(0, Math.floor(Number(props.overscan ?? 2) || 0));
  const expandedIds = () => asStringArray(expandedCtrl.read());
  const selectedId = () => selectedCtrl.read();
  const isExpanded = (id: string) => expandedIds().includes(id);
  const entryCache = new Map<string, VisibleNode>();
  const visible = (): VisibleNode[] => {
    const next = flattenVisible(items(), expandedIds());
    const out: VisibleNode[] = [];
    for (const entry of next) {
      const id = entry.node.id;
      const cached = entryCache.get(id);
      if (
        cached &&
        cached.node === entry.node &&
        cached.depth === entry.depth &&
        cached.parentId === entry.parentId &&
        cached.hasChildren === entry.hasChildren
      ) {
        out.push(cached);
      } else {
        entryCache.set(id, entry);
        out.push(entry);
      }
    }
    return out;
  };
  const maxOffset = (): number => Math.max(0, visible().length * rowHeight() - measuredViewport());
  const effectiveOffset = (): number => clampNumber(scroll.offset(), 0, maxOffset());
  const visibleWindow = (): { rows: VisibleNode[]; start: number; end: number } => {
    const rows = visible();
    if (rows.length === 0) return { rows: [], start: 0, end: 0 };
    const offset = effectiveOffset();
    const vh = measuredViewport();
    const rh = rowHeight();
    let start = Math.floor(offset / rh);
    let end = Math.floor((offset + vh - 1) / rh) + 1;
    const os = overscan();
    start = clampNumber(start - os, 0, rows.length);
    end = clampNumber(end + os, start, rows.length);
    return { rows: rows.slice(start, end), start, end };
  };
  const topHeight = (): number => {
    const w = visibleWindow();
    return w.rows.length === 0 ? 0 : w.start * rowHeight();
  };
  const bottomHeight = (): number => {
    const w = visibleWindow();
    if (w.rows.length === 0) return 0;
    return Math.max(0, visible().length * rowHeight() - w.end * rowHeight());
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
  const refs = new Map<string, RefObject<NodeHandle>>();
  const refFor = (id: string): RefObject<NodeHandle> => {
    let r = refs.get(id);
    if (!r) {
      r = createRef<NodeHandle>();
      refs.set(id, r);
    }
    return r;
  };
  const rowRefCallback = (id: string) => (handle: NodeHandle | null) => {
    const ref = refFor(id);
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
    const id = selectedId();
    if (!id) return null;
    return refFor(id).current;
  };
  const toggle = (id: string) => {
    const cur = expandedIds();
    expandedCtrl.sync(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const select = (node: TreeNode) => {
    if (node.disabled) return;
    selectedCtrl.sync(node.id);
  };
  const focusAndSelect = (node: TreeNode) => {
    if (node.disabled) return;
    select(node);
    focusRoot();
  };
  const onRowKeyDown = (e: EventPayload, node: TreeNode): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    if (disabled() || node.disabled) return false;
    const list = visible();
    const index = list.findIndex((entry) => entry.node.id === node.id);
    if (index < 0) return false;
    const move = (from: number, dir: number) => {
      let i = clampNumber(from + dir, 0, list.length - 1);
      while (i >= 0 && i < list.length && list[i].node.disabled) i += dir;
      if (i >= 0 && i < list.length) {
        ensureRowVisible(i);
        focusAndSelect(list[i].node);
      }
    };
    switch (key) {
      case "down":
        select(node);
        move(index, 1);
        return true;
      case "up":
        select(node);
        move(index, -1);
        return true;
      case "home":
        move(-1, 1);
        return true;
      case "end":
        move(list.length, -1);
        return true;
      case "right": {
        select(node);
        const entry = list[index];
        if (entry.hasChildren && !isExpanded(node.id)) {
          toggle(node.id);
        } else if (entry.hasChildren) {
          const next = list[index + 1];
          if (next && next.parentId === node.id && !next.node.disabled) {
            ensureRowVisible(index + 1);
            focusAndSelect(next.node);
          }
        }
        return true;
      }
      case "left": {
        select(node);
        if (isExpanded(node.id)) {
          toggle(node.id);
        } else {
          const parentId = list[index].parentId;
          if (parentId) {
            const pidx = list.findIndex((entry) => entry.node.id === parentId);
            ensureRowVisible(pidx);
            focusAndSelect(list[pidx].node);
          }
        }
        return true;
      }
      case "enter":
      case "space":
        select(node);
        focusRoot();
        return true;
      default:
        return false;
    }
  };
  const onRootKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    if (!key) return false;
    if (disabled()) return false;
    const list = visible();
    if (list.length === 0) return false;
    const cur = selectedId();
    let idx = list.findIndex((entry) => entry.node.id === cur);
    if (idx < 0) idx = 0;
    const target = list[idx].node;
    if (key === "down" || key === "up" || key === "home" || key === "end") {
      const nextIdx =
        key === "home" ? 0 : key === "end" ? list.length - 1 : clampNumber(idx + (key === "down" ? 1 : -1), 0, list.length - 1);
      ensureRowVisible(nextIdx);
      focusAndSelect(list[nextIdx].node);
      return true;
    }
    return onRowKeyDown(e, target);
  };
  return (
    <Column
      ref={rootRef}
      role="tree"
      label={props.label}
      focusable
      activeDescendant={activeDescendant}
      onKeyDown={onRootKeyDown}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <ScrollView
        {...scroll.scrollProps()}
        role="none"
        label={() => strOf(props.label) || "Tree"}
        keepScrollbars={false}
        fadeEdges={props.fadeEdges}
        style={() => {
          const fixed = styleHeight() > 0;
          return {
            w: "fill",
            minW: 0,
            minH: 0,
            overflow: "scroll",
            ...(fixed ? { h: "fill", grow: 1 } : { h: viewportHeight(), shrink: 0 }),
            ...resolveStyle(props.viewportStyle),
          };
        }}
      >
        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
          <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
          <For each={() => visibleWindow().rows} key={(entry: VisibleNode) => entry.node.id}>
            {(entry: VisibleNode) => {
              const node = entry.node;
              const state: TreeViewState = {
                depth: () => entry.depth,
                expanded: () => isExpanded(node.id),
                selected: () => selectedId() === node.id,
                toggle: () => toggle(node.id),
                select: () => select(node),
              };
              const indent = props.indentSize === undefined ? 14 : props.indentSize;
              const leadingWidth =
                (props.basePadding === undefined ? 4 : props.basePadding) + entry.depth * indent;
              const rh = rowHeight();
              return (
                <Box
                  style={() => ({
                    w: "fill",
                    minW: 0,
                    h: rh,
                    minH: rh,
                    shrink: 0,
                    animate: { spring: "smooth", position: true },
                  })}
                >
                  <Box
                    role="treeitem"
                    label={node.label}
                    focusable
                    tabStop={false}
                    ref={rowRefCallback(node.id)}
                    accessExpanded={entry.hasChildren ? () => isExpanded(node.id) : undefined}
                    accessSelected={() => selectedId() === node.id}
                    onFocusChange={(e: EventPayload) => {
                      if (e.value === true) focusAndSelect(node);
                    }}
                    onPress={(e: EventPayload) => {
                      if (e.value === true) focusAndSelect(node);
                    }}
                    onClick={() => focusAndSelect(node)}
                    onKeyDown={(e: EventPayload) => onRowKeyDown(e, node)}
                    style={() => ({
                      position: "relative",
                      direction: "horizontal",
                      align: "center",
                      w: "fill",
                      minW: 0,
                      h: rh,
                      minH: rh,
                      shrink: 0,
                      focusRing: false,
                      gap: props.rowGap === undefined ? 2 : props.rowGap,
                      ...resolveStyle(props.contentStyle),
                      ...resolveStyle(props.rowStyle?.(node, state)),
                    })}
                  >
                    {props.showGuides
                      ? Array.from({ length: entry.depth }).map((_, level) => (
                          <Box
                            key={"guide-" + level}
                            role="none"
                            style={() => ({
                              position: "absolute",
                              left:
                                (props.guideOffset === undefined ? 17 : props.guideOffset) +
                                level * indent,
                              top: 0,
                              w: 1,
                              minW: 1,
                              h: props.guideHeight === undefined ? "fill" : props.guideHeight,
                              shrink: 0,
                              bg: "#00000000",
                              ...resolveStyle(props.guideStyle),
                            })}
                          />
                        ))
                      : null}
                    <Box
                      role="none"
                      style={() => ({
                        direction: "horizontal",
                        align: "center",
                        shrink: 0,
                        gap: 0,
                      })}
                    >
                      {leadingWidth > 0 ? (
                        <Box
                          role="none"
                          style={() => ({
                            w: leadingWidth,
                            minW: leadingWidth,
                            shrink: 0,
                          })}
                        />
                      ) : null}
                      {entry.hasChildren ? (
                        <Box
                          role="none"
                          onClick={() => {
                            if (!node.disabled) toggle(node.id);
                          }}
                          style={props.indicatorStyle}
                        >
                          {props.renderIndicator ? (
                            props.renderIndicator(state, () => entry.hasChildren)
                          ) : (
                            <Text style={props.indicatorStyle}>{() => (isExpanded(node.id) ? "▾" : "▸")}</Text>
                          )}
                        </Box>
                      ) : (
                        <Box role="none" style={props.indicatorStyle} />
                      )}
                    </Box>
                    {props.renderNode ? (
                      props.renderNode(node, state)
                    ) : (
                      <Text
                        style={() => ({
                          noWrap: true,
                          grow: 1,
                          minW: 0,
                          ...resolveStyle(props.labelStyle),
                        })}
                      >
                        {node.label}
                      </Text>
                    )}
                  </Box>
                </Box>
              );
            }}
          </For>
          <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
        </Column>
      </ScrollView>
    </Column>
  );
}
