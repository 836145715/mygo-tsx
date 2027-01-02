import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, memo } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { createVirtualScroll, type ScrollMetricsLike } from "../shared/scroll-window";
import { mergeStyle } from "../shared/style";
import { TypeScale, alpha } from "../theme";
import { UIArcBadge } from "./badge";
import { UIArcEmptyState } from "./empty-state";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";
import {
  VIEWER_ICONS,
  ViewerCopyButton,
  ViewerHighlightedText,
  ViewerIconButton,
  ViewerSearchInput,
  viewerInputMotion,
  viewerPanelStyle,
  viewerSignal,
} from "./viewers-parts";

export interface UIArcLogEntry {
  id?: string;
  timestamp?: string;
  /** Legacy alias for timestamp. */
  time?: string;
  /** 0 Debug, 1 Info, 2 Warn, 3 Error, or a level name. */
  level?: number | string;
  message: string;
}

export interface UIArcLogViewerProps {
  entries?: Reactive<UIArcLogEntry[]>;
  /** Legacy alias for entries. */
  lines?: Reactive<UIArcLogEntry[]>;
  label?: Reactive<string>;
  /** Legacy header title (ignored; the reference LogViewer has no header). */
  title?: Reactive<string>;
  maxHeight?: number;
  follow?: Reactive<boolean>;
  levelFilter?: Reactive<number>;
  query?: Reactive<string>;
  hideToolbar?: boolean;
  onClear?: () => void;
  onCopy?: (text: string) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface IndexedLogEntry {
  index: number;
  key: string;
  timestamp: string;
  level: number;
  message: string;
}

const LEVEL_NAMES = ["DEBUG", "INFO", "WARN", "ERROR"];

function normalizeLevel(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const n = Math.trunc(raw);
    return Math.max(0, Math.min(3, n));
  }
  const text = String(raw === undefined || raw === null ? "info" : raw).toLowerCase();
  if (text === "debug") return 0;
  if (text === "warn" || text === "warning") return 2;
  if (text === "error" || text === "fatal") return 3;
  return 1;
}

function levelName(level: number): string {
  return LEVEL_NAMES[Math.max(0, Math.min(3, level))] || "INFO";
}

function levelTone(level: number): "neutral" | "info" | "warning" | "danger" {
  if (level === 0) return "neutral";
  if (level === 2) return "warning";
  if (level === 3) return "danger";
  return "info";
}

function normalizeEntries(raw: unknown): UIArcLogEntry[] {
  return Array.isArray(raw) ? (raw as UIArcLogEntry[]) : [];
}

