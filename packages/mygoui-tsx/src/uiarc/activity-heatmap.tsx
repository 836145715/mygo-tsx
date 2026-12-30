// UIArc activity heatmap: GitHub/Linear-style contribution calendar with
// 5-tier Oklab scaling, month/weekday labels, hover/keyboard selection,
// pointer-following tooltip and interactive Less-More intensity legend.

import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Svg, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, mixOklab } from "../theme";
import { ChartEmptyFrame, ChartShell, ChartTooltipBox } from "./chart-parts";
import {
  chartToneColor,
  formatGroupedFloat,
  resolveChartColor,
  svgNumber,
  type ChartTone,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcHeatmapDay {
  date: string;
  value?: number;
  count?: number;
  label?: string;
}

export interface UIArcActivityHeatmapProps {
  data?: Reactive<UIArcHeatmapDay[]>;
  cellSize?: number;
  gap?: number;
  colors?: Reactive<string[]>;
  tone?: ChartTone;
  max?: Reactive<number>;
  color?: string;
  weekStartsOn?: "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";
  period?: string;
  unit?: string;
  selected?: Signal<string> | string;
  onSelect?: (date: string, count: number) => void;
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

interface HeatCell {
  num: number;
  iso: string;
  day: number;
  month: number;
  year: number;
  count: number;
  level: number;
}

interface HeatModel {
  weeks: number;
  lead: number;
  total: number;
  cells: HeatCell[];
  months: Array<{ col: number; label: string }>;
  thresholds: [number, number, number];
  perLevel: number[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 86400000;

function weekStartIndex(v: string | undefined): number {
  switch (String(v || "sunday").toLowerCase()) {
    case "monday":
      return 1;
    case "tuesday":
      return 2;
    case "wednesday":
      return 3;
    case "thursday":
      return 4;
    case "friday":
      return 5;
    case "saturday":
      return 6;
    default:
      return 0;
  }
}

function parseIsoDay(value: string): { num: number; year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const utc = Date.UTC(year, month - 1, day);
  const dt = new Date(utc);
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
  return { num: Math.floor(utc / DAY_MS), year, month, day };
}

function isoOfNum(num: number): { iso: string; year: number; month: number; day: number } {
  const dt = new Date(num * DAY_MS);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  const day = dt.getUTCDate();
  return {
    iso: String(year).padStart(4, "0") + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0"),
    year,
    month,
    day,
  };
}

function formatLongDate(num: number): string {
  const dt = new Date(num * DAY_MS);
  return MONTHS[dt.getUTCMonth()] + " " + dt.getUTCDate() + ", " + dt.getUTCFullYear();
}

function buildHeatmapModel(days: UIArcHeatmapDay[], weekStart: number): HeatModel {
  const empty: HeatModel = {
    weeks: 0,
    lead: 0,
    total: 0,
    cells: [],
    months: [],
    thresholds: [1, 2, 3],
    perLevel: [0, 0, 0, 0, 0],
  };
  const parsed = new Map<number, number>();
  let minNum = 0;
  let maxNum = 0;
  let hasValid = false;
  for (const d of days) {
    if (!d || typeof d.date !== "string") continue;
    const p = parseIsoDay(d.date);
    if (!p) continue;
    if (!hasValid || p.num < minNum) minNum = p.num;
    if (!hasValid || p.num > maxNum) maxNum = p.num;
    hasValid = true;
    const raw = d.count !== undefined ? d.count : d.value;
    const cnt = Number(raw);
    if (Number.isFinite(cnt) && cnt > 0) {
      parsed.set(p.num, (parsed.get(p.num) || 0) + cnt);
    }
  }
  if (!hasValid) return empty;
  const numDays = maxNum - minNum + 1;
  const cells: HeatCell[] = new Array(numDays);
  let maxCount = 0;
  let total = 0;
  for (let i = 0; i < numDays; i++) {
    const num = minNum + i;
    const info = isoOfNum(num);
    const cnt = parsed.get(num) || 0;
    cells[i] = { num, iso: info.iso, year: info.year, month: info.month, day: info.day, count: cnt, level: 0 };
    if (cnt > maxCount) maxCount = cnt;
    total += cnt;
  }
  const th0 = Math.max(1, Math.ceil(maxCount * 0.25));
  const th1 = Math.max(2, Math.ceil(maxCount * 0.5));
  const th2 = Math.max(3, Math.ceil(maxCount * 0.75));
  const perLevel = [0, 0, 0, 0, 0];
  for (const c of cells) {
    let lvl = 0;
    if (c.count <= 0) lvl = 0;
    else if (c.count <= th0) lvl = 1;
    else if (c.count <= th1) lvl = 2;
    else if (c.count <= th2) lvl = 3;
    else lvl = 4;
    c.level = lvl;
    perLevel[lvl]++;
  }
  const minWeekday = new Date(minNum * DAY_MS).getUTCDay();
  const lead = (minWeekday - weekStart + 7) % 7;
  const weeks = Math.floor((lead + numDays + 6) / 7);
  let months: Array<{ col: number; label: string }> = [];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (i === 0 || c.day === 1) {
      months.push({ col: Math.floor((lead + i) / 7), label: MONTHS[c.month - 1] });
    }
  }
  if (months.length > 1 && months[1].col - months[0].col < 3) months = months.slice(1);
  return { weeks, lead, total, cells, months, thresholds: [th0, th1, th2], perLevel };
}

/** Calendar-style intensity grid with month labels, keyboard nav and legend. */
export function UIArcActivityHeatmap(props: UIArcActivityHeatmapProps = {}): unknown {
  const { t } = uiarcTheme();
  const cellSize = () => {
    const raw = Number(props.cellSize);
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 12;
  };
  const cellGap = 3;
  const step = () => cellSize() + cellGap;
  const cellRad = () => Math.max(2.5, cellSize() * 0.26);
  const weekStart = () => weekStartIndex(props.weekStartsOn);
  const unit = () => (props.unit === undefined || props.unit === "" ? "contribution" : String(props.unit));
  const period = () => (props.period === undefined || props.period === "" ? "this period" : String(props.period));
  const noun = (count: number) => (count === 1 ? unit() : unit() + "s");
  const chartLabel = () => {
    const explicit = strOf(props.label);
    if (explicit !== "") return explicit;
    const title = strOf(props.title);
    return title !== "" ? title : "Activity heatmap";
  };
  const readDays = (): UIArcHeatmapDay[] => {
    const raw = readReactive(props.data, [] as UIArcHeatmapDay[]);
    return Array.isArray(raw) ? (raw as UIArcHeatmapDay[]) : [];
  };
  const model = () => buildHeatmapModel(readDays(), weekStart());
  const summaryText = () => {
    const m = model();
    return formatGroupedFloat(m.total, 0, true) + " " + noun(m.total) + " in " + period();
  };

  const internalSelected = signal("");
  const readSelected = (): string => {
    if (props.selected === undefined) return internalSelected.get();
    if (isSignalLike<string>(props.selected)) return String(props.selected.get() ?? "");
    return String(props.selected ?? "");
  };
  const writeSelected = (v: string) => {
    if (props.selected === undefined) {
      internalSelected.set(v);
    } else if (isSignalLike<string>(props.selected)) {
      props.selected.set(v);
    }
  };
  const hoveredIdx = signal(-1);
  const hoverX = signal(0);
  const hoverY = signal(0);
  const hovering = signal(false);
  const previewLevel = signal(-1);
  const pinnedLevel = signal(-1);

  const activeHighlight = () => {
    const p = previewLevel.get();
    return p >= 0 ? p : pinnedLevel.get();
  };

  const levelColor = (level: number): string => {
    const tk = t();
    const empty = mixOklab(tk.surface, tk.foreground, 0.065);
    if (level <= 0) return empty;
    let peak: string;
    if (props.color) peak = resolveChartColor(tk, props.color);
    else if (props.tone) peak = chartToneColor(tk, props.tone);
    else {
      const rawColors = readReactive(props.colors, [] as string[]);
      const list = Array.isArray(rawColors) ? rawColors.map(String) : [];
      peak = list.length > 0 ? resolveChartColor(tk, list[0]) : tk.accent;
    }
    const weights = [0, 0.28, 0.52, 0.76, 1.0];
    const clamped = Math.max(0, Math.min(4, level));
    return mixOklab(empty, peak, weights[clamped]);
  };

  const hoverReadout = () => {
    const m = model();
    const i = hoveredIdx.get();
    if (i < 0 || i >= m.cells.length) return "";
    const c = m.cells[i];
    const date = formatLongDate(c.num);
    if (c.count === 0) return "No " + noun(0) + " · " + date;
    return formatGroupedFloat(c.count, 0, true) + " " + noun(c.count) + " · " + date;
  };

  const selectCell = (idx: number) => {
    const m = model();
    if (idx < 0 || idx >= m.cells.length) return;
    const c = m.cells[idx];
    writeSelected(c.iso);
    if (props.onSelect) props.onSelect(c.iso, c.count);
  };

  const cellAtPoint = (x: number, y: number): number => {
    if (x < 0 || y < 0) return -1;
    const m = model();
    if (m.cells.length === 0) return -1;
    const st = step();
    const cs = cellSize();
    const col = Math.floor(x / st);
    const row = Math.floor(y / st);
    if (col < 0 || col >= m.weeks || row < 0 || row >= 7) return -1;
    if (x - col * st > cs || y - row * st > cs) return -1;
    const idx = col * 7 + row - m.lead;
    if (idx < 0 || idx >= m.cells.length) return -1;
    return idx;
  };

  const onPointerMove = (event: EventPayload) => {
    const x = Number(event.x);
    const y = Number(event.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    hoverX.set(x);
    hoverY.set(y);
    hovering.set(true);
    const idx = cellAtPoint(x, y);
    if (idx !== hoveredIdx.get()) hoveredIdx.set(idx);
  };
  const onPointerLeave = () => {
    hovering.set(false);
    if (hoveredIdx.get() !== -1) hoveredIdx.set(-1);
  };
  const onClick = () => {
    selectCell(hoveredIdx.get());
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const mods = Array.isArray(event.mods) ? (event.mods as unknown[]) : [];
    if (mods.length > 0) return false;
    const m = model();
    const len = m.cells.length;
    if (len === 0) return false;
    const key = String(event.key || "");
    const cur = hoveredIdx.get() < 0 ? len - 1 : hoveredIdx.get();
    switch (key) {
      case "left":
        hoveredIdx.set(Math.max(0, Math.min(len - 1, cur - 7)));
        return true;
      case "right":
        hoveredIdx.set(Math.max(0, Math.min(len - 1, cur + 7)));
        return true;
      case "up":
        hoveredIdx.set(Math.max(0, Math.min(len - 1, cur - 1)));
        return true;
      case "down":
        hoveredIdx.set(Math.max(0, Math.min(len - 1, cur + 1)));
        return true;
      case "enter":
      case "space":
        selectCell(cur);
        return true;
      case "escape":
        hoveredIdx.set(-1);
        return true;
      default:
        return false;
    }
  };

  const gridWidth = () => {
    const m = model();
    if (m.weeks <= 0) return 0;
    return m.weeks * step() - cellGap;
  };
  const gridHeight = () => 7 * step() - cellGap;

  const gridSvg = (): string => {
    const m = model();
    const gw = gridWidth();
    const gh = gridHeight();
    if (m.cells.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${gw}" height="${gh}" viewBox="0 0 ${gw} ${gh}"></svg>`;
    }
    const tk = t();
    const st = step();
    const cs = cellSize();
    const rad = cellRad();
    const hl = activeHighlight();
    const hi = hoveredIdx.get();
    const sel = readSelected();
    const colors: string[] = [];
    for (let l = 0; l < 5; l++) colors.push(levelColor(l));
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(1, gw)}" height="${gh}" viewBox="0 0 ${Math.max(1, gw)} ${gh}">`;
    const rings: string[] = [];
    for (let idx = 0; idx < m.cells.length; idx++) {
      const c = m.cells[idx];
      const pos = m.lead + idx;
      const col = Math.floor(pos / 7);
      const row = pos % 7;
      const x = col * st;
      const y = row * st;
      const opacity = hl >= 0 && c.level !== hl ? ' fill-opacity="0.22"' : "";
      out += `<rect x="${svgNumber(x)}" y="${svgNumber(y)}" width="${svgNumber(cs)}" height="${svgNumber(cs)}" rx="${svgNumber(rad)}" fill="${colors[c.level]}"${opacity}/>`;
      if (c.iso === sel || idx === hi) {
        const ringCol = c.iso === sel ? tk.foreground : tk.foreground;
        const ringOpacity = c.iso === sel ? 1 : 0.65;
        rings.push(
          `<rect x="${svgNumber(x - 1)}" y="${svgNumber(y - 1)}" width="${svgNumber(cs + 2)}" height="${svgNumber(cs + 2)}" rx="${svgNumber(rad + 1)}" fill="none" stroke="${ringCol}" stroke-opacity="${ringOpacity}" stroke-width="1.5"/>`
        );
      }
    }
    out += rings.join("");
    out += "</svg>";
    return out;
  };

  const levelRangeText = (lvl: number): string => {
    const m = model();
    const [a, b, c] = m.thresholds;
    const daysN = m.perLevel[lvl] || 0;
    const dayWord = daysN === 1 ? "day" : "days";
    const rangeDesc = (lo: number, hi: number) => {
      if (lo >= hi) return lo + " " + noun(lo);
      return lo + "–" + hi + " " + noun(hi);
    };
    let desc: string;
    switch (lvl) {
      case 0:
        desc = "no " + noun(0);
        break;
      case 1:
        desc = rangeDesc(1, a);
        break;
      case 2:
        desc = rangeDesc(a + 1, b);
        break;
      case 3:
        desc = rangeDesc(b + 1, c);
        break;
      default:
        desc = c + 1 + "+ " + noun(c + 1);
        break;
    }
    return daysN + " " + dayWord + " with " + desc;
  };

  const tooltipVisible = () => {
    const m = model();
    return m.cells.length > 0 && (hovering.get() || hoveredIdx.get() >= 0);
  };
  const tooltipText = () => {
    const s = hoverReadout();
    return s !== "" ? s : summaryText();
  };
  const tooltipX = () => {
    const gw = gridWidth();
    const m = model();
    const st = step();
    const hi = hoveredIdx.get();
    let px = hoverX.get();
    let py = hoverY.get();
    if (!hovering.get() && hi >= 0 && hi < m.cells.length) {
      const pos = m.lead + hi;
      px = Math.floor(pos / 7) * st + cellSize() / 2;
      py = (pos % 7) * st + cellSize() / 2;
    }
    void py;
    return Math.max(0, Math.min(Math.max(0, gw - 220), px + 14));
  };
  const tooltipY = () => {
    const gh = gridHeight();
    const m = model();
    const st = step();
    const hi = hoveredIdx.get();
    let py = hoverY.get();
    if (!hovering.get() && hi >= 0 && hi < m.cells.length) {
      const pos = m.lead + hi;
      py = (pos % 7) * st + cellSize() / 2;
    }
    return Math.max(0, Math.min(Math.max(0, gh - 40), py - 12));
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 14,
      align: "start",
      animate: { colors: true },
    }),
    props.style
  );
  const emptyText = () => strOf(props.emptyText) || "No activity data";
  const weekdayW = 28;
  const monthRowWidth = () => weekdayW + 6 + gridWidth();
  const levels = [0, 1, 2, 3, 4];

  return (
    <ChartShell
      title={props.title}
      label={chartLabel}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => model().cells.length > 0} fallback={<ChartEmptyFrame message={emptyText} height={() => 136} />}>
        <Row style={{ direction: "horizontal", align: "baseline", gap: 4, w: "fill", minW: 0 }}>
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {() => formatGroupedFloat(model().total, 0, true)}
          </Text>
          <Text
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontSize: TypeScale.sm,
              noWrap: false,
            })}
          >
            {() => noun(model().total) + " in " + period()}
          </Text>
        </Row>
        <ScrollView
          label={() => chartLabel() + " grid"}
          keepScrollbars={false}
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            overflow: "scrollX",
            shrink: 0,
          })}
        >
          <Column
            style={(): StyleSpec => ({
              gap: 6,
              p: 2,
              w: monthRowWidth() + 4,
              minW: monthRowWidth() + 4,
              shrink: 0,
            })}
          >
            <Box
              style={(): StyleSpec => ({
                position: "relative",
                w: monthRowWidth(),
                minW: monthRowWidth(),
                h: 15,
                minH: 15,
                shrink: 0,
              })}
            >
              <For each={() => model().months} key={(m: { col: number; label: string }) => m.col + ":" + m.label}>
                {(m: { col: number; label: string }) => (
                  <Text
                    style={(): StyleSpec => ({
                      position: "absolute",
                      top: 0,
                      left: weekdayW + 6 + m.col * step(),
                      fontSize: 11,
                      fg: t().textMuted,
                      noWrap: true,
                    })}
                  >
                    {m.label}
                  </Text>
                )}
              </For>
            </Box>
            <Row style={{ direction: "horizontal", align: "start", gap: 6 }}>
              <Box
                style={(): StyleSpec => ({
                  position: "relative",
                  w: weekdayW,
                  minW: weekdayW,
                  h: gridHeight(),
                  minH: gridHeight(),
                  shrink: 0,
                })}
              >
                {props.showWeekdayLabels !== false
                  ? [0, 1, 2, 3, 4, 5, 6]
                      .filter((row) => row % 2 === 1)
                      .map((row) => {
                        const wd = (row + weekStart()) % 7;
                        return (
                          <Text
                            key={"wd-" + row}
                            style={(): StyleSpec => ({
                              position: "absolute",
                              left: 0,
                              top: row * step(),
                              h: cellSize(),
                              fontSize: 10,
                              fg: t().textMuted,
                              noWrap: true,
                            })}
                          >
                            {WEEKDAYS[wd]}
                          </Text>
                        );
                      })
                  : null}
              </Box>
              <Box
                style={(): StyleSpec => ({
                  position: "relative",
                  w: gridWidth(),
                  minW: gridWidth(),
                  h: gridHeight(),
                  minH: gridHeight(),
                  shrink: 0,
                })}
              >
                <Svg
                  label={summaryText}
                  role="grid"
                  focusable
                  onPointerMove={onPointerMove}
                  onPointerEnter={() => hovering.set(true)}
                  onPointerLeave={onPointerLeave}
                  onClick={onClick}
                  onKeyDown={onKeyDown}
                  fit="fill"
                  svg={gridSvg}
                  style={(): StyleSpec => ({
                    w: gridWidth(),
                    h: gridHeight(),
                  })}
                />
                <Show when={() => props.showTooltip !== false}>
                  <ChartTooltipBox visible={tooltipVisible} x={tooltipX} y={tooltipY}>
                    <Text
                      style={(): StyleSpec => ({
                        fontSize: TypeScale.xs,
                        fontWeight: TypeScale.labelWeight,
                        fg: t().foreground,
                        noWrap: true,
                      })}
                    >
                      {() => tooltipText()}
                    </Text>
                  </ChartTooltipBox>
                </Show>
              </Box>
            </Row>
          </Column>
        </ScrollView>
        <Show when={() => props.showLegend !== false}>
          <Row
            style={{
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "center",
              justify: "spaceBetween",
              gap: 12,
            }}
          >
            <Text
              style={(): StyleSpec => ({
                fg: t().textSecondary,
                fontSize: TypeScale.xs,
                fontFeatures: "tnum",
                grow: 1,
                minW: 0,
                noWrap: true,
              })}
            >
              {() => (activeHighlight() >= 0 ? levelRangeText(activeHighlight()) : "Hover or click cells to inspect activity")}
            </Text>
            <Row
              role="group"
              label="Activity intensity scale"
              style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}
            >
              <Text style={(): StyleSpec => ({ fontSize: 11, fg: t().textMuted, noWrap: true })}>Less</Text>
              <For each={() => levels} key={(lvl: number) => "lvl-" + lvl}>
                {(lvl: number) => (
                  <ButtonBase
                    role="button"
                    label={"Activity level " + lvl}
                    checked={() => pinnedLevel.get() === lvl}
                    onPointerEnter={() => previewLevel.set(lvl)}
                    onPointerLeave={() => {
                      if (previewLevel.get() === lvl) previewLevel.set(-1);
                    }}
                    onClick={() => {
                      if (pinnedLevel.get() === lvl) pinnedLevel.set(-1);
                      else pinnedLevel.set(lvl);
                    }}
                    style={(): StyleSpec => {
                      const tk = t();
                      return {
                        w: 14,
                        h: 14,
                        minW: 14,
                        minH: 14,
                        p: 0,
                        radius: 3.5,
                        borderWidth: 1,
                        borderColor: pinnedLevel.get() === lvl ? tk.foreground : "#00000000",
                        bg: levelColor(lvl),
                        cursor: "pointer",
                        shrink: 0,
                      };
                    }}
                  />
                )}
              </For>
              <Text style={(): StyleSpec => ({ fontSize: 11, fg: t().textMuted, noWrap: true })}>More</Text>
            </Row>
          </Row>
        </Show>
      </Show>
    </ChartShell>
  );
}
