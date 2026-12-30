// UIArc line/area chart: multi-series lines with optional area fill, grid,
// axes, labels, legend, empty state and pointer-driven point selection.

import { Column, Show, Svg, Text, signal, windowSize } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { ChartEmptyState, ChartHeading, ChartLegend } from "./chart-parts";
import {
  SVG_FONT_FAMILY,
  areaPath,
  chartColorAt,
  chartNumber,
  chartSoftColor,
  escapeSvgText,
  formatChartNumber,
  linePath,
  linearTicks,
  niceDomain,
  responsiveChartWidth,
  resolveChartColor,
  svgNumber,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcLineChartSeries {
  id?: string;
  name?: string;
  values: number[];
  color?: string;
  area?: boolean;
}

export interface UIArcLineChartProps {
  series?: Reactive<UIArcLineChartSeries[]>;
  labels?: Reactive<string[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  colors?: Reactive<string[]>;
  area?: boolean;
  showGrid?: boolean;
  showPoints?: boolean;
  showLegend?: boolean;
  showAxes?: boolean;
  showLabels?: boolean;
  tooltip?: boolean;
  formatValue?: (value: number) => string;
  formatLabel?: (label: string, index: number) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  onSelect?: (index: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const GRID_COLOR_ALPHA = 0.2;

function readSeriesList(props: UIArcLineChartProps): UIArcLineChartSeries[] {
  const raw = readReactive(props.series, [] as UIArcLineChartSeries[]);
  if (!Array.isArray(raw)) return [];
  const out: UIArcLineChartSeries[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (item && Array.isArray(item.values)) out.push(item);
  }
  return out;
}

function readLabels(props: UIArcLineChartProps): string[] {
  const raw = readReactive(props.labels, [] as string[]);
  return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
}

function seriesValues(series: UIArcLineChartSeries): number[] {
  return series.values.map((v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  });
}

/** Multi-series line/area chart with axes, grid, legend and point selection. */
export function UIArcLineChart(props: UIArcLineChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  const selected = signal(-1);
  const width = () => responsiveChartWidth(viewport, props.width, 520, 240, 560);
  const height = () => Math.max(140, Math.round(chartNumber(props.height, 230)));
  const formatValue = (value: number) => (props.formatValue ? props.formatValue(value) : formatChartNumber(value));
  const formatLabel = (label: string, index: number) =>
    props.formatLabel ? props.formatLabel(label, index) : label;

  const seriesList = () => readSeriesList(props);
  const hasData = () => seriesList().some((s) => s.values.length > 0);
  const labels = () => readLabels(props);
  const maxLength = () => {
    let n = 0;
    for (const s of seriesList()) n = Math.max(n, s.values.length);
    return n;
  };
  const labelAt = (index: number) => {
    const list = labels();
    if (index >= 0 && index < list.length && list[index] !== "") return list[index];
    return String(index + 1);
  };
  const legendItems = () => {
    const tk = t();
    const list = seriesList();
    const rawColors = readReactive(props.colors, [] as string[]);
    const palette = Array.isArray(rawColors) ? rawColors.map((v) => String(v)) : [];
    return list.map((series, index) => ({
      label: series.name || "Series " + (index + 1),
      color: series.color
        ? resolveChartColor(tk, series.color)
        : chartColorAt(tk, palette, index),
    }));
  };

  const padding = () => {
    const showAxes = props.showAxes !== false;
    const showLabels = props.showLabels !== false;
    const left = showAxes ? 44 : 10;
    const right = 12;
    const top = 12;
    const bottom = showAxes ? (showLabels ? 26 : 14) : 10;
    return { left, right, top, bottom, plotW: Math.max(10, width() - left - right), plotH: Math.max(10, height() - top - bottom) };
  };

  const domain = () => {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const series of seriesList()) {
      for (const v of seriesValues(series)) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 1, step: 1, ticks: [0, 1] };
    const base = niceDomain(lo, hi, 4);
    const explicitMin = props.min === undefined ? undefined : chartNumber(props.min, base.min);
    const explicitMax = props.max === undefined ? undefined : chartNumber(props.max, base.max);
    if (explicitMin === undefined && explicitMax === undefined) return base;
    const min = explicitMin === undefined ? base.min : explicitMin;
    const max = explicitMax === undefined ? base.max : explicitMax;
    const safeMax = max > min ? max : min + 1;
    const ticks = linearTicks(min, safeMax, 4);
    return { min, max: safeMax, step: (safeMax - min) / 4, ticks };
  };

  const xFor = (index: number, n: number, pad: ReturnType<typeof padding>) =>
    n <= 1 ? pad.left + pad.plotW / 2 : pad.left + (index / (n - 1)) * pad.plotW;
  const yFor = (value: number, pad: ReturnType<typeof padding>, dom: ReturnType<typeof domain>) =>
    pad.top + (1 - (value - dom.min) / (dom.max - dom.min)) * pad.plotH;

  const svg = (): string => {
    const tk = t();
    const w = width();
    const h = height();
    const pad = padding();
    const dom = domain();
    const n = maxLength();
    const list = seriesList();
    const rawColors = readReactive(props.colors, [] as string[]);
    const palette = Array.isArray(rawColors) ? rawColors.map((v) => String(v)) : [];
    if (n <= 0 || list.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
    const showAxes = props.showAxes !== false;
    const showGrid = props.showGrid !== false;
    const showLabels = props.showLabels !== false;
    const showPoints = props.showPoints !== false;
    const gridColor = chartSoftColor(tk.border, GRID_COLOR_ALPHA);

    if (showGrid) {
      for (const tick of dom.ticks) {
        const y = yFor(tick, pad, dom);
        out += `<line x1="${svgNumber(pad.left)}" y1="${svgNumber(y)}" x2="${svgNumber(pad.left + pad.plotW)}" y2="${svgNumber(y)}" stroke="${gridColor}" stroke-width="1"/>`;
      }
    }
    if (showAxes) {
      out += `<line x1="${svgNumber(pad.left)}" y1="${svgNumber(pad.top)}" x2="${svgNumber(pad.left)}" y2="${svgNumber(pad.top + pad.plotH)}" stroke="${tk.border}" stroke-width="1"/>`;
      out += `<line x1="${svgNumber(pad.left)}" y1="${svgNumber(pad.top + pad.plotH)}" x2="${svgNumber(pad.left + pad.plotW)}" y2="${svgNumber(pad.top + pad.plotH)}" stroke="${tk.border}" stroke-width="1"/>`;
      for (const tick of dom.ticks) {
        const y = yFor(tick, pad, dom);
        out += `<text x="${svgNumber(pad.left - 7)}" y="${svgNumber(y + 3)}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatValue(tick))}</text>`;
      }
    }
    if (showAxes && showLabels && n > 0) {
      const maxLabels = Math.max(2, Math.min(n, Math.floor(pad.plotW / 56)));
      const stride = n <= maxLabels ? 1 : Math.max(1, Math.ceil((n - 1) / Math.max(1, maxLabels - 1)));
      for (let i = 0; i < n; i++) {
        if (n > maxLabels && i !== n - 1 && i % stride !== 0) continue;
        const x = xFor(i, n, pad);
        const anchor = i === 0 ? "start" : i === n - 1 ? "end" : "middle";
        out += `<text x="${svgNumber(x)}" y="${svgNumber(h - 8)}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="${anchor}">${escapeSvgText(formatLabel(labelAt(i), i))}</text>`;
      }
    }

    for (let si = 0; si < list.length; si++) {
      const series = list[si];
      const values = seriesValues(series);
      const color = series.color ? resolveChartColor(tk, series.color) : chartColorAt(tk, palette, si);
      const points: Array<[number, number]> = [];
      for (let i = 0; i < values.length; i++) {
        points.push([xFor(i, n, pad), yFor(values[i], pad, dom)]);
      }
      if (points.length === 0) continue;
      const areaOn = series.area === true || (series.area === undefined && props.area === true);
      if (areaOn) {
        const path = areaPath(points, pad.top + pad.plotH);
        out += `<path d="${path}" fill="${chartSoftColor(color, 0.16)}" stroke="none"/>`;
      }
      out += `<path d="${linePath(points)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (showPoints && n <= 32) {
        for (const [px, py] of points) {
          out += `<circle cx="${svgNumber(px)}" cy="${svgNumber(py)}" r="2.6" fill="${color}" stroke="${tk.surface}" stroke-width="1"/>`;
        }
      }
    }

    const sel = selected.get();
    if (props.tooltip !== false && sel >= 0 && sel < n) {
      const sx = xFor(sel, n, pad);
      out += `<line x1="${svgNumber(sx)}" y1="${svgNumber(pad.top)}" x2="${svgNumber(sx)}" y2="${svgNumber(pad.top + pad.plotH)}" stroke="${tk.borderStrong}" stroke-width="1" stroke-dasharray="3 3"/>`;
      for (let si = 0; si < list.length; si++) {
        const series = list[si];
        const values = seriesValues(series);
        if (sel >= values.length) continue;
        const color = series.color ? resolveChartColor(tk, series.color) : chartColorAt(tk, palette, si);
        const sy = yFor(values[sel], pad, dom);
        out += `<circle cx="${svgNumber(sx)}" cy="${svgNumber(sy)}" r="4.2" fill="${color}" stroke="${tk.surface}" stroke-width="2"/>`;
      }
    }
    out += "</svg>";
    return out;
  };

  const selectedIndex = () => {
    const sel = selected.get();
    const n = maxLength();
    if (sel < 0 || n <= 0) return -1;
    return Math.min(sel, n - 1);
  };

  const selectAtX = (x: number) => {
    const n = maxLength();
    if (n <= 0) return;
    const pad = padding();
    const ratio = pad.plotW > 0 ? (x - pad.left) / pad.plotW : 0;
    const index = Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
    if (index !== selected.get()) {
      selected.set(index);
      if (props.onSelect) props.onSelect(index);
    }
  };

  const onPointer = (event: EventPayload) => {
    if (props.tooltip === false) return;
    const x = Number(event.x);
    if (Number.isFinite(x)) selectAtX(x);
  };

  const tooltipText = () => {
    const index = selectedIndex();
    if (index < 0) return "";
    const parts: string[] = [];
    const list = seriesList();
    for (let i = 0; i < list.length; i++) {
      const series = list[i];
      if (index >= series.values.length) continue;
      const name = series.name || "Series " + (i + 1);
      const value = Number(series.values[index]);
      parts.push(name + " " + formatValue(Number.isFinite(value) ? value : 0));
    }
    return formatLabel(labelAt(index), index) + " · " + parts.join(" · ");
  };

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
  const emptyText = () => strOf(props.emptyText) || "No data";
  return (
    <Column
      role="group"
      label={() => strOf(props.label) || strOf(props.title) || "Line chart"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <ChartHeading title={props.title} subtitle={props.subtitle} />
      <Show
        when={hasData}
        fallback={<ChartEmptyState text={emptyText} minHeight={height()} />}
      >
        <Svg
          label="line-chart-plot"
          fit="fill"
          svg={svg}
          onPointer={onPointer}
          onPointerMove={onPointer}
          style={(): StyleSpec => ({
            w: width(),
            h: height(),
            minH: height(),
            shrink: 0,
          })}
        />
        <Show when={() => props.tooltip !== false && selectedIndex() >= 0}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontSize: 11,
              fontWeight: 500,
              fontFeatures: "tnum",
              noWrap: false,
            })}
          >
            {() => tooltipText()}
          </Text>
        </Show>
      </Show>
      <ChartLegend items={legendItems} show={props.showLegend !== false} />
    </Column>
  );
}
