// UIArc activity heatmap: calendar-style intensity grid with legend and
// click/hover selection tooltip.

import { Box, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { formatDateShort, makeDateValue, parseDateValue } from "../shared/date";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ChartEmptyState, ChartHeading } from "./chart-parts";
import {
  chartNumber,
  chartMix,
  chartToneColor,
  formatChartNumber,
  resolveChartColor,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcHeatmapDay {
  date: string;
  value: number;
  label?: string;
}

export interface UIArcActivityHeatmapProps {
  data?: Reactive<UIArcHeatmapDay[]>;
  cellSize?: number;
  gap?: number;
  levels?: number;
  colors?: Reactive<string[]>;
  tone?: "accent" | "success" | "warning" | "danger" | "info" | "neutral";
  max?: Reactive<number>;
  showLegend?: boolean;
  showWeekdayLabels?: boolean;
  showTooltip?: boolean;
  formatValue?: (value: number) => string;
  formatDay?: (day: UIArcHeatmapDay) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface HeatEntry {
  day: UIArcHeatmapDay;
  iso: string;
  num: number;
  idx: number;
}

interface HeatCell {
  key: string;
  label: string;
  row: number;
  col: number;
  day: UIArcHeatmapDay;
}

interface HeatGrid {
  cols: number;
  cells: HeatCell[];
}

function readHeatDays(props: UIArcActivityHeatmapProps): UIArcHeatmapDay[] {
  const raw = readReactive(props.data, [] as UIArcHeatmapDay[]);
  if (!Array.isArray(raw)) return [];
  const out: UIArcHeatmapDay[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || item.date === undefined) continue;
    const value = Number(item.value);
    out.push({
      date: String(item.date),
      value: Number.isFinite(value) && value > 0 ? value : 0,
      label: item.label,
    });
  }
  return out;
}

function parseISO(value: string): { iso: string; num: number } | null {
  const parts = parseDateValue(value);
  if (!parts) return null;
  const iso = makeDateValue(parts.year, parts.month, parts.day);
  const num = Math.floor(Date.UTC(parts.year, parts.month, parts.day) / 86400000);
  return { iso, num };
}

function buildHeatGrid(days: UIArcHeatmapDay[]): HeatGrid {
  if (days.length === 0) return { cols: 0, cells: [] };
  const entries: HeatEntry[] = [];
  let allDates = true;
  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const parsed = parseISO(day.date);
    if (!parsed) {
      allDates = false;
      break;
    }
    entries.push({ day, iso: parsed.iso, num: parsed.num, idx: i });
  }
  if (allDates && entries.length > 0) {
    let first = entries[0].num;
    let last = entries[0].num;
    for (const entry of entries) {
      if (entry.num < first) first = entry.num;
      if (entry.num > last) last = entry.num;
    }
    const weekday = new Date(first * 86400000).getUTCDay();
    const offset = (weekday + 6) % 7; // Monday-first week
    const gridStart = first - offset;
    const cols = Math.floor((last - gridStart) / 7) + 1;
    const byDay = new Map<number, HeatEntry>();
    for (const entry of entries) byDay.set(entry.num, entry);
    const cells: HeatCell[] = [];
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < 7; r++) {
        const num = gridStart + c * 7 + r;
        const entry = byDay.get(num);
        if (!entry) continue;
        cells.push({
          key: entry.iso + "-" + entry.idx,
          label: "heat-cell-" + entry.iso,
          row: r,
          col: c,
          day: entry.day,
        });
      }
    }
    return { cols, cells };
  }
  const cols = Math.ceil(days.length / 7);
  const cells: HeatCell[] = [];
  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    cells.push({
      key: "day-" + i + "-" + day.date,
      label: "heat-cell-" + day.date,
      row: i % 7,
      col: Math.floor(i / 7),
      day,
    });
  }
  return { cols, cells };
}

const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