/** Virtualized-style log stream with level pills, search, Follow and copy/clear. */
export function UIArcLogViewer(props: UIArcLogViewerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const source = (): UIArcLogEntry[] =>
    normalizeEntries(readReactive<UIArcLogEntry[]>(props.entries ?? props.lines, []));
  const maxHeight = () => (props.maxHeight && props.maxHeight > 0 ? props.maxHeight : 300);
  const hideToolbar = Boolean(props.hideToolbar);
  const follow = viewerSignal<boolean>(props.follow, true, (raw) => Boolean(raw));
  const levelFilter = viewerSignal<number>(props.levelFilter, -1, (raw) => {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(-1, Math.min(3, Math.trunc(n))) : -1;
  });
  const query = viewerSignal<string>(props.query, "", (raw) =>
    raw === undefined || raw === null ? "" : String(raw)
  );
  let lastAtEnd: boolean | null = null;
  const scroll = createVirtualScroll({
    followEnd: () => follow.get(),
    onMetrics: (event: ScrollMetricsLike) => {
      const offY = Number(event.offset?.y ?? 0);
      const maxY = Number(event.maxOffset?.y ?? 0);
      const atEnd = maxY <= 0.5 || offY >= maxY - 0.5;
      if (lastAtEnd !== null && atEnd !== lastAtEnd) {
        if (!atEnd && lastAtEnd && follow.get()) {
          follow.set(false);
        } else if (atEnd && !lastAtEnd && !follow.get()) {
          follow.set(true);
        }
      }
      lastAtEnd = atEnd;
    },
  });
  const ROW_HEIGHT = 32;
  // The list viewport is padded 6 vertically; scrolling range covers the
  // inner height like the reference native list.
  const measuredViewport = () => Math.max(1, maxHeight() - 12);

  const filtered = memo<IndexedLogEntry[]>(() => {
    const all = source();
    const lvl = levelFilter.get();
    const needle = query.get().trim().toLowerCase();
    const out: IndexedLogEntry[] = [];
    for (let i = 0; i < all.length; i++) {
      const entry = all[i] || { message: "" };
      const level = normalizeLevel(entry.level);
      if (lvl >= 0 && level !== lvl) continue;
      const timestamp = entry.timestamp !== undefined ? String(entry.timestamp) : entry.time !== undefined ? String(entry.time) : "";
      const message = entry.message === undefined || entry.message === null ? "" : String(entry.message);
      if (needle !== "") {
        const hay = (timestamp + " " + levelName(level) + " " + message).toLowerCase();
        if (!hay.includes(needle)) continue;
      }
      const id = entry.id !== undefined && entry.id !== null && String(entry.id) !== "" ? String(entry.id) : "";
      out.push({
        index: i,
        key: id !== "" ? id + ":" + String(i) : String(i),
        timestamp,
        level,
        message,
      });
    }
    return out;
  });

  const maxOffset = (): number => Math.max(0, filtered().length * ROW_HEIGHT - measuredViewport());
  const effectiveOffset = (): number => {
    const max = maxOffset();
    if (follow.get()) return max;
    return Math.min(Math.max(0, scroll.offset()), max);
  };
  const visibleWindow = (): { rows: IndexedLogEntry[]; start: number; end: number } => {
    const rows = filtered();
    if (rows.length === 0) return { rows: [], start: 0, end: 0 };
    const offset = effectiveOffset();
    const vh = measuredViewport();
    let start = Math.floor(offset / ROW_HEIGHT);
    let end = Math.floor((offset + vh - 1) / ROW_HEIGHT) + 1;
    start = Math.max(0, Math.min(rows.length, start - 2));
    end = Math.max(start, Math.min(rows.length, end + 2));
    return { rows: rows.slice(start, end), start, end };
  };
  const topHeight = (): number => {
    const w = visibleWindow();
    return w.rows.length === 0 ? 0 : w.start * ROW_HEIGHT;
  };
  const bottomHeight = (): number => {
    const w = visibleWindow();
    if (w.rows.length === 0) return 0;
    return Math.max(0, filtered().length * ROW_HEIGHT - w.end * ROW_HEIGHT);
  };

  const formatCopyText = (): string => {
    const rows = filtered();
    const lines: string[] = [];
    for (const row of rows) {
      const ts = row.timestamp !== "" ? row.timestamp + " " : "";
      lines.push(ts + "[" + levelName(row.level) + "] " + row.message);
    }
    return lines.join("\n");
  };

  const clearEntries = () => {
    if (props.onClear) {
      props.onClear();
      return;
    }
    const target = props.entries ?? props.lines;
    if (target !== undefined && isSignalLike(target)) {
      target.set([]);
    }
  };

  const style = mergeStyle(
    (): StyleSpec => viewerPanelStyle(t()),
    props.style
  );

  const toolbarStyle = (): StyleSpec => {
    const tk = t();
    return {
      direction: "horizontal",
      align: "center",
      wrap: true,
      w: "fill",
      minW: 0,
      px: 10,
      py: 8,
      gap: 6,
      shrink: 0,
      bg: tk.surface,
    };
  };

  const filters: Array<{ label: string; value: number }> = [
    { label: "All", value: -1 },
    { label: "Debug", value: 0 },
    { label: "Info", value: 1 },
    { label: "Warn", value: 2 },
    { label: "Error", value: 3 },
  ];

  const label = () => strOf(props.label) || "Log viewer";

  return (
    <Column role="group" label={label} style={style} hidden={props.hidden} key={props.key}>
      <Show when={!hideToolbar}>
        <Row style={toolbarStyle}>
          <Row
            role="radiogroup"
            label="Log levels"
            style={{ direction: "horizontal", align: "center", gap: 3, shrink: 0 }}
          >
            {filters.map((f) => {
              const active = () => levelFilter.get() === f.value;
              return (
                <ButtonBase
                  key={f.value}
                  role="radio"
                  label={f.label}
                  checked={active}
                  style={(): StyleSpec => {
                    const tk = t();
                    const red = reduce();
                    const on = active();
                    return {
                      direction: "horizontal",
                      align: "center",
                      justify: "center",
                      h: 30,
                      minH: 30,
                      px: 9,
                      py: 0,
                      radius: 9999,
                      borderWidth: 1,
                      borderColor: on ? tk.foreground : tk.border,
                      bg: on ? tk.foreground : tk.surfaceMuted,
                      fg: on ? tk.background : tk.textSecondary,
                      cursor: "pointer",
                      shrink: 0,
                      hover: on
                        ? { bg: tk.foreground, borderColor: tk.foreground, fg: tk.background }
                        : { fg: tk.foreground, borderColor: tk.borderStrong },
                      animate: viewerInputMotion(red),
                    };
                  }}
                  onClick={() => levelFilter.set(f.value)}
                >
                  <Text
                    style={(): StyleSpec => ({
                      fg: active() ? t().background : t().textSecondary,
                      fontSize: TypeScale.xs,
                      fontWeight: TypeScale.labelWeight,
                      noWrap: true,
                    })}
                  >
                    {f.label}
                  </Text>
                </ButtonBase>
              );
            })}
          </Row>
          <ViewerSearchInput
            value={query}
            label="Filter logs"
            placeholder="Filter logs..."
            height={30}
            radius={10}
            clearLabel="Clear"
            style={() => ({ grow: 1, minW: 96, w: "auto" })}
          />
          <ButtonBase
            role="togglebutton"
            label="Follow"
            checked={follow}
            style={(): StyleSpec => {
              const tk = t();
              const red = reduce();
              const on = follow.get();
              return {
                direction: "horizontal",
                align: "center",
                justify: "center",
                gap: 4,
                h: 30,
                minH: 30,
                px: 10,
                py: 0,
                radius: 9999,
                borderWidth: 1,
                borderColor: on ? alpha(tk.control.on, 0.35) : tk.border,
                bg: on ? tk.control.onSubtle : tk.surface,
                fg: on ? tk.foreground : tk.textSecondary,
                cursor: "pointer",
                shrink: 0,
                hover: on ? { fg: tk.foreground } : { fg: tk.foreground },
                animate: viewerInputMotion(red),
              };
            }}
            onClick={() => {
              const next = !follow.get();
              follow.set(next);
              if (next) scroll.scrollToEnd(true, maxOffset());
            }}
          >
            <UIArcIcon svg={VIEWER_ICONS.ArrowDownToLine} size={13} tone="inherit" />
            <Text style={() => ({ fontSize: TypeScale.xs, fontWeight: TypeScale.labelWeight, noWrap: true })}>
              {"Follow"}
            </Text>
          </ButtonBase>
          <ViewerCopyButton
            text={formatCopyText}
            label="Copy logs"
            variant="icon"
            size={30}
            radius={9}
            iconSize={16}
            onCopy={props.onCopy}
          />
          <ViewerIconButton
            label="Clear logs"
            icon="Trash2"
            size={30}
            radius={9}
            iconSize={14}
            onClick={clearEntries}
          />
        </Row>
      </Show>
      <Show when={!hideToolbar}>
        <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
      </Show>
      <Show when={() => filtered().length > 0}>
        <ScrollView
          {...scroll.scrollProps()}
          role="list"
          label="Log entries"
          scrollbar={() => ({
            track: "#00000000",
            thumb: "#00000000",
            hover: "#00000000",
            active: "#00000000",
          })}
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
          <Column
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              gap: 0,
              h:
                filtered().length * ROW_HEIGHT > measuredViewport() + 1
                  ? filtered().length * ROW_HEIGHT - 1
                  : undefined,
              overflow: "visible",
            })}
          >
            <Box style={() => ({ w: "fill", h: topHeight(), shrink: 0 })} />
            <For each={() => visibleWindow().rows} key={(row: IndexedLogEntry) => row.key}>
              {(row: IndexedLogEntry) => (
              <Row
                key={row.key}
                role="listitem"
                label={
                  (row.timestamp !== "" ? row.timestamp + " " : "") +
                  levelName(row.level) +
                  " " +
                  row.message
                }
                tabStop={false}
                style={(): StyleSpec => {
                  const tk = t();
                  return {
                    direction: "horizontal",
                    align: "center",
                    w: "fill",
                    minW: 0,
                    h: 32,
                    minH: 32,
                    px: 10,
                    py: 0,
                    gap: 8,
                    radius: 10,
                    shrink: 0,
                    bg: "#00000000",
                    hover: { bg: tk.surfaceMuted },
                    animate: viewerInputMotion(reduce()),
                  };
                }}
              >
                <Show when={() => row.timestamp !== ""}>
                  <Text
                    style={(): StyleSpec => ({
                      fg: t().textMuted,
                      fontFamily: "monospace",
                      fontSize: TypeScale.xs,
                      fontFeatures: "tnum",
                      noWrap: true,
                      shrink: 0,
                    })}
                  >
                    {row.timestamp}
                  </Text>
                </Show>
                <UIArcBadge
                  tone={levelTone(row.level)}
                  size="small"
                  style={{ minW: 52, justify: "center", shrink: 0 }}
                >
                  {() => levelName(row.level)}
                </UIArcBadge>
                <Box style={{ grow: 1, minW: 0, overflow: "clip" }}>
                  <ViewerHighlightedText
                    text={row.message}
                    query={query.get()}
                    style={(): StyleSpec => ({
                      fg: t().foreground,
                      fontFamily: "monospace",
                      fontSize: 13,
                      noWrap: true,
                      grow: 1,
                      minW: 0,
                    })}
                  />
                </Box>
              </Row>
              )}
            </For>
            <Box style={() => ({ w: "fill", h: bottomHeight(), shrink: 0 })} />
          </Column>
        </ScrollView>
      </Show>
      <Show when={() => filtered().length === 0}>
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            h: maxHeight(),
            align: "center",
            justify: "center",
            p: 20,
          })}
        >
          <UIArcEmptyState
            title="No matching log entries"
            description="Adjust the level filter or search query, or wait for new events."
          />
        </Box>
      </Show>
    </Column>
  );
}
