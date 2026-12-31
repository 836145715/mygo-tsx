// UIArc bar chart: grouped or stacked bars with top-rounded ends, average
// reference rule, interactive legend, floating tooltip and keyboard scrub.

import { Box, For, Row, Show, Svg, Text, signal, windowSize } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import {
  ChartEmptyFrame,
  ChartLegendPills,
  ChartShell,
  ChartTooltipBox,
  ChartTooltipColumn,
  type ChartLegendPill,
} from "./chart-parts";
import {
  SVG_FONT_FAMILY,
  axisScale,
  chartColorAt,
  chartNumber,
  escapeSvgText,
  formatChartNumber,
  formatCompactNumber,
  resolveChartColor,
  responsiveChartWidth,
  roundedBarPath,
  svgNumber,
  thinBottomTicks,
  type IndexedTick,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcBarDatum {
  label: string;
  value?: number;
  values?: Record<string, number>;
}

export interface UIArcBarChartSeries {
  key?: string;
  id?: string;
  name?: string;
  label?: string;
  color?: string;
  values?: number[];
}

export interface UIArcBarChartProps {
  data?: Reactive<UIArcBarDatum[]>;
  series?: Reactive<UIArcBarChartSeries[]>;
  labels?: Reactive<string[]>;
  stacked?: Reactive<boolean>;
  showAverage?: boolean;
  unit?: string;
  width?: Reactive<number>;
  height?: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  colors?: Reactive<string[]>;
  hideLegend?: boolean;
  showLegend?: boolean;
  showGrid?: boolean;
  formatValue?: (value: number) => string;
  onHover?: (index: number) => void;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface NormalizedSeries {
  key: string;
  label: string;
  color?: string;
  index: number;
}

interface NormalizedDatum {
  label: string;
  value: number | null;
  values: Record<string, number> | null;
}

interface BarMark {
  category: number;
  series: number;
  lo: number;
  hi: number;
  end: "top" | "bottom" | "square";
}

function normalizeSeries(
  raw: UIArcBarChartSeries[],
  fallbackLabel: string
): NormalizedSeries[] {
  if (raw.length === 0) {
    return [{ key: "_value", label: fallbackLabel, index: 0 }];
  }
  return raw.map((s, i) => {
    const key = s.key || s.id || s.name || s.label || "series" + (i + 1);
    return {
      key,
      label: s.label || s.name || key,
      color: s.color,
      index: i,
    };
  });
}

function normalizeBarData(props: UIArcBarChartProps, fallbackLabel: string): {
  data: NormalizedDatum[];
  series: NormalizedSeries[];
  legacy: boolean;
} {
  const rawSeries = readReactive(props.series, [] as UIArcBarChartSeries[]);
  const seriesList = Array.isArray(rawSeries) ? rawSeries : [];
  const legacy = seriesList.some((s) => Array.isArray(s.values));
  if (legacy) {
    const rawLabels = readReactive(props.labels, [] as string[]);
    const labels = Array.isArray(rawLabels) ? rawLabels.map((v) => String(v)) : [];
    const defs = normalizeSeries(seriesList, fallbackLabel);
    let maxLen = labels.length;
    for (const s of seriesList) if (Array.isArray(s.values)) maxLen = Math.max(maxLen, s.values.length);
    const data: NormalizedDatum[] = [];
    for (let i = 0; i < maxLen; i++) {
      const values: Record<string, number> = {};
      for (let si = 0; si < seriesList.length; si++) {
        const vals = seriesList[si].values;
        if (Array.isArray(vals) && i < vals.length) values[defs[si].key] = Number(vals[i]);
      }
      data.push({
        label: i < labels.length && labels[i] !== "" ? labels[i] : String(i + 1),
        value: null,
        values,
      });
    }
    return { data, series: defs, legacy: true };
  }
  const rawData = readReactive(props.data, [] as UIArcBarDatum[]);
  const data: NormalizedDatum[] = [];
  if (Array.isArray(rawData)) {
    for (let i = 0; i < rawData.length; i++) {
      const d = rawData[i];
      if (!d || typeof d !== "object") continue;
      let value: number | null = null;
      if (d.value !== undefined && d.value !== null) {
        const n = Number(d.value);
        value = Number.isFinite(n) ? n : null;
      }
      const values =
        d.values && typeof d.values === "object" ? (d.values as Record<string, number>) : null;
      data.push({
        label: d.label === undefined ? String(i + 1) : String(d.label),
        value,
        values,
      });
    }
  }
  return { data, series: normalizeSeries(seriesList, fallbackLabel), legacy: false };
}

function valueAt(datum: NormalizedDatum, key: string): number | null {
  if (datum.values) {
    const raw = datum.values[key];
    if (raw === undefined || raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return datum.value;
}

/** Grouped or stacked bar chart with interactive legend and average rule. */
export function UIArcBarChart(props: UIArcBarChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  const hoverIdx = signal(-1);
  const hoverX = signal(0);
  const hoverY = signal(0);
  const hovering = signal(false);
  const hiddenKeys = signal<string[]>([]);

  const width = () => responsiveChartWidth(viewport, props.width, 520, 240, 560);
  const height = () => Math.max(140, Math.round(chartNumber(props.height, 200)));
  const unit = () => (props.unit === undefined ? "" : String(props.unit));
  const formatValue = (value: number) =>
    props.formatValue ? props.formatValue(value) : formatChartNumber(value, unit());
  const formatDatum = (v: number | null) => (v === null ? "—" : formatValue(v));
  const chartLabel = () => {
    const explicit = strOf(props.label);
    if (explicit !== "") return explicit;
    const title = strOf(props.title);
    return title !== "" ? title : "Bar chart";
  };
  const colorList = () => {
    const raw = readReactive(props.colors, [] as string[]);
    return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
  };
  const seriesColor = (tk: ReturnType<typeof t>, s: NormalizedSeries): string =>
    s.color ? resolveChartColor(tk, s.color) : chartColorAt(tk, colorList(), s.index);

  const normalized = () => normalizeBarData(props, chartLabel());
  const visibleSeries = () => {
    const { series } = normalized();
    const hidden = hiddenKeys.get();
    return series.filter((s) => !hidden.includes(s.key));
  };

  const legendPills = (): ChartLegendPill[] => {
    const tk = t();
    const { series } = normalized();
    return series.map((s) => ({
      key: s.key,
      label: s.label,
      color: seriesColor(tk, s),
    }));
  };

  const toggleHidden = (key: string) => {
    const { series } = normalized();
    const cur = hiddenKeys.get();
    if (cur.includes(key)) {
      hiddenKeys.set(cur.filter((k) => k !== key));
      return;
    }
    if (cur.length < series.length - 1) hiddenKeys.set([...cur, key]);
  };

  const pad = () => {
    const left = 46;
    const right = 12;
    const top = 10;
    const bottom = 26;
    return {
      left,
      right,
      top,
      bottom,
      plotW: Math.max(10, width() - left - right),
      plotH: Math.max(10, height() - top - bottom),
    };
  };

  interface BarModel {
    vis: NormalizedSeries[];
    stacked: boolean;
    data: NormalizedDatum[];
    dom: ReturnType<typeof axisScale>;
    marks: BarMark[];
    average: number | null;
  }

  const model = (): BarModel => {
    const { data } = normalized();
    const vis = visibleSeries();
    const isStacked = Boolean(readReactive(props.stacked, false)) && vis.length > 1;
    let lo = 0;
    let hi = 0;
    let sum = 0;
    let count = 0;
    const segments: Record<string, Array<{ lo: number; hi: number } | null>> = {};
    for (const s of vis) {
      const row: Array<{ lo: number; hi: number } | null> = [];
      let pos = 0;
      let neg = 0;
      for (let i = 0; i < data.length; i++) {
        const v = valueAt(data[i], s.key);
        if (v === null) {
          row.push(null);
          continue;
        }
        let segLo: number;
        let segHi: number;
        if (isStacked) {
          if (v >= 0) {
            segLo = pos;
            pos += v;
            segHi = pos;
          } else {
            segLo = neg + v;
            neg += v;
            segHi = neg;
          }
        } else {
          segLo = 0;
          segHi = v;
        }
        row.push({ lo: segLo, hi: segHi });
        if (segLo < lo) lo = segLo;
        if (segHi < lo) lo = segHi;
        if (segLo > hi) hi = segLo;
        if (segHi > hi) hi = segHi;
        if (props.showAverage && vis.length === 1) {
          sum += segHi;
          count++;
        }
      }
      segments[s.key] = row;
    }
    const base = axisScale(lo, hi);
    const explicitMin = props.min === undefined ? undefined : chartNumber(props.min, base.min);
    const explicitMax = props.max === undefined ? undefined : chartNumber(props.max, base.max);
    let dom = base;
    if (explicitMin !== undefined || explicitMax !== undefined) {
      const min = explicitMin === undefined ? base.min : explicitMin;
      const max = explicitMax === undefined ? base.max : explicitMax;
      dom = axisScale(min, max > min ? max : min + 1);
    }
    const marks: BarMark[] = [];
    for (let i = 0; i < data.length; i++) {
      let topMark = -1;
      let bottomMark = -1;
      for (let j = 0; j < vis.length; j++) {
        const seg = segments[vis[j].key][i];
        if (!seg || seg.lo === seg.hi) continue;
        const v = valueAt(data[i], vis[j].key);
        const end: "top" | "bottom" = v !== null && v < 0 ? "bottom" : "top";
        const outer = end === "bottom" ? bottomMark : topMark;
        if (isStacked && outer >= 0) marks[outer].end = "square";
        const markIndex = marks.length;
        marks.push({ category: i, series: j, lo: seg.lo, hi: seg.hi, end });
        if (end === "bottom") bottomMark = markIndex;
        else topMark = markIndex;
      }
    }
    let average: number | null = null;
    if (props.showAverage && vis.length === 1 && count > 0) average = sum / count;
    return { vis, stacked: isStacked, data, dom, marks, average };
  };

  const svg = (): string => {
    const tk = t();
    const w = width();
    const h = height();
    const m = model();
    if (m.data.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    const padBox = pad();
    const n = m.data.length;
    const slot = padBox.plotW / Math.max(1, n);
    const span = m.dom.max - m.dom.min;
    const yPos = (v: number) =>
      padBox.top + (1 - (span > 0 ? (v - m.dom.min) / span : 0)) * padBox.plotH;
    const showGrid = props.showGrid !== false;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
    if (showGrid) {
      for (const tick of m.dom.ticks) {
        const y = yPos(tick);
        const color = Math.abs(tick) < 1e-9 ? resolveChartColor(tk, tk.border) : resolveChartColor(tk, tk.borderSubtle);
        out += `<line x1="${svgNumber(padBox.left)}" y1="${svgNumber(y)}" x2="${svgNumber(padBox.left + padBox.plotW)}" y2="${svgNumber(y)}" stroke="${color}" stroke-width="1"/>`;
      }
    }
    const muted = resolveChartColor(tk, tk.textMuted);
    for (const tick of m.dom.ticks) {
      const y = yPos(tick);
      out += `<text x="${svgNumber(padBox.left - 8)}" y="${svgNumber(y + 4)}" fill="${muted}" font-size="11" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatCompactNumber(tick))}</text>`;
    }
    const ticks: IndexedTick[] = m.data.map((d, i) => ({ index: i, label: d.label }));
    for (const tick of thinBottomTicks(ticks, 8)) {
      const x = padBox.left + (tick.index + 0.5) * slot;
      out += `<text x="${svgNumber(x)}" y="${svgNumber(h - 6)}" fill="${muted}" font-size="11" font-family="${SVG_FONT_FAMILY}" text-anchor="middle">${escapeSvgText(tick.label)}</text>`;
    }
    const groupW = Math.max(2, slot * 0.68);
    const k = m.vis.length;
    const gap = 3;
    const barW = m.stacked ? groupW : Math.max(2, (groupW - gap * Math.max(0, k - 1)) / Math.max(1, k));
    const hi = hoverIdx.get();
    for (const mark of m.marks) {
      const i = mark.category;
      const bandLeft = padBox.left + i * slot + (slot - groupW) / 2;
      const x = m.stacked ? bandLeft : bandLeft + mark.series * (barW + gap);
      const color = seriesColor(tk, m.vis[mark.series]);
      const y1 = yPos(mark.lo);
      const y2 = yPos(mark.hi);
      const yTop = Math.min(y1, y2);
      const barH = Math.max(1, Math.abs(y2 - y1));
      const rad = Math.min(4, barW / 2);
      const path = roundedBarPath(x, yTop, barW, barH, rad, mark.end);
      const opacity = hi >= 0 && hi !== i ? 0.45 : 1;
      out += `<path d="${path}" fill="${color}" fill-opacity="${opacity}"/>`;
    }
    if (m.average !== null) {
      const y = yPos(m.average);
      out += `<line x1="${svgNumber(padBox.left)}" y1="${svgNumber(y)}" x2="${svgNumber(padBox.left + padBox.plotW)}" y2="${svgNumber(y)}" stroke="${muted}" stroke-width="1.2" stroke-dasharray="4 4"/>`;
    }
    out += "</svg>";
    return out;
  };

  const dataCount = () => normalized().data.length;
  const activeIndex = () => {
    const n = dataCount();
    const hi = hoverIdx.get();
    if (hi < 0 || n <= 0) return -1;
    return Math.min(hi, n - 1);
  };
  const setHover = (next: number) => {
    if (next !== hoverIdx.get()) {
      hoverIdx.set(next);
      if (props.onHover) props.onHover(next);
    }
  };
  const selectAtX = (x: number) => {
    const n = dataCount();
    if (n <= 0) return;
    const padBox = pad();
    const slot = padBox.plotW / n;
    const idx = Math.max(0, Math.min(n - 1, Math.round((x - padBox.left) / slot - 0.5)));
    setHover(idx);
  };
  const onPointerMove = (event: EventPayload) => {
    const x = Number(event.x);
    const y = Number(event.y);
    if (Number.isFinite(x)) hoverX.set(x);
    if (Number.isFinite(y)) hoverY.set(y);
    hovering.set(true);
    if (Number.isFinite(x)) selectAtX(x);
  };
  const onPointerEnter = () => hovering.set(true);
  const onPointerLeave = () => {
    hovering.set(false);
    setHover(-1);
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "");
    const n = dataCount();
    if (n <= 0) return false;
    const cur = hoverIdx.get();
    switch (key) {
      case "left":
        setHover(cur < 0 ? n - 1 : Math.max(0, cur - 1));
        return true;
      case "right":
        setHover(cur < 0 ? 0 : Math.min(n - 1, cur + 1));
        return true;
      case "home":
        setHover(0);
        return true;
      case "end":
        setHover(n - 1);
        return true;
      case "escape":
        setHover(-1);
        return true;
      default:
        return false;
    }
  };

  const tooltipVisible = () => hovering.get() || hoverIdx.get() >= 0;
  const tooltipX = () => {
    const w = width();
    const padBox = pad();
    const n = Math.max(1, dataCount());
    const hi = activeIndex();
    const slot = padBox.plotW / n;
    const baseX = hovering.get()
      ? hoverX.get()
      : padBox.left + (hi + 0.5) * slot;
    return Math.max(0, Math.min(Math.max(0, w - 290), baseX + 14));
  };
  const tooltipY = () => {
    const h = height();
    if (hovering.get()) return Math.max(0, Math.min(Math.max(0, h - 90), hoverY.get() - 12));
    return 12;
  };
  const tooltipTitle = () => {
    const { data } = normalized();
    const i = activeIndex();
    if (i < 0 || i >= data.length) return "";
    return data[i].label;
  };
  const tooltipRows = () => {
    const tk = t();
    const { data } = normalized();
    const i = activeIndex();
    if (i < 0 || i >= data.length) return [];
    return visibleSeries().map((s) => ({
      key: s.key,
      label: s.label,
      color: seriesColor(tk, s),
      value: formatDatum(valueAt(data[i], s.key)),
    }));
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
  const emptyText = () => strOf(props.emptyText) || "No bar data";
  const showLegend = () =>
    props.showLegend !== false && props.hideLegend !== true && normalized().series.length > 1;
  const hasData = () => dataCount() > 0;

  return (
    <ChartShell
      title={props.title}
      subtitle={props.subtitle}
      label={chartLabel}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={showLegend}>
        <ChartLegendPills
          items={legendPills}
          isHidden={(key) => hiddenKeys.get().includes(key)}
          onToggle={toggleHidden}
        />
      </Show>
      <Show when={hasData} fallback={<ChartEmptyFrame message={emptyText} height={height} />}>
        <Box
          style={(): StyleSpec => ({
            position: "relative",
            w: width(),
            h: height(),
            minW: width(),
            minH: height(),
            shrink: 0,
          })}
        >
          <Svg
            label="bar-chart-plot"
            focusable
            onPointerMove={onPointerMove}
            onPointerEnter={onPointerEnter}
            onPointerLeave={onPointerLeave}
            onKeyDown={onKeyDown}
            fit="fill"
            svg={svg}
            style={(): StyleSpec => ({
              w: width(),
              h: height(),
            })}
          />
          <ChartTooltipBox visible={tooltipVisible} x={tooltipX} y={tooltipY}>
            <ChartTooltipColumn>
              <Show
                when={() => activeIndex() >= 0}
                fallback={
                  <Text style={(): StyleSpec => ({ fontSize: 12, fg: t().textSecondary, noWrap: true })}>
                    ← / → to inspect
                  </Text>
                }
              >
                <Text
                  style={(): StyleSpec => ({
                    fontSize: 12,
                    fontWeight: 500,
                    fg: t().foreground,
                    noWrap: true,
                  })}
                >
                  {() => tooltipTitle()}
                </Text>
                <For
                  each={tooltipRows}
                  key={(row: { key: string; label: string; color: string; value: string }) =>
                    row.key + ":" + row.label + ":" + row.color + ":" + row.value
                  }
                >
                  {(row: { key: string; label: string; color: string; value: string }) => (
                    <Row
                      style={{
                        w: "fill",
                        minW: 0,
                        direction: "horizontal",
                        align: "center",
                        justify: "spaceBetween",
                        gap: 10,
                      }}
                    >
                      <Row style={{ direction: "horizontal", align: "center", gap: 6, minW: 0 }}>
                        <Box
                          style={(): StyleSpec => ({
                            w: 7,
                            h: 7,
                            minW: 7,
                            minH: 7,
                            radius: 9999,
                            bg: row.color,
                            shrink: 0,
                          })}
                        />
                        <Text style={(): StyleSpec => ({ fontSize: 12, fg: t().textSecondary, noWrap: true })}>
                          {row.label}
                        </Text>
                      </Row>
                      <Text
                        style={(): StyleSpec => ({
                          fontSize: 12,
                          fontWeight: 500,
                          fontFeatures: "tnum",
                          fg: t().foreground,
                          noWrap: true,
                          shrink: 0,
                        })}
                      >
                        {row.value}
                      </Text>
                    </Row>
                  )}
                </For>
              </Show>
            </ChartTooltipColumn>
          </ChartTooltipBox>
        </Box>
      </Show>
    </ChartShell>
  );
}
