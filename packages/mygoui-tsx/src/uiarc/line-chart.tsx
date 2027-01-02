// UIArc line/area chart: multi-series monotone/linear lines with gradient area
// fills, interactive legend, crosshair, keyboard scrub and pointer selection.
// Mirrors uiarc.LineChart painted through native Draw with chart.Plot axes.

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
  chartAreaCommands,
  chartAxisTicks,
  chartColorAt,
  chartLineCommands,
  chartNumber,
  formatChartNumber,
  nearestIndex,
  resolveChartColor,
  samplePositions,
  thinBottomTicks,
} from "./chart-utils";
import type { ChartPoint } from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcLinePoint {
  label: string;
  axisLabel?: string;
  values: Record<string, number>;
}

export interface UIArcLineChartSeries {
  key?: string;
  id?: string;
  name?: string;
  label?: string;
  values?: number[];
  color?: string;
  dashed?: boolean;
  area?: boolean;
}

export interface UIArcLineChartProps {
  data?: Reactive<UIArcLinePoint[]>;
  series?: Reactive<UIArcLineChartSeries[]>;
  labels?: Reactive<string[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  colors?: Reactive<string[]>;
  unit?: string;
  curve?: "monotone" | "linear";
  hideLegend?: boolean;
  showLegend?: boolean;
  showGrid?: boolean;
  formatValue?: (value: number) => string;
  onHover?: (index: number) => void;
  onSelect?: (index: number) => void;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface LineSeriesNorm {
  key: string;
  label: string;
  color?: string;
  dashed: boolean;
  area?: boolean;
  index: number;
}

interface LinePointNorm {
  label: string;
  axisLabel: string;
  values: Record<string, number>;
}

function finiteValue(v: unknown): number | null {
  if (v === undefined || v === null || v === "" || typeof v === "boolean") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function seriesKeyOf(s: UIArcLineChartSeries, index: number): string {
  return s.key || s.id || s.name || s.label || "series" + (index + 1);
}

function seriesLabelOf(s: UIArcLineChartSeries, key: string): string {
  return s.label || s.name || key;
}

function normalizeLine(props: UIArcLineChartProps): {
  points: LinePointNorm[];
  series: LineSeriesNorm[];
  legacy: boolean;
} {
  const rawSeries = readReactive(props.series, [] as UIArcLineChartSeries[]);
  const seriesList = Array.isArray(rawSeries)
    ? rawSeries.filter((s): s is UIArcLineChartSeries => !!s && typeof s === "object")
    : [];
  const legacy = seriesList.some((s) => Array.isArray(s.values));
  if (legacy) {
    const rawLabels = readReactive(props.labels, [] as string[]);
    const labels = Array.isArray(rawLabels) ? rawLabels.map((v) => String(v)) : [];
    const defs: LineSeriesNorm[] = seriesList.map((s, i) => {
      const key = seriesKeyOf(s, i);
      return {
        key,
        label: seriesLabelOf(s, key),
        color: s.color,
        dashed: Boolean(s.dashed),
        area: s.area,
        index: i,
      };
    });
    let maxLen = labels.length;
    for (const s of seriesList) {
      if (Array.isArray(s.values)) maxLen = Math.max(maxLen, s.values.length);
    }
    const points: LinePointNorm[] = [];
    for (let i = 0; i < maxLen; i++) {
      const label = i < labels.length && labels[i] !== "" ? labels[i] : String(i + 1);
      const values: Record<string, number> = {};
      for (let si = 0; si < seriesList.length; si++) {
        const vals = seriesList[si].values;
        if (Array.isArray(vals) && i < vals.length) values[defs[si].key] = Number(vals[i]);
      }
      points.push({ label, axisLabel: label, values });
    }
    return { points, series: defs, legacy: true };
  }
  const rawData = readReactive(props.data, [] as UIArcLinePoint[]);
  const points: LinePointNorm[] = [];
  if (Array.isArray(rawData)) {
    for (let i = 0; i < rawData.length; i++) {
      const p = rawData[i];
      if (!p || typeof p !== "object") continue;
      const values =
        p.values && typeof p.values === "object" ? (p.values as Record<string, number>) : {};
      points.push({
        label: p.label === undefined ? String(i + 1) : String(p.label),
        axisLabel: p.axisLabel === undefined ? "" : String(p.axisLabel),
        values,
      });
    }
  }
  const defs: LineSeriesNorm[] = seriesList.map((s, i) => {
    const key = seriesKeyOf(s, i);
    return {
      key,
      label: seriesLabelOf(s, key),
      color: s.color,
      dashed: Boolean(s.dashed),
      area: s.area,
      index: i,
    };
  });
  return { points, series: defs, legacy: false };
}

/** Multi-series line/area chart with interactive legend and floating tooltip. */
export function UIArcLineChart(props: UIArcLineChartProps = {}): unknown {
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
    const h = chartNumber(props.height, 220);
    return h > 0 ? h : 220;
  };
  const unit = () => (props.unit === undefined ? "" : String(props.unit));
  const formatValue = (value: number) =>
    props.formatValue ? props.formatValue(value) : formatChartNumber(value, unit());
  const formatDatum = (v: unknown) => {
    const n = finiteValue(v);
    return n === null ? "—" : formatValue(n);
  };
  const chartLabel = () => {
    const explicit = strOf(props.label);
    if (explicit !== "") return explicit;
    const title = strOf(props.title);
    return title !== "" ? title : "Line chart";
  };
  const colorList = () => {
    const raw = readReactive(props.colors, [] as string[]);
    return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
  };
  const seriesColor = (tk: ReturnType<typeof t>, s: LineSeriesNorm): string =>
    s.color ? resolveChartColor(tk, s.color) : chartColorAt(tk, colorList(), s.index);

  const visibleSeries = () => {
    const hidden = hiddenKeys.get();
    return normalizeLine(props).series.filter((s) => !hidden.includes(s.key));
  };

  const legendPills = (): ChartLegendPill[] => {
    const tk = t();
    return normalizeLine(props).series.map((s) => ({
      key: s.key,
      label: s.label,
      color: seriesColor(tk, s),
      dashed: s.dashed,
    }));
  };

  const toggleHidden = (key: string) => {
    const total = normalizeLine(props).series.length;
    const cur = hiddenKeys.get();
    if (cur.includes(key)) {
      hiddenKeys.set(cur.filter((k) => k !== key));
      return;
    }
    if (cur.length < total - 1) hiddenKeys.set([...cur, key]);
  };

  const model = () => {
    const { points, series } = normalizeLine(props);
    const vis = visibleSeries();
    const xs = samplePositions(points.length);
    const n = xs.length;
    let lo = 0;
    let hi = 0;
    for (const s of vis) {
      for (const pt of points) {
        const v = finiteValue(pt.values[s.key]);
        if (v === null) continue;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    let dom = axisScale(lo, hi);
    if (props.min !== undefined || props.max !== undefined) {
      const explicitMin = props.min === undefined ? dom.min : chartNumber(props.min, dom.min);
      const explicitMax = props.max === undefined ? dom.max : chartNumber(props.max, dom.max);
      const safeMax = explicitMax > explicitMin ? explicitMax : explicitMin + 1;
      dom = axisScale(explicitMin, safeMax);
    }
    const span = dom.max - dom.min;
    const at = (v: number) => (span > 0 ? (v - dom.min) / span : 0.5);
    const axis = chartAxisTicks(lo, hi);
    const ticks =
      props.min !== undefined || props.max !== undefined
        ? axis.ticks.map((tk) => ({ ...tk, at: at(tk.value) }))
        : axis.ticks;
    const curve: "linear" | "monotone" =
      props.curve === "linear" ? "linear" : props.curve === "monotone" ? "monotone" : n > 2 ? "monotone" : "linear";
    const firstKey = series.length > 0 ? series[0].key : "";
    const traces = vis.map((s) => {
      const pts: ChartPoint[] = [];
      for (let i = 0; i < n; i++) {
        const v = finiteValue(points[i].values[s.key]);
        if (v === null) continue;
        const y = at(v);
        if (!Number.isFinite(y)) continue;
        pts.push([xs[i], 1 - y]);
      }
      let filled = s.key === firstKey && vis.length <= 2;
      if (s.area !== undefined) filled = Boolean(s.area);
      return { series: s, points: pts, filled, curve, dashed: s.dashed };
    });
    const bottomTicksAll = points.map((p, i) => ({
      index: i,
      label: p.axisLabel !== "" ? p.axisLabel : p.label,
    }));
    return { points, series, vis, xs, n, dom, at, ticks, traces, bottomTicks: thinBottomTicks(bottomTicksAll, 6) };
  };

  const describeAt = (i: number): string => {
    const m = model();
    if (i < 0 || i >= m.points.length) return "";
    const pt = m.points[i];
    const parts = m.vis.map((s) => s.label + " " + formatDatum(pt.values[s.key]));
    return pt.label + ": " + parts.join(" · ");
  };
  const hoverSummary = (): string => {
    const m = model();
    const i = hoverIdx.get();
    if (i < 0 || i >= m.points.length) return "";
    const pt = m.points[i];
    const parts = m.vis.map((s) => s.label + " " + formatDatum(pt.values[s.key]));
    return pt.label + " · " + parts.join(" · ");
  };

  const setHover = (next: number) => {
    if (next !== hoverIdx.get()) {
      hoverIdx.set(next);
      if (props.onHover) props.onHover(next);
    }
  };

  const selectAtX = (x: number) => {
    const m = model();
    if (m.n <= 0) return;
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
    if (Number.isFinite(x)) {
      selectAtX(x);
      if (props.onSelect) props.onSelect(hoverIdx.get());
    }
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
    const m = model();
    const n = m.n;
    if (n <= 0) return false;
    const key = String(event.key || "");
    const cur = hoverIdx.get();
    const move = (idx: number) => {
      setHover(Math.max(0, Math.min(n - 1, idx)));
    };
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
    if (m.n <= 0 || m.traces.length === 0) return out;
    const rect = areaRect.get();
    const w = rect ? rect.width : 300;
    const h = rect ? rect.height : 180;
    const minDim = Math.max(1, Math.min(w, h));
    const gridOn = props.showGrid !== false;
    if (gridOn) {
      for (const tick of m.ticks) {
        const y = 1 - tick.at;
        const col = tick.value === 0 ? resolveChartColor(tk, tk.border) : resolveChartColor(tk, tk.borderSubtle);
        out.push({ shape: "line", x1: 0, y1: y, x2: 1, y2: y, stroke: col, strokeWidth: 1 });
      }
    }
    for (const tr of m.traces) {
      const col = seriesColor(tk, tr.series);
      if (tr.points.length === 0) continue;
      if (tr.points.length === 1) {
        const [px, py] = tr.points[0];
        out.push({ shape: "circle", cx: px, cy: py, r: 5.5 / minDim, fill: resolveChartColor(tk, tk.surface) });
        out.push({ shape: "circle", cx: px, cy: py, r: 3.5 / minDim, fill: col });
        continue;
      }
      if (tr.filled) {
        out.push({
          shape: "path",
          commands: chartAreaCommands(tr.points, tr.curve),
          fill: { type: "linear", from: alpha(col, 0.2), to: alpha(col, 0), angle: 180 },
        });
      }
      const lineLayer: DrawLayer = {
        shape: "path",
        commands: chartLineCommands(tr.points, tr.curve),
        stroke: col,
        strokeWidth: 2.2,
        lineCap: "round",
        lineJoin: "round",
      };
      if (tr.dashed) {
        lineLayer.dash = [5, 4];
        lineLayer.dashOffset = 0;
      }
      out.push(lineLayer);
    }
    const hi = hoverIdx.get();
    if (hi >= 0 && hi < m.n) {
      const x = m.xs[hi];
      out.push({
        shape: "line",
        x1: x,
        y1: 0,
        x2: x,
        y2: 1,
        stroke: resolveChartColor(tk, tk.borderStrong),
        strokeWidth: 1,
      });
      for (const s of m.vis) {
        const v = finiteValue(m.points[hi].values[s.key]);
        if (v === null) continue;
        const fy = m.at(v);
        if (!Number.isFinite(fy)) continue;
        const y = 1 - fy;
        const col = seriesColor(tk, s);
        out.push({ shape: "circle", cx: x, cy: y, r: 5.5 / minDim, fill: resolveChartColor(tk, tk.surface) });
        out.push({ shape: "circle", cx: x, cy: y, r: 3.5 / minDim, fill: col });
      }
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
    const n = model().n;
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
    return i >= 0 && i < m.points.length ? m.points[i].label : "";
  };
  const tooltipRows = (): ChartSeriesTooltipRow[] => {
    const tk = t();
    const m = model();
    const i = activeIndex();
    if (i < 0 || i >= m.points.length) return [];
    return m.vis.map((s) => ({
      key: s.key,
      label: s.label,
      color: seriesColor(tk, s),
      value: formatDatum(m.points[i].values[s.key]),
    }));
  };

  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 14, align: "start" }),
    props.style
  );
  const emptyText = () => strOf(props.emptyText) || "No series data";
  const rawSeriesCount = () => normalizeLine(props).series.length;
  const hasData = () => {
    const n = normalizeLine(props);
    return n.points.length > 0 && n.series.length > 0;
  };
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
    const xs = m.xs;
    return m.bottomTicks.map((tk) => ({ at: xs[tk.index] ?? 0, label: tk.label }));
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
              pr: 22,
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