/** Calendar-style intensity grid with legend and cell selection tooltip. */
export function UIArcActivityHeatmap(props: UIArcActivityHeatmapProps = {}): unknown {
  const { t } = uiarcTheme();
  const cellSize = () => Math.max(7, Math.round(chartNumber(props.cellSize, 11)));
  const gap = () => Math.max(1, Math.round(chartNumber(props.gap, 3)));
  const levels = () => Math.max(1, Math.min(8, Math.round(chartNumber(props.levels, 4))));
  const days = () => readHeatDays(props);
  const grid = () => buildHeatGrid(days());
  const selected = signal("");
  const hovered = signal("");
  const formatValue = (value: number) => (props.formatValue ? props.formatValue(value) : formatChartNumber(value));
  const formatDay = (day: UIArcHeatmapDay) => {
    if (props.formatDay) return props.formatDay(day);
    if (day.label && String(day.label).trim() !== "") return String(day.label);
    const parsed = parseISO(day.date);
    if (parsed) {
      const formatted = formatDateShort(parsed.iso);
      if (formatted !== "") return formatted;
    }
    return day.date;
  };

  const maxValue = () => {
    if (props.max !== undefined) return Math.max(0, chartNumber(props.max, 1));
    let hi = 0;
    for (const day of days()) if (day.value > hi) hi = day.value;
    return hi;
  };
  const bucketOf = (value: number) => {
    if (!(value > 0)) return 0;
    const max = maxValue();
    const count = levels();
    if (!(max > 0)) return 1;
    const ratio = Math.max(0, Math.min(1, value / max));
    return Math.max(1, Math.min(count, Math.ceil(ratio * count)));
  };
  const colorForLevel = (level: number) => {
    const tk = t();
    const rawColors = readReactive(props.colors, [] as string[]);
    const colors = Array.isArray(rawColors) ? rawColors.map((v) => String(v)) : [];
    if (colors.length > 0) {
      return resolveChartColor(tk, colors[Math.min(level, colors.length - 1)]);
    }
    if (level <= 0) return tk.surfaceHover;
    const base = chartToneColor(tk, props.tone || "accent");
    return chartMix(tk, base, 0.18 + 0.72 * (level / levels()));
  };
  const colorForDay = (day: UIArcHeatmapDay) => colorForLevel(bucketOf(day.value));

  const activeCell = (): HeatCell | null => {
    const key = hovered.get() || selected.get();
    if (!key) return null;
    const cells = grid().cells;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].key === key) return cells[i];
    }
    return null;
  };
  const captionText = () => {
    const active = activeCell();
    if (active) return formatDay(active.day) + " · " + formatValue(active.day.value);
    const list = days();
    let total = 0;
    for (const day of list) total += day.value;
    return list.length + " days · " + formatChartNumber(total) + " total";
  };
  const hasData = () => days().length > 0;
  const legendLevels: number[] = [];
  for (let i = 0; i <= levels(); i++) legendLevels.push(i);
  const gridWidth = () => {
    const cols = grid().cols;
    if (cols <= 0) return 0;
    return cols * cellSize() + Math.max(0, cols - 1) * gap();
  };
  const gridHeight = () => 7 * cellSize() + 6 * gap();

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 8,
      align: "start",
      animate: { colors: true },
    }),
    props.style
  );
  const emptyText = () => strOf(props.emptyText) || "No activity data";

  return (
    <Column
      role="group"
      label={() => strOf(props.label) || strOf(props.title) || "Activity heatmap"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <ChartHeading title={props.title} subtitle={props.subtitle} />
      <Show
        when={hasData}
        fallback={<ChartEmptyState text={emptyText} minHeight={96} />}
      >
        <Row
          style={{
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "start",
            gap: 6,
          }}
        >
          <Show when={() => props.showWeekdayLabels !== false}>
            <Column style={(): StyleSpec => ({ w: 26, gap: gap(), shrink: 0 })}>
              {WEEKDAY_LABELS.map((label, i) => (
                <Text
                  key={"weekday-" + i}
                  style={(): StyleSpec => ({
                    fg: t().textMuted,
                    fontSize: 9,
                    lineHeight: 1,
                    noWrap: true,
                    h: cellSize(),
                  })}
                >
                  {label}
                </Text>
              ))}
            </Column>
          </Show>
          <Box
            style={(): StyleSpec => ({
              position: "relative",
              w: gridWidth(),
              h: gridHeight(),
              minW: gridWidth(),
              minH: gridHeight(),
              shrink: 0,
            })}
          >
            <For each={() => grid().cells} key={(cell: HeatCell) => cell.key + "-" + cell.day.value + "-" + cellSize() + "-" + gap()}>
              {(cell: HeatCell) => (
                <Box
                  label={cell.label}
                  onClick={() => selected.set(cell.key)}
                  onPointerEnter={() => hovered.set(cell.key)}
                  onPointerLeave={() => {
                    if (hovered.get() === cell.key) hovered.set("");
                  }}
                  style={(): StyleSpec => {
                    const tk = t();
                    const active = hovered.get() || selected.get();
                    const isActive = active === cell.key;
                    return {
                      position: "absolute",
                      left: cell.col * (cellSize() + gap()),
                      top: cell.row * (cellSize() + gap()),
                      w: cellSize(),
                      h: cellSize(),
                      radius: 3,
                      bg: colorForDay(cell.day),
                      borderWidth: isActive ? 1 : 0,
                      borderColor: isActive ? tk.foreground : tk.border,
                      cursor: "pointer",
                      hover: { opacity: 0.85 },
                      animate: { colors: true },
                    };
                  }}
                />
              )}
            </For>
          </Box>
        </Row>
        <Show when={() => props.showTooltip !== false}>
          <Text
            label="heatmap-tooltip"
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontSize: TypeScale.xs,
              fontWeight: 500,
              fontFeatures: "tnum",
              noWrap: false,
            })}
          >
            {() => captionText()}
          </Text>
        </Show>
        <Show when={() => props.showLegend !== false}>
          <Row
            style={{
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "center",
              gap: 5,
              wrap: true,
            }}
          >
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>Less</Text>
            {legendLevels.map((level) => (
              <Box
                key={"legend-" + level}
                style={(): StyleSpec => ({
                  w: 10,
                  h: 10,
                  minW: 10,
                  minH: 10,
                  radius: 2,
                  bg: colorForLevel(level),
                })}
              />
            ))}
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>More</Text>
          </Row>
        </Show>
      </Show>
    </Column>
  );
}
