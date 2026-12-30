// UIArc bar chart: vertical/horizontal grouped or stacked bars with axes,
// grid lines, labels, legend and empty state.

import { Column, Show, Svg, windowSize } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { ChartEmptyState, ChartHeading, ChartLegend } from "./chart-parts";
import {
  SVG_FONT_FAMILY,
  chartColorAt,
  chartNumber,
  chartSoftColor,
  escapeSvgText,
  formatChartNumber,
  linearTicks,
  niceDomain,
  responsiveChartWidth,
  resolveChartColor,
  svgNumber,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export type UIArcBarChartOrientation = "vertical" | "horizontal";

export interface UIArcBarChartSeries {
  id?: string;
  name?: string;
  values: number[];
  color?: string;
}

export interface UIArcBarChartProps {
  series?: Reactive<UIArcBarChartSeries[]>;
  labels?: Reactive<string[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  orientation?: Reactive<UIArcBarChartOrientation>;
  stacked?: Reactive<boolean>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  colors?: Reactive<string[]>;
  showGrid?: boolean;
  showLegend?: boolean;
  showValues?: boolean;
  showAxes?: boolean;
  showLabels?: boolean;
  formatValue?: (value: number) => string;
  formatLabel?: (label: string, index: number) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const GRID_ALPHA = 0.2;

function readBarSeries(props: UIArcBarChartProps): UIArcBarChartSeries[] {
  const raw = readReactive(props.series, [] as UIArcBarChartSeries[]);
  if (!Array.isArray(raw)) return [];
  const out: UIArcBarChartSeries[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (item && Array.isArray(item.values)) out.push(item);
  }
  return out;
}

function readBarLabels(props: UIArcBarChartProps): string[] {
  const raw = readReactive(props.labels, [] as string[]);
  return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
}

/** Grouped or stacked vertical/horizontal bar chart driven by theme tokens. */
export function UIArcBarChart(props: UIArcBarChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  const width = () => responsiveChartWidth(viewport, props.width, 520, 240, 560);
  const height = () => Math.max(140, Math.round(chartNumber(props.height, 230)));
  const orientation = (): UIArcBarChartOrientation =>
    readReactive(props.orientation, "vertical") === "horizontal" ? "horizontal" : "vertical";
  const stacked = () => Boolean(readReactive(props.stacked, false));
  const formatValue = (value: number) => (props.formatValue ? props.formatValue(value) : formatChartNumber(value));
  const formatLabel = (label: string, index: number) =>
    props.formatLabel ? props.formatLabel(label, index) : label;

  const seriesList = () => readBarSeries(props);
  const hasData = () => seriesList().some((s) => s.values.length > 0);
  const labels = () => readBarLabels(props);
  const categoryCount = () => {
    let n = 0;
    for (const s of seriesList()) n = Math.max(n, s.values.length);
    return n;
  };
  const labelAt = (index: number) => {
    const list = labels();
    if (index >= 0 && index < list.length && list[index] !== "") return list[index];
    return String(index + 1);
  };
  const palette = () => {
    const raw = readReactive(props.colors, [] as string[]);
    return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
  };
  const colorFor = (tk: ReturnType<typeof t>, series: UIArcBarChartSeries, index: number, colors: string[]) =>
    series.color ? resolveChartColor(tk, series.color) : chartColorAt(tk, colors, index);
  const legendItems = () => {
    const tk = t();
    const colors = palette();
    return seriesList().map((series, index) => ({
      label: series.name || "Series " + (index + 1),
      color: colorFor(tk, series, index, colors),
    }));
  };

  const domain = () => {
    const list = seriesList();
    const n = categoryCount();
    let lo = 0;
    let hi = 0;
    if (stacked()) {
      for (let i = 0; i < n; i++) {
        let pos = 0;
        let neg = 0;
        for (const series of list) {
          const v = Number(series.values[i]);
          if (!Number.isFinite(v)) continue;
          if (v >= 0) pos += v;
          else neg += v;
        }
        if (pos > hi) hi = pos;
        if (neg < lo) lo = neg;
      }
    } else {
      for (const series of list) {
        for (const raw of series.values) {
          const v = Number(raw);
          if (!Number.isFinite(v)) continue;
          if (v > hi) hi = v;
          if (v < lo) lo = v;
        }
      }
    }
    const base = niceDomain(lo, hi, 4);
    const explicitMin = props.min === undefined ? undefined : chartNumber(props.min, base.min);
    const explicitMax = props.max === undefined ? undefined : chartNumber(props.max, base.max);
    if (explicitMin === undefined && explicitMax === undefined) return base;
    const min = explicitMin === undefined ? base.min : explicitMin;
    const max = explicitMax === undefined ? base.max : explicitMax;
    const safeMax = max > min ? max : min + 1;
    return { min, max: safeMax, step: (safeMax - min) / 4, ticks: linearTicks(min, safeMax, 4) };
  };

  const svg = (): string => {
    const tk = t();
    const w = width();
    const h = height();
    const list = seriesList();
    const n = categoryCount();
    const colors = palette();
    const dom = domain();
    if (n <= 0 || list.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    const horizontal = orientation() === "horizontal";
    const isStacked = stacked();
    const showAxes = props.showAxes !== false;
    const showGrid = props.showGrid !== false;
    const showLabels = props.showLabels !== false;
    const showValues = props.showValues === true;
    const span = dom.max - dom.min;
    const gridColor = chartSoftColor(tk.border, GRID_ALPHA);
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;

    const valueFrac = (v: number) => (span > 0 ? (v - dom.min) / span : 0);

    if (!horizontal) {
      const left = showAxes ? 44 : 10;
      const right = 12;
      const top = 14;
      const bottom = showAxes ? (showLabels ? 26 : 14) : 10;
      const plotW = Math.max(10, w - left - right);
      const plotH = Math.max(10, h - top - bottom);
      const yFor = (v: number) => top + (1 - valueFrac(v)) * plotH;
      const slot = plotW / n;

      if (showGrid) {
        for (const tick of dom.ticks) {
          const y = yFor(tick);
          out += `<line x1="${svgNumber(left)}" y1="${svgNumber(y)}" x2="${svgNumber(left + plotW)}" y2="${svgNumber(y)}" stroke="${gridColor}" stroke-width="1"/>`;
        }
      }
      if (showAxes) {
        out += `<line x1="${svgNumber(left)}" y1="${svgNumber(top)}" x2="${svgNumber(left)}" y2="${svgNumber(top + plotH)}" stroke="${tk.border}" stroke-width="1"/>`;
        out += `<line x1="${svgNumber(left)}" y1="${svgNumber(yFor(dom.min <= 0 && dom.max >= 0 ? 0 : dom.min))}" x2="${svgNumber(left + plotW)}" y2="${svgNumber(yFor(dom.min <= 0 && dom.max >= 0 ? 0 : dom.min))}" stroke="${tk.border}" stroke-width="1"/>`;
        for (const tick of dom.ticks) {
          out += `<text x="${svgNumber(left - 7)}" y="${svgNumber(yFor(tick) + 3)}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatValue(tick))}</text>`;
        }
      }
      if (showAxes && showLabels) {
        const maxLabels = Math.max(1, Math.floor(plotW / 42));
        const stride = n <= maxLabels ? 1 : Math.max(1, Math.ceil(n / maxLabels));
        for (let i = 0; i < n; i++) {
          if (i % stride !== 0 && i !== n - 1) continue;
          const x = left + (i + 0.5) * slot;
          out += `<text x="${svgNumber(x)}" y="${svgNumber(h - 8)}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="middle">${escapeSvgText(formatLabel(labelAt(i), i))}</text>`;
        }
      }

      if (isStacked) {
        const barW = Math.max(2, Math.min(slot * 0.62, 42));
        for (let i = 0; i < n; i++) {
          const x = left + i * slot + (slot - barW) / 2;
          let pos = 0;
          let neg = 0;
          for (let si = 0; si < list.length; si++) {
            const series = list[si];
            const raw = Number(series.values[i]);
            if (!Number.isFinite(raw) || raw === 0) continue;
            const color = colorFor(tk, series, si, colors);
            const base = raw >= 0 ? pos : neg;
            const startVal = base;
            const endVal = base + raw;
            if (raw >= 0) pos += raw;
            else neg += raw;
            const y1 = yFor(startVal);
            const y2 = yFor(endVal);
            const yTop = Math.min(y1, y2);
            const barH = Math.abs(y2 - y1);
            if (barH > 0.2) {
              out += `<rect x="${svgNumber(x)}" y="${svgNumber(yTop)}" width="${svgNumber(barW)}" height="${svgNumber(barH)}" rx="2" fill="${color}"/>`;
            }
          }
          if (showValues) {
            const topValue = pos + neg;
            const sample = list[0];
            if (sample) {
              const dt = yFor(topValue);
              out += `<text x="${svgNumber(x + barW / 2)}" y="${svgNumber(dt - 3)}" fill="${tk.textSecondary}" font-size="9" font-family="${SVG_FONT_FAMILY}" text-anchor="middle">${escapeSvgText(formatValue(topValue))}</text>`;
            }
          }
        }
      } else {
        const m = list.length;
        const groupInner = slot * 0.72;
        const gap = m > 1 ? 2 : 0;
        const barW = Math.max(1, groupInner / m - (gap * (m - 1)) / m);
        const zeroY = yFor(0);
        for (let i = 0; i < n; i++) {
          const groupX = left + i * slot + (slot - (barW * m + gap * (m - 1))) / 2;
          for (let si = 0; si < m; si++) {
            const series = list[si];
            const raw = Number(series.values[i]);
            const v = Number.isFinite(raw) ? raw : 0;
            const color = colorFor(tk, series, si, colors);
            const x = groupX + si * (barW + gap);
            const yv = yFor(v);
            const yTop = Math.min(zeroY, yv);
            const barH = Math.abs(zeroY - yv);
            if (barH > 0.2) {
              out += `<rect x="${svgNumber(x)}" y="${svgNumber(yTop)}" width="${svgNumber(barW)}" height="${svgNumber(barH)}" rx="2" fill="${color}"/>`;
            }
            if (showValues) {
              out += `<text x="${svgNumber(x + barW / 2)}" y="${svgNumber(Math.min(zeroY, yv) - 3)}" fill="${tk.textSecondary}" font-size="9" font-family="${SVG_FONT_FAMILY}" text-anchor="middle">${escapeSvgText(formatValue(v))}</text>`;
            }
          }
        }
      }
    } else {
      const left = showAxes ? 78 : 10;
      const right = 16;
      const top = 10;
      const bottom = showAxes && showLabels ? 24 : 10;
      const plotW = Math.max(10, w - left - right);
      const plotH = Math.max(10, h - top - bottom);
      const xFor = (v: number) => left + valueFrac(v) * plotW;
      const slot = plotH / n;

      if (showGrid) {
        for (const tick of dom.ticks) {
          const x = xFor(tick);
          out += `<line x1="${svgNumber(x)}" y1="${svgNumber(top)}" x2="${svgNumber(x)}" y2="${svgNumber(top + plotH)}" stroke="${gridColor}" stroke-width="1"/>`;
        }
      }
      if (showAxes) {
        out += `<line x1="${svgNumber(xFor(dom.min <= 0 && dom.max >= 0 ? 0 : dom.min))}" y1="${svgNumber(top)}" x2="${svgNumber(xFor(dom.min <= 0 && dom.max >= 0 ? 0 : dom.min))}" y2="${svgNumber(top + plotH)}" stroke="${tk.border}" stroke-width="1"/>`;
        out += `<line x1="${svgNumber(left)}" y1="${svgNumber(top + plotH)}" x2="${svgNumber(left + plotW)}" y2="${svgNumber(top + plotH)}" stroke="${tk.border}" stroke-width="1"/>`;
        for (const tick of dom.ticks) {
          out += `<text x="${svgNumber(xFor(tick))}" y="${svgNumber(h - 6)}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="middle">${escapeSvgText(formatValue(tick))}</text>`;
        }
        for (let i = 0; i < n; i++) {
          const y = top + (i + 0.5) * slot + 3;
          out += `<text x="${svgNumber(left - 8)}" y="${svgNumber(y)}" fill="${tk.textSecondary}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatLabel(labelAt(i), i))}</text>`;
        }
      }

      if (isStacked) {
        const barH = Math.max(2, Math.min(slot * 0.62, 32));
        for (let i = 0; i < n; i++) {
          const y = top + i * slot + (slot - barH) / 2;
          let pos = 0;
          let neg = 0;
          for (let si = 0; si < list.length; si++) {
            const series = list[si];
            const raw = Number(series.values[i]);
            if (!Number.isFinite(raw) || raw === 0) continue;
            const color = colorFor(tk, series, si, colors);
            const base = raw >= 0 ? pos : neg;
            const startVal = base;
            const endVal = base + raw;
            if (raw >= 0) pos += raw;
            else neg += raw;
            const x1 = xFor(startVal);
            const x2 = xFor(endVal);
            const xLeft = Math.min(x1, x2);
            const barW = Math.abs(x2 - x1);
            if (barW > 0.2) {
              out += `<rect x="${svgNumber(xLeft)}" y="${svgNumber(y)}" width="${svgNumber(barW)}" height="${svgNumber(barH)}" rx="2" fill="${color}"/>`;
            }
          }
          if (showValues) {
            const total = pos + neg;
            out += `<text x="${svgNumber(xFor(total) + 4)}" y="${svgNumber(y + barH / 2 + 3)}" fill="${tk.textSecondary}" font-size="9" font-family="${SVG_FONT_FAMILY}" text-anchor="start">${escapeSvgText(formatValue(total))}</text>`;
          }
        }
      } else {
        const m = list.length;
        const groupInner = slot * 0.72;
        const gap = m > 1 ? 2 : 0;
        const barH = Math.max(1, groupInner / m - (gap * (m - 1)) / m);
        const zeroX = xFor(0);
        for (let i = 0; i < n; i++) {
          const groupY = top + i * slot + (slot - (barH * m + gap * (m - 1))) / 2;
          for (let si = 0; si < m; si++) {
            const series = list[si];
            const raw = Number(series.values[i]);
            const v = Number.isFinite(raw) ? raw : 0;
            const color = colorFor(tk, series, si, colors);
            const y = groupY + si * (barH + gap);
            const xv = xFor(v);
            const xLeft = Math.min(zeroX, xv);
            const barW = Math.abs(xv - zeroX);
            if (barW > 0.2) {
              out += `<rect x="${svgNumber(xLeft)}" y="${svgNumber(y)}" width="${svgNumber(barW)}" height="${svgNumber(barH)}" rx="2" fill="${color}"/>`;
            }
            if (showValues) {
              const labelX = v >= 0 ? xv + 4 : xv - 4;
              const anchor = v >= 0 ? "start" : "end";
              out += `<text x="${svgNumber(labelX)}" y="${svgNumber(y + barH / 2 + 3)}" fill="${tk.textSecondary}" font-size="9" font-family="${SVG_FONT_FAMILY}" text-anchor="${anchor}">${escapeSvgText(formatValue(v))}</text>`;
            }
          }
        }
      }
    }
    out += "</svg>";
    return out;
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
      label={() => strOf(props.label) || strOf(props.title) || "Bar chart"}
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
          label="bar-chart-plot"
          fit="fill"
          svg={svg}
          style={(): StyleSpec => ({
            w: width(),
            h: height(),
            minH: height(),
            shrink: 0,
          })}
        />
      </Show>
      <ChartLegend items={legendItems} show={props.showLegend !== false} />
    </Column>
  );
}
