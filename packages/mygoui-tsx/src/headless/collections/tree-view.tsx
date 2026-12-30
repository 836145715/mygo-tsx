import { Box, ButtonBase, Column, For, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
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
  rowStyle?: (node: TreeNode, state: TreeViewState) => StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  /** Indent per depth level in DIPs (default 14). */
  indentSize?: number;
  /** Leading padding before the first depth level (default 4). */
  basePadding?: number;
  /** Gap between indicator and label cell (default 2). */
  rowGap?: number;
  /** Draw 1px ancestor guide lines for nested rows. */
  showGuides?: boolean;
  /** Offset of the first guide line from the row start (default 17). */
  guideOffset?: number;
  /** Height of each guide line in DIPs (default row height). */
  guideHeight?: number;
  /** Style for each guide line (background color etc.). */
  guideStyle?: StyleSpec | (() => StyleSpec);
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
 * navigation through G25 focus/consume APIs. Rows are focusable treeitems;
 * Arrow Up/Down moves by visible row, Right expands or enters children,
 * Left collapses or jumps to the parent, Home/End jump, Enter/Space selects.
 */
export function HeadlessTreeView(props: HeadlessTreeViewProps): unknown {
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
  const items = () => asArray<TreeNode>(readReactive<TreeNode[]>(props.items, []));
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
  const refs = new Map<string, RefObject>();
  const refFor = (id: string): RefObject => {
    let r = refs.get(id);
    if (!r) {
      r = createRef();
      refs.set(id, r);
    }
    return r;
  };
  const focusNode = (id: string) => {
    const handle = refFor(id).current;
    if (handle) handle.focus({ preventScroll: true });
  };
  const toggle = (id: string) => {
    const cur = expandedIds();
    expandedCtrl.sync(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const select = (node: TreeNode) => {
    if (node.disabled) return;
    selectedCtrl.sync(node.id);
  };
  const onRowKeyDown = (e: EventPayload, node: TreeNode) => {
    const key = String(e.key || "");
    if (!key) return false;
    const list = visible();
    const index = list.findIndex((entry) => entry.node.id === node.id);
    if (index < 0) return false;
    const move = (from: number, dir: number) => {
      let i = clampNumber(from + dir, 0, list.length - 1);
      while (i >= 0 && i < list.length && list[i].node.disabled) i += dir;
      if (i >= 0 && i < list.length) focusNode(list[i].node.id);
    };
    switch (key) {
      case "down":
        move(index, 1);
        return true;
      case "up":
        move(index, -1);
        return true;
      case "home":
        move(-1, 1);
        return true;
      case "end":
        move(list.length, -1);
        return true;
      case "right": {
        if (node.disabled) return true;
        const entry = list[index];
        if (entry.hasChildren && !isExpanded(node.id)) {
          toggle(node.id);
        } else if (entry.hasChildren) {
          const next = list[index + 1];
          if (next && next.parentId === node.id && !next.node.disabled) focusNode(next.node.id);
        }
        return true;
      }
      case "left": {
        if (node.disabled) return true;
        if (isExpanded(node.id)) {
          toggle(node.id);
        } else {
          const parentId = list[index].parentId;
          if (parentId) focusNode(parentId);
        }
        return true;
      }
      case "enter":
      case "space":
        select(node);
        return true;
      default:
        return false;
    }
  };
  return (
    <Column
      role="tree"
      label={props.label}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={visible} key={(entry: VisibleNode) => entry.node.id}>
        {(entry: VisibleNode) => {
          const node = entry.node;
          const state: TreeViewState = {
            depth: () => entry.depth,
            expanded: () => isExpanded(node.id),
            selected: () => selectedId() === node.id,
            toggle: () => toggle(node.id),
            select: () => select(node),
          };
          return (
            <Row
              style={() => ({
                position: "relative",
                direction: "horizontal",
                align: "center",
                w: "fill",
                minW: 0,
                gap: props.rowGap === undefined ? 2 : props.rowGap,
                pl:
                  (props.basePadding === undefined ? 4 : props.basePadding) +
                  entry.depth * (props.indentSize === undefined ? 14 : props.indentSize),
                ...resolveStyle(props.contentStyle),
              })}
            >
              {props.showGuides
                ? Array.from({ length: entry.depth }).map((_, level) => (
                    <Box
                      key={"guide-" + level}
                      style={() => ({
                        position: "absolute",
                        left:
                          (props.guideOffset === undefined ? 17 : props.guideOffset) +
                          level * (props.indentSize === undefined ? 14 : props.indentSize),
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
              {entry.hasChildren ? (
                <ButtonBase
                  label={() => (isExpanded(node.id) ? "Collapse " : "Expand ") + (strOf(node.label) || node.id)}
                  disabled={node.disabled}
                  style={props.indicatorStyle}
                  onClick={() => {
                    if (!node.disabled) toggle(node.id);
                  }}
                >
                  {props.renderIndicator ? (
                    props.renderIndicator(state, () => entry.hasChildren)
                  ) : (
                    <Text style={props.indicatorStyle}>{() => (isExpanded(node.id) ? "▾" : "▸")}</Text>
                  )}
                </ButtonBase>
              ) : (
                <Box style={props.indicatorStyle} />
              )}
              <Box
                role="treeitem"
                label={node.label}
                focusable={!node.disabled}
                ref={refFor(node.id)}
                accessExpanded={entry.hasChildren ? () => isExpanded(node.id) : undefined}
                accessSelected={() => selectedId() === node.id}
                onClick={() => select(node)}
                onKeyDown={(e: EventPayload) => onRowKeyDown(e, node)}
                style={() => ({
                  direction: "horizontal",
                  align: "center",
                  gap: 4,
                  w: "fill",
                  minW: 0,
                  minH: 30,
                  h: 30,
                  shrink: 0,
                  ...resolveStyle(props.rowStyle?.(node, state)),
                })}
              >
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
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
