// UIArc bar chart: grouped or stacked bars with top-rounded ends, average
// reference rule, interactive legend, floating tooltip and keyboard scrub.
// Mirrors uiarc.BarChart using chart.Plot, Band, Linear, Stack and Draw rects.

import { Box, Draw, Show, afterNextFrame, createRef, onCleanup, signal } from "@mygo-tsx/core";
import type { DrawLayer, EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha } from "../theme";
import { ChartEmptyFrame, ChartLegendPills, ChartShell, type ChartLegendPill } from "./chart-parts";
import { ChartPlotGrid, type ChartPlotTick } from "./chart-plot";
import { ChartSeriesTooltip, type ChartRect, type ChartSeriesTooltipRow } from "./chart-tooltip";
import { createChartHoverTipState } from "./chart-interaction";
import {
  axisScale,
  chartAxisTicks,
  chartColorAt,
  chartNumber,
  formatChartNumber,
  formatCompactNumber,
  nearestIndex,
  resolveChartColor,
  thinBottomTicks,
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

interface BarSeriesNorm {
  key: string;
  label: string;
  color?: string;
  index: number;
}

interface BarDatumNorm {
  label: string;
  value: number;
  values: Record<string, number> | null;
}

interface BarMark {
  category: number;
  series: number;
  lo: number;
  hi: number;
  end: "top" | "bottom" | "square";
}

const BAND_INNER = 0.32;
const BAND_OUTER = 0.1;

function normalizeBarSeries(
  raw: UIArcBarChartSeries[],
  fallbackLabel: string
): BarSeriesNorm[] {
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
  data: BarDatumNorm[];
  series: BarSeriesNorm[];
  legacy: boolean;
} {
  const rawSeries = readReactive(props.series, [] as UIArcBarChartSeries[]);
  const seriesList = Array.isArray(rawSeries)
    ? rawSeries.filter((s): s is UIArcBarChartSeries => !!s && typeof s === "object")
    : [];
  const legacy = seriesList.some((s) => Array.isArray(s.values));
  if (legacy) {
    const rawLabels = readReactive(props.labels, [] as string[]);
    const labels = Array.isArray(rawLabels) ? rawLabels.map((v) => String(v)) : [];
    const defs = normalizeBarSeries(seriesList, fallbackLabel);
    let maxLen = labels.length;
    for (const s of seriesList) {
      if (Array.isArray(s.values)) maxLen = Math.max(maxLen, s.values.length);
    }
    const data: BarDatumNorm[] = [];
    for (let i = 0; i < maxLen; i++) {
      const values: Record<string, number> = {};
      for (let si = 0; si < seriesList.length; si++) {
        const vals = seriesList[si].values;
        if (Array.isArray(vals) && i < vals.length) values[defs[si].key] = Number(vals[i]);
        else values[defs[si].key] = Number.NaN;
      }
      data.push({
        label: i < labels.length && labels[i] !== "" ? labels[i] : String(i + 1),
        value: Number.NaN,
        values,
      });
    }
    return { data, series: defs, legacy: true };
  }
  const rawData = readReactive(props.data, [] as UIArcBarDatum[]);
  const data: BarDatumNorm[] = [];
  if (Array.isArray(rawData)) {
    for (let i = 0; i < rawData.length; i++) {
      const d = rawData[i];
      if (!d || typeof d !== "object") continue;
      let value = 0;
      if (d.value !== undefined && d.value !== null) {
        const n = Number(d.value);
        value = Number.isFinite(n) ? n : Number.NaN;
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
  return { data, series: normalizeBarSeries(seriesList, fallbackLabel), legacy: false };
}

function barValueAt(datum: BarDatumNorm, key: string): number {
  if (datum.values) {
    const raw = datum.values[key];
    if (raw === undefined || raw === null) return 0;
    const n = Number(raw);
    return Number.isFinite(n) ? n : Number.NaN;
  }
  const n = Number(datum.value);
  return Number.isFinite(n) ? n : Number.NaN;
}

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function bandMetrics(n: number): { step: number; start: number; width: number } {
  const count = Math.max(1, n);
  const step = 1 / Math.max(1, count - BAND_INNER + 2 * BAND_OUTER);
  const start = (1 - step * (count - BAND_INNER)) * 0.5;
  const width = step * (1 - BAND_INNER);
  return { step, start, width };
}

function stackStandard(rows: number[][]): Array<Array<{ lo: number; hi: number }>> {
  let n = 0;
  for (const row of rows) n = Math.max(n, row.length);
  const out = rows.map(() => new Array<{ lo: number; hi: number }>(n));
  const valueAt = (s: number, i: number): number => {
    if (i >= rows[s].length) return 0;
    const v = rows[s][i];
    return Number.isNaN(v) ? 0 : v;
  };
  for (let i = 0; i < n; i++) {
    let up = 0;
    let down = 0;
    for (let s = 0; s < rows.length; s++) {
      const v = valueAt(s, i);
      if (v < 0) {
        out[s][i] = { lo: down + v, hi: down };
        down += v;
      } else {
        out[s][i] = { lo: up, hi: up + v };
        up += v;
      }
    }
  }
  return out;
}

/** Grouped or stacked bar chart with interactive legend and average rule. */
export function UIArcBarChart(props: UIArcBarChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const hoverIdx = signal(-1);
  const keysMoved = signal(false);
  const hiddenKeys = signal<string[]>([]);
  const tipState = createChartHoverTipState();
  const areaRef = createRef<NodeHandle>();
  const areaRect = signal<ChartRect | null>(null);
  const tipPointer = signal<{ x: number; y: number } | null>(null);
  let cancelBounds: (() => void) | null = null;

  const captureArea = (): boolean => {
    try {
      const b = areaRef.current?.bounds();
      if (b && b.width > 0 && b.height > 0) {
        areaRect.set({ x: b.x, y: b.y, width: b.width, height: b.height });
        return true;
      }
    } catch (_) {
      // native bounds are unavailable in headless unit tests
    }
    if (!cancelBounds) {
      cancelBounds = afterNextFrame(() => {
        cancelBounds = null;
        if (areaRef.current) captureArea();
      });
    }
    return false;
  };
  onCleanup(() => {
    if (cancelBounds) {
      cancelBounds();
      cancelBounds = null;
    }
  });

  const height = () => {
    const h = chartNumber(props.height, 200);
    return h > 0 ? h : 200;
  };
  const unit = () => (props.unit === undefined ? "" : String(props.unit));
  const formatValue = (value: number) =>
    props.formatValue ? props.formatValue(value) : formatChartNumber(value, unit());
  const formatBarVal = (v: number) => (Number.isFinite(v) ? formatValue(v) : "—");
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
  const seriesColor = (tk: ReturnType<typeof t>, s: BarSeriesNorm): string =>
    s.color ? resolveChartColor(tk, s.color) : chartColorAt(tk, colorList(), s.index);

  const visibleSeries = () => {
    const hidden = hiddenKeys.get();
    return normalizeBarData(props, chartLabel()).series.filter((s) => !hidden.includes(s.key));
  };

  const legendPills = (): ChartLegendPill[] => {
    const tk = t();
    return normalizeBarData(props, chartLabel()).series.map((s) => ({
      key: s.key,
      label: s.label,
      color: seriesColor(tk, s),
    }));
  };

  const toggleHidden = (key: string) => {
    const total = normalizeBarData(props, chartLabel()).series.length;
    const cur = hiddenKeys.get();
    if (cur.includes(key)) {
      hiddenKeys.set(cur.filter((k) => k !== key));
      return;
    }
    if (cur.length < total - 1) hiddenKeys.set([...cur, key]);
  };

  const model = () => {
    const { data, series } = normalizeBarData(props, chartLabel());
    const vis = visibleSeries();
    const rows: number[][] = [];
    for (const s of vis) {
      const row: number[] = [];
      for (const d of data) row.push(finiteOr(barValueAt(d, s.key), Number.NaN));
      rows.push(row);
    }
    const isStacked = Boolean(readReactive(props.stacked, false)) && rows.length > 1;
    const stacked = isStacked ? stackStandard(rows) : null;
    const segmentAt = (j: number, i: number): { lo: number; hi: number } => {
      if (stacked) return stacked[j][i] || { lo: 0, hi: 0 };
      return { lo: 0, hi: rows[j][i] };
    };
    let lo = 0;
    let hi = 0;
    let sum = 0;
    let count = 0;
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < data.length; i++) {
        const seg = segmentAt(j, i);
        if (Number.isFinite(seg.lo) && Number.isFinite(seg.hi)) {
          lo = Math.min(lo, seg.lo, seg.hi);
          hi = Math.max(hi, seg.lo, seg.hi);
          if (props.showAverage && rows.length === 1) {
            sum += seg.hi;
            count++;
          }
        }
      }
    }
    let dom = axisScale(lo, hi);
    if (props.min !== undefined || props.max !== undefined) {
      const min = props.min === undefined ? dom.min : chartNumber(props.min, dom.min);
      const max0 = props.max === undefined ? dom.max : chartNumber(props.max, dom.max);
      dom = axisScale(min, max0 > min ? max0 : min + 1);
    }
    const span = dom.max - dom.min;
    const at = (v: number) => (span > 0 ? (v - dom.min) / span : 0.5);
    const ticks =
      props.min !== undefined || props.max !== undefined
        ? dom.ticks.map((value) => ({ value, at: at(value), label: formatCompactNumber(value) }))
        : chartAxisTicks(lo, hi).ticks;
    let average = Number.NaN;
    if (count > 0) {
      let mean = sum / count;
      if (!Number.isFinite(sum)) {
        const magnitude = Math.max(-lo, hi);
        mean = 0;
        if (rows.length > 0) {
          for (const v of rows[0]) {
            if (Number.isFinite(v)) mean += v / magnitude;
          }
        }
        mean = (mean / count) * magnitude;
      }
      average = at(mean);
    }
    const marks: BarMark[] = [];
    for (let i = 0; i < data.length; i++) {
      let top = -1;
      let bottom = -1;
      for (let j = 0; j < rows.length; j++) {
        const seg = segmentAt(j, i);
        if (seg.lo === seg.hi || !Number.isFinite(seg.lo) || !Number.isFinite(seg.hi)) continue;
        let end: "top" | "bottom" = "top";
        let outer: -1 | number;
        if (rows[j][i] < 0) {
          end = "bottom";
          outer = bottom;
        } else {
          outer = top;
        }
        if (isStacked && outer >= 0) marks[outer].end = "square";
        const markIndex = marks.length;
        if (end === "bottom") bottom = markIndex;
        else top = markIndex;
        marks.push({
          category: i,
          series: j,
          lo: at(seg.lo),
          hi: at(seg.hi),
          end,
        });
      }
    }
    const labels = data.map((d) => d.label);
    const b = bandMetrics(data.length);
    return {
      data,
      series,
      vis,
      stacked: isStacked,
      dom,
      at,
      ticks,
      average,
      marks,
      labels,
      band: b,
      xs: labels.map((_, i) => b.start + b.step * i + b.width * 0.5),
    };
  };

  const describeAt = (i: number): string => {
    const m = model();
    if (i < 0 || i >= m.data.length) return "";
    const d = m.data[i];
    if (m.vis.length === 1) {
      return d.label + ": " + formatBarVal(barValueAt(d, m.vis[0].key));
    }
    const parts = m.vis.map((s) => s.label + " " + formatBarVal(barValueAt(d, s.key)));
    return d.label + ": " + parts.join(" · ");
  };
  const hoverSummary = (): string => {
    const m = model();
    const i = hoverIdx.get();
    if (i < 0 || i >= m.data.length) return "";
    const d = m.data[i];
    if (m.vis.length === 1) {
      return d.label + " · " + formatBarVal(barValueAt(d, m.vis[0].key));
    }
    const parts = m.vis.map((s) => s.label + " " + formatBarVal(barValueAt(d, s.key)));
    return d.label + " · " + parts.join(" · ");
  };

  const setHover = (next: number) => {
    if (next !== hoverIdx.get()) {
      hoverIdx.set(next);
      if (props.onHover) props.onHover(next);
    }
  };

  const selectAtX = (x: number) => {
    const m = model();
    if (m.data.length <= 0) return;
    // Bounds are unavailable in headless unit tests; the fallback keeps
    // pointer selection proportional until the first layout frame reports it.
    const w = areaRect.get()?.width || Math.max(1, chartNumber(props.width, 300));
    if (!(w > 0)) return;
    setHover(nearestIndex(m.xs, x / w));
  };

  const onPointerMove = (event: EventPayload) => {
    const x = Number(event.x);
    const wx = Number(event.windowX);
    const wy = Number(event.windowY);
    keysMoved.set(false);
    tipState.onMove();
    if (Number.isFinite(wx) && Number.isFinite(wy)) tipPointer.set({ x: wx, y: wy });
    else tipPointer.set(null);
    captureArea();
    if (Number.isFinite(x)) selectAtX(x);
  };
  const onPointerEnter = () => {
    tipState.onEnter();
    captureArea();
  };
  const onPointerLeave = () => {
    tipState.onLeave();
    tipPointer.set(null);
    if (!keysMoved.get()) setHover(-1);
  };
  const onPointer = (event: EventPayload) => {
    tipState.onPointer(event);
    captureArea();
  };
  const onFocusChange = (event: EventPayload) => {
    tipState.onFocusChange(event);
    if (Boolean(event.value)) captureArea();
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const mods = Array.isArray(event.mods) ? (event.mods as unknown[]) : [];
    if (mods.length > 0) return false;
    const n = model().data.length;
    if (n <= 0) return false;
    const key = String(event.key || "");
    const cur = hoverIdx.get();
    const move = (idx: number) => setHover(Math.max(0, Math.min(n - 1, idx)));
    switch (key) {
      case "right":
        move(cur < 0 ? 0 : cur + 1);
        break;
      case "left":
        move(cur < 0 ? n - 1 : cur - 1);
        break;
      case "home":
        move(0);
        break;
      case "end":
        move(n - 1);
        break;
      case "escape":
        if (cur < 0) return false;
        keysMoved.set(true);
        setHover(-1);
        return true;
      default:
        return false;
    }
    keysMoved.set(true);
    return true;
  };

  const layers = (): DrawLayer[] => {
    const tk = t();
    const m = model();
    const out: DrawLayer[] = [];
    if (m.data.length <= 0) return out;
    const rect = areaRect.get();
    const w = rect ? rect.width : 300;
    const h = rect ? rect.height : 170;
    const gridOn = props.showGrid !== false;
    if (gridOn) {
      for (const tick of m.ticks) {
        const y = 1 - tick.at;
        const col = tick.value === 0 ? resolveChartColor(tk, tk.border) : resolveChartColor(tk, tk.borderSubtle);
        out.push({ shape: "line", x1: 0, y1: y, x2: 1, y2: y, stroke: col, strokeWidth: 1 });
      }
    }
    const hi = hoverIdx.get();
    // Reference uses len(model.series), which contains only visible series.
    const k = Math.max(1, m.vis.length);
    const gap = 3;
    for (const mark of m.marks) {
      const i = mark.category;
      const j = mark.series;
      if (j < 0 || j >= m.vis.length) continue;
      const loFrac = m.band.start + m.band.step * i;
      const widthFrac = m.band.width;
      let x = loFrac * w;
      let bw = Math.max(2, widthFrac * w);
      if (!m.stacked) {
        bw = Math.max(2, (bw - gap * (k - 1)) / k);
        x += j * (bw + gap);
      }
      const op = hi >= 0 && hi !== i ? 0.45 : 1;
      const col = seriesColor(tk, m.vis[j]);
      const topSp = Math.max(mark.lo, mark.hi);
      const botSp = Math.min(mark.lo, mark.hi);
      const yTop = (1 - topSp) * h;
      const yBot = (1 - botSp) * h;
      const barH = Math.max(1, yBot - yTop);
      const rad = Math.min(4, bw / 2);
      const layer: DrawLayer = {
        shape: "rect",
        x: x / w,
        y: yTop / h,
        w: bw / w,
        h: barH / h,
        fill: op === 1 ? col : alpha(col, op),
      };
      if (mark.end !== "square" && rad > 0) {
        layer.radii =
          mark.end === "bottom"
            ? [0, 0, rad, rad]
            : [rad, rad, 0, 0];
      }
      out.push(layer);
    }
    if (Number.isFinite(m.average)) {
      const y = 1 - m.average;
      out.push({
        shape: "line",
        x1: 0,
        y1: y,
        x2: 1,
        y2: y,
        stroke: resolveChartColor(tk, tk.textMuted),
        strokeWidth: 1.2,
        dash: [4, 4],
        dashOffset: 0,
      });
    }
    return out;
  };

  const plotLabel = () => {
    const i = hoverIdx.get();
    if (i >= 0) {
      const d = describeAt(i);
      if (d !== "") return d;
    }
    return chartLabel();
  };
  const plotDescription = () => {
    const s = hoverSummary();
    return s !== "" ? s : chartLabel();
  };

  const activeIndex = () => {
    const n = model().data.length;
    const hi = hoverIdx.get();
    if (hi < 0 || n <= 0) return -1;
    return hi < n ? hi : -1;
  };
  const tooltipVisible = () => {
    if (tipState.tipDismissed.get()) return false;
    return tipState.hovering.get() || tipState.focusVisible.get();
  };
  const tooltipTitle = () => {
    const m = model();
    const i = activeIndex();
    return i >= 0 && i < m.data.length ? m.data[i].label : "";
  };
  const tooltipRows = (): ChartSeriesTooltipRow[] => {
    const tk = t();
    const m = model();
    const i = activeIndex();
    if (i < 0 || i >= m.data.length) return [];
    return m.vis.map((s) => ({
      key: s.key,
      label: s.label,
      color: seriesColor(tk, s),
      value: formatBarVal(barValueAt(m.data[i], s.key)),
    }));
  };

  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 14, align: "start" }),
    props.style
  );
  const emptyText = () => strOf(props.emptyText) || "No bar data";
  const rawSeriesCount = () => normalizeBarData(props, chartLabel()).series.length;
  const hasData = () => normalizeBarData(props, chartLabel()).data.length > 0;
  const showLegend = () =>
    props.showLegend !== false && props.hideLegend !== true && rawSeriesCount() > 1;

  const explicitWidth = () => {
    if (props.width === undefined) return null;
    const n = chartNumber(props.width, 0);
    return n > 0 ? Math.round(n) : null;
  };
  const leftTicks = (): ChartPlotTick[] => model().ticks;
  const bottomTicks = (): ChartPlotTick[] => {
    const m = model();
    const all = m.labels.map((label, index) => ({ index, label }));
    return thinBottomTicks(all, 8).map((tk) => ({ at: m.xs[tk.index] ?? 0, label: tk.label }));
  };

  const area = (
    <Box
      style={(): StyleSpec => ({
        position: "relative",
        w: "fill",
        minW: 0,
        minH: 0,
        grow: 1,
      })}
    >
      <Draw
        ref={(node: NodeHandle | null) => {
          areaRef.current = node;
          if (node) captureArea();
        }}
        role={undefined}
        label={plotLabel}
        description={plotDescription}
        focusable
        onPointerMove={onPointerMove}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onPointer={onPointer}
        onFocusChange={onFocusChange}
        onKeyDown={onKeyDown}
        style={(): StyleSpec => ({
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          minW: 0,
          minH: 0,
        })}
        layers={layers}
      />
    </Box>
  );

  return (
    <ChartShell
      title={props.title}
      subtitle={props.subtitle}
      label={chartLabel}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={hasData} fallback={<ChartEmptyFrame message={emptyText} height={height} />}>
        <Show when={showLegend}>
          <ChartLegendPills
            items={legendPills}
            isHidden={(key) => hiddenKeys.get().includes(key)}
            onToggle={toggleHidden}
          />
        </Show>
        <Box
          style={(): StyleSpec => {
            const ew = explicitWidth();
            return {
              w: ew === null ? "fill" : ew,
              minW: ew === null ? 0 : ew,
              shrink: 0,
            };
          }}
        >
          <ChartPlotGrid height={height} leftTicks={leftTicks} bottomTicks={bottomTicks} area={area} />
        </Box>
      </Show>
      <ChartSeriesTooltip
        visible={tooltipVisible}
        anchor={() => areaRect.get()}
        pointer={() => (tipState.hovering.get() ? tipPointer.get() : null)}
        followX
        followY={false}
        label={plotDescription}
        title={tooltipTitle}
        rows={tooltipRows}
      />
    </ChartShell>
  );
}
