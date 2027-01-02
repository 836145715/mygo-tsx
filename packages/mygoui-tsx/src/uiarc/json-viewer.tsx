import { Box, Column, For, Row, ScrollView, Show, Text, effect, memo, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { createVirtualScroll } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcAlert } from "./alert";
import { UIArcBadge } from "./badge";
import { UIArcIcon } from "./icons";
import {
  buildJsonDocument,
  collectAllBranches,
  collectBranchesToDepth,
  computeJsonVisibleState,
  isJsonAncestor,
  jsonCopyPayload,
  jsonNodeTypeName,
  jsonValueColor,
  searchJsonDocument,
  type JsonNode,
  type JsonSearchResult,
  type JsonVisibleState,
} from "./json-parse";
import { uiarcTheme } from "./styles";
import {
  VIEWER_ICONS,
  ViewerCopyButton,
  ViewerHighlightedText,
  ViewerIconButton,
  ViewerSearchInput,
  viewerInputMotion,
  viewerPanelStyle,
  viewerSnappyMotion,
} from "./viewers-parts";

export interface UIArcJsonViewerProps {
  data?: Reactive<unknown>;
  json?: Reactive<string>;
  label?: Reactive<string>;
  rootName?: Reactive<string>;
  defaultExpandDepth?: number;
  collapsed?: boolean;
  hideToolbar?: boolean;
  hideSearch?: boolean;
  hidePathBar?: boolean;
  maxHeight?: number;
  query?: Reactive<string>;
  onCopy?: (kind: string, path: string, text: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const EMPTY_SEARCH: JsonSearchResult = {
  needle: "",
  ancestors: new Set<string>(),
  matches: [],
};

const EMPTY_VISIBLE: JsonVisibleState = {
  rows: [],
  openByPath: new Map<string, boolean>(),
  rowIndexByPath: new Map<string, number>(),
};

function findJsonNode(node: JsonNode | null, path: string): JsonNode | null {
  if (!node) return null;
  if (node.path === path) return node;
  for (const child of node.children) {
    const hit = findJsonNode(child, path);
    if (hit) return hit;
  }
  return null;
}

/** Collapsible, searchable JSON tree with path bar, copy actions and keyboard nav. */
export function UIArcJsonViewer(props: UIArcJsonViewerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const input = (): unknown => {
    if (props.json !== undefined) return strOf(props.json);
    return readReactive<unknown>(props.data, null);
  };
  const rootName = () => strOf(props.rootName) || "root";
  const doc = memo(() => buildJsonDocument(input(), rootName()));
  const rootNode = (): JsonNode | null => {
    const d = doc();
    return d.ok ? d.root : null;
  };

  const expandDepth = () => {
    if (props.collapsed) return 0;
    const raw = props.defaultExpandDepth === undefined ? 0 : props.defaultExpandDepth;
    return raw === 0 ? 1 : raw;
  };

  const initialExpanded = () => {
    const out = new Set<string>();
    collectBranchesToDepth(rootNode(), expandDepth(), out);
    return out;
  };

  const expanded = signal<Set<string>>(initialExpanded());
  const closedWhileSearching = signal<Set<string>>(new Set<string>());
  const activeMatchIdx = signal(0);
  const selectedPath = signal(rootNode() ? rootNode()!.path : rootName());
  const focusedRowPath = signal("");
  const scroll = createVirtualScroll({});
  const ROW_HEIGHT = 30;
  const maxHeight = () => (props.maxHeight && props.maxHeight > 0 ? props.maxHeight : 340);
  const measuredViewport = () => Math.max(1, maxHeight() - 12);
  const rowCount = () => visible().rows.length;
  const maxOffset = () => Math.max(0, rowCount() * ROW_HEIGHT - measuredViewport());
  const effectiveOffset = () => Math.min(Math.max(0, scroll.offset()), maxOffset());
  const visibleWindow = (): { rows: { node: JsonNode; open: boolean }[]; start: number; end: number } => {
    const rows = visible().rows;
    if (rows.length === 0) return { rows: [], start: 0, end: 0 };
    const offset = effectiveOffset();
    const vh = measuredViewport();
    let start = Math.floor(offset / ROW_HEIGHT);
    let end = Math.floor((offset + vh - 1) / ROW_HEIGHT) + 1;
    start = Math.max(0, Math.min(rows.length, start - 2));
    end = Math.max(start, Math.min(rows.length, end + 2));
    return { rows: rows.slice(start, end), start, end };
  };
  const topHeight = () => {
    const w = visibleWindow();
    return w.rows.length === 0 ? 0 : w.start * ROW_HEIGHT;
  };
  const bottomHeight = () => {
    const w = visibleWindow();
    if (w.rows.length === 0) return 0;
    return Math.max(0, rowCount() * ROW_HEIGHT - w.end * ROW_HEIGHT);
  };
  const ensureRowVisible = (index: number) => {
    if (index < 0) return;
    const top = index * ROW_HEIGHT;
    const bottom = top + ROW_HEIGHT;
    const offset = effectiveOffset();
    const vh = measuredViewport();
    if (top < offset) scroll.setOffset(top);
    else if (bottom > offset + vh) scroll.setOffset(bottom - vh);
  };

  let querySig: Signal<string>;
  if (props.query !== undefined && isSignalLike<string>(props.query)) {
    querySig = props.query;
  } else if (typeof props.query === "function") {
    const external = props.query as () => string;
    querySig = signal(strOf(external));
    effect(() => {
      querySig.set(strOf(external));
    });
  } else {
    querySig = signal(typeof props.query === "string" ? props.query : "");
  }
  const queryRead = () => querySig.get();
  let lastQuery = queryRead();
  effect(() => {
    const q = queryRead();
    if (q !== lastQuery) {
      lastQuery = q;
      closedWhileSearching.set(new Set<string>());
      activeMatchIdx.set(0);
    }
  });

  const search = memo<JsonSearchResult>(() => {
    const root = rootNode();
    if (!root) return EMPTY_SEARCH;
    return searchJsonDocument(root, queryRead());
  });

  const visible = memo<JsonVisibleState>(() => {
    const root = rootNode();
    if (!root) return EMPTY_VISIBLE;
    return computeJsonVisibleState(
      root,
      expanded.get(),
      search(),
      closedWhileSearching.get()
    );
  });

  // Keep row descriptors stable across visible-window updates so keyed rows
  // stay mounted and native pose transitions (chevron rotation) can animate.
  interface JsonRowView {
    node: JsonNode;
    open: Signal<boolean>;
  }
  const rowViews = new Map<string, JsonRowView>();
  const stableWindowRows = (): JsonRowView[] => {
    const raw = visibleWindow().rows;
    const seen = new Set<string>();
    const out: JsonRowView[] = [];
    for (const r of raw) {
      const path = r.node.path;
      seen.add(path);
      let view = rowViews.get(path);
      if (!view || view.node !== r.node) {
        view = { node: r.node, open: signal(r.open) };
        rowViews.set(path, view);
      } else if (view.open.get() !== r.open) {
        view.open.set(r.open);
      }
      out.push(view);
    }
    for (const key of Array.from(rowViews.keys())) {
      if (!seen.has(key)) rowViews.delete(key);
    }
    return out;
  };

  const selectedNode = () => findJsonNode(rootNode(), selectedPath.get()) || rootNode();

  const togglePath = (node: JsonNode) => {
    selectedPath.set(node.path);
    if (node.kind !== "object" && node.kind !== "array") return;
    const currentlyOpen = visible().openByPath.get(node.path) === true;
    const nextExp = new Set(expanded.get());
    if (currentlyOpen) nextExp.delete(node.path);
    else nextExp.add(node.path);
    expanded.set(nextExp);
    const sr = search();
    if (sr.needle !== "" && sr.ancestors.has(node.path)) {
      const nextClosed = new Set(closedWhileSearching.get());
      if (currentlyOpen) nextClosed.add(node.path);
      else nextClosed.delete(node.path);
      closedWhileSearching.set(nextClosed);
    }
  };

  const jumpToMatch = (delta: number) => {
    const sr = search();
    const n = sr.matches.length;
    if (n === 0) return;
    const next = (((activeMatchIdx.get() + delta) % n) + n) % n;
    activeMatchIdx.set(next);
    const node = sr.matches[next];
    selectedPath.set(node.path);
    const closed = closedWhileSearching.get();
    if (closed.size > 0) {
      const nextClosed = new Set(closed);
      let changed = false;
      for (const p of Array.from(nextClosed)) {
        if (isJsonAncestor(p, node.path) && p !== node.path) {
          nextClosed.delete(p);
          changed = true;
        }
      }
      if (changed) closedWhileSearching.set(nextClosed);
    }
    const rows = visible().rows;
    const idx = rows.findIndex((r) => r.node.path === node.path);
    if (idx >= 0) {
      // Reference List.ScrollTo(row, Center) centers the row and clamps to the
      // end of the scrollable range without a glide.
      const target = Math.min(
        maxOffset(),
        Math.max(0, idx * ROW_HEIGHT - (measuredViewport() - ROW_HEIGHT) / 2)
      );
      scroll.setOffset(target);
    }
  };

  const onKeyDown = (e: EventPayload): boolean | void => {
    const key = String(e.key || "");
    const rows = visible().rows;
    if (rows.length === 0) return false;
    if (key === "down" || key === "up") {
      let idx = rows.findIndex((r) => r.node.path === selectedPath.get());
      if (idx < 0) idx = 0;
      const next = key === "down" ? Math.min(rows.length - 1, idx + 1) : Math.max(0, idx - 1);
      selectedPath.set(rows[next].node.path);
      ensureRowVisible(next);
      return true;
    }
    if (key === "enter") {
      const row = rows.find((r) => r.node.path === selectedPath.get());
      if (row) togglePath(row.node);
      return true;
    }
    return false;
  };

  const hideToolbar = Boolean(props.hideToolbar);
  const hideSearch = Boolean(props.hideSearch);
  const hidePathBar = Boolean(props.hidePathBar);
  const label = () => strOf(props.label) || "JSON viewer";

  const rootStyle = mergeStyle(
    (): StyleSpec => viewerPanelStyle(t()),
    props.style
  );

  const toolbarStyle = (): StyleSpec => {
    const tk = t();
    return {
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      minH: 46,
      px: 10,
      py: 7,
      gap: 4,
      shrink: 0,
      borderWidth: 0,
      bg: tk.surface,
    };
  };

  const rowStyle = (): StyleSpec => {
    const tk = t();
    const red = reduce();
    return {
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      h: 30,
      minH: 30,
      px: 10,
      py: 0,
      gap: 8,
      radius: 10,
      shrink: 0,
      bg: "#00000000",
      cursor: "pointer",
      hover: { bg: tk.surfaceMuted },
      animate: viewerInputMotion(red),
    };
  };

  const rowBody = (node: JsonNode, open: Signal<boolean>) => {
    const branch = node.kind === "object" || node.kind === "array";
    const query = search().needle ? queryRead() : "";
    return (
      <Row
        key={node.path}
        role="listitem"
        group
        tabStop={false}
        keepFocus
        style={rowStyle}
        onClick={() => togglePath(node)}
        onFocusChange={(e) => {
          if (e.value) focusedRowPath.set(node.path);
          else if (focusedRowPath.get() === node.path) focusedRowPath.set("");
        }}
        onKeyDown={(e) => (focusedRowPath.get() === node.path ? onKeyDown(e) : undefined)}
      >
        <Show when={() => node.level > 0}>
          <Box style={{ w: node.level * 16, shrink: 0 }} />
        </Show>
        {branch ? (
          <UIArcIcon
            svg={VIEWER_ICONS.ChevronRight}
            size={13}
            style={(): StyleSpec => ({
              fg: t().textMuted,
              shrink: 0,
              rotate: open.get() ? 90 : 0,
              animate: viewerSnappyMotion(reduce()),
            })}
          />
        ) : (
          <Box style={{ w: 13, shrink: 0 }} />
        )}
        {node.index >= 0 ? (
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontFamily: "monospace",
              fontSize: 13,
              fontFeatures: "tnum",
              noWrap: true,
              shrink: 0,
            })}
          >
            {"[" + String(node.index) + "]"}
          </Text>
        ) : node.key !== "" ? (
          <ViewerHighlightedText
            text={node.key}
            query={query}
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontFamily: "monospace",
              fontSize: 13,
              fontWeight: TypeScale.labelWeight,
              noWrap: true,
              maxW: 220,
            })}
          />
        ) : null}
        <Text
          style={(): StyleSpec => ({
            fg: t().textMuted,
            fontFamily: "monospace",
            fontSize: 13,
            ml: -4,
            noWrap: true,
            shrink: 0,
          })}
        >
          {":"}
        </Text>
        {branch ? (
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: TypeScale.xs,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {node.displayValue}
          </Text>
        ) : (
          <ViewerHighlightedText
            text={node.displayValue}
            query={query}
            style={(): StyleSpec => ({
              fg: jsonValueColor(node.kind, t()),
              fontFamily: "monospace",
              fontSize: 13,
              noWrap: true,
              minW: 0,
            })}
          />
        )}
        <Box style={{ grow: 1 }} />
        <ViewerCopyButton
          text={() => jsonCopyPayload(node)}
          label={"Copy value of " + node.path}
          variant="icon"
          size={24}
          radius={7}
          iconSize={12}
          onCopy={(text) => {
            if (props.onCopy) props.onCopy("value", node.path, text);
          }}
          style={(): StyleSpec => ({
            opacity: 0,
            groupHover: { opacity: 1 },
            focused: { opacity: 1 },
          })}
        />
      </Row>
    );
  };

  const viewer = (
    <Column role="group" label={label} style={rootStyle}>
      <Show when={!hideToolbar}>
        <Row style={toolbarStyle}>
          {hideSearch ? (
            <Box style={{ grow: 1 }} />
          ) : (
            <ViewerSearchInput
              value={querySig}
              label="Search JSON"
              placeholder="Search keys or values..."
              height={32}
              radius={10}
              clearLabel="Clear"
              style={() => ({ grow: 1, minW: 0, w: "auto" })}
              onEnter={(shift) => jumpToMatch(shift ? -1 : 1)}
            />
          )}
          <Show when={() => search().needle !== ""}>
            <Text
              style={(): StyleSpec => ({
                fg: t().textMuted,
                fontSize: TypeScale.xs,
                fontFeatures: "tnum",
                noWrap: true,
                px: 4,
                shrink: 0,
              })}
            >
              {() => {
                const sr = search();
                const n = sr.matches.length;
                if (n === 0) return "0/0";
                let idx = activeMatchIdx.get();
                if (idx >= n) idx = 0;
                return String(idx + 1) + "/" + String(n);
              }}
            </Text>
            <ViewerIconButton
              label="Previous match"
              icon="ChevronUp"
              size={32}
              radius={10}
              disabled={() => search().matches.length === 0}
              onClick={() => jumpToMatch(-1)}
            />
            <ViewerIconButton
              label="Next match"
              icon="ChevronDown"
              size={32}
              radius={10}
              disabled={() => search().matches.length === 0}
              onClick={() => jumpToMatch(1)}
            />
          </Show>
          <ViewerIconButton
            label="Expand all"
            icon="ChevronsUpDown"
            size={32}
            radius={10}
            onClick={() => {
              const all = new Set<string>();
              collectAllBranches(rootNode(), all);
              expanded.set(all);
              closedWhileSearching.set(new Set<string>());
            }}
          />
          <ViewerIconButton
            label="Collapse all"
            icon="ChevronsDownUp"
            size={32}
            radius={10}
            onClick={() => {
              expanded.set(new Set<string>());
              const sr = search();
              if (sr.ancestors.size > 0) {
                closedWhileSearching.set(new Set(sr.ancestors));
              }
            }}
          />
          <ViewerCopyButton
            text={() => jsonCopyPayload(rootNode())}
            label="Copy JSON"
            variant="icon"
            size={32}
            radius={10}
            iconSize={16}
            onCopy={(text) => {
              if (props.onCopy) props.onCopy("value", rootName(), text);
            }}
          />
        </Row>
      </Show>
      <Show when={!hideToolbar}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
      </Show>
      <ScrollView
        {...scroll.scrollProps()}
        role="list"
        label="JSON tree"
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          h: maxHeight(),
          p: 6,
          gap: 0,
          bg: t().surface,
          overflow: "scroll",
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 0 }}>
          <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
          <For
            each={stableWindowRows}
            key={(row: JsonRowView) => row.node.path}
          >
            {(row: JsonRowView) => rowBody(row.node, row.open)}
          </For>
          <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
        </Column>
      </ScrollView>
      <Show when={!hidePathBar}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
        <Row
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            w: "fill",
            minW: 0,
            py: 6,
            pr: 8,
            pl: 14,
            gap: 8,
            shrink: 0,
          })}
        >
          <Text
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontFamily: "monospace",
              fontSize: TypeScale.xs,
              noWrap: true,
              grow: 1,
              minW: 0,
            })}
          >
            {() => (selectedNode() ? selectedNode()!.path : rootName())}
          </Text>
          <UIArcBadge size="small" tone="neutral">
            {() => (selectedNode() ? jsonNodeTypeName(selectedNode()!.kind) : "null")}
          </UIArcBadge>
          <ViewerCopyButton
            text={() => (selectedNode() ? selectedNode()!.path : rootName())}
            label="Copy path"
            variant="icon"
            size={26}
            radius={8}
            iconSize={16}
            onCopy={(text) => {
              if (props.onCopy) props.onCopy("path", text, text);
            }}
          />
        </Row>
      </Show>
    </Column>
  );

  return (
    <Column style={{ w: "fill", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
      <Show
        when={() => doc().ok}
        fallback={
          <UIArcAlert
            tone="danger"
            title="Invalid JSON"
            description={() => {
              const d = doc();
              return d.ok ? "" : d.error;
            }}
          />
        }
      >
        {viewer}
      </Show>
    </Column>
  );
}
