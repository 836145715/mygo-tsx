// UIArc line/area chart: multi-series monotone/linear lines with gradient area
// fills, interactive toggle legend, floating tooltip, keyboard scrub and
// pointer selection. Mirrors uiarc.LineChart.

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
  curveAreaPath,
  curvePath,
  escapeSvgText,
  formatChartNumber,
  formatCompactNumber,
  resolveChartColor,
  responsiveChartWidth,
  samplePositions,
  svgNumber,
  thinBottomTicks,
  type IndexedTick,
} from "./chart-utils";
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

let chartInstanceId = 0;

function seriesKeyOf(series: UIArcLineChartSeries, index: number): string {
  return (
    series.key ||
    series.id ||
    series.name ||
    series.label ||
    "series" + (index + 1)
  );
}

function seriesLabelOf(series: UIArcLineChartSeries, key: string): string {
  return series.label || series.name || key;
}

function readRawSeries(props: UIArcLineChartProps): UIArcLineChartSeries[] {
  const raw = readReactive(props.series, [] as UIArcLineChartSeries[]);
  if (!Array.isArray(raw)) return [];
  const out: UIArcLineChartSeries[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (item && typeof item === "object") out.push(item);
  }
  return out;
}

function readRawLabels(props: UIArcLineChartProps): string[] {
  const raw = readReactive(props.labels, [] as string[]);
  return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
}

function normalizePoints(props: UIArcLineChartProps): {
  points: UIArcLinePoint[];
  series: UIArcLineChartSeries[];
  keys: string[];
  labels: string[];
  legacy: boolean;
} {
  const rawSeries = readRawSeries(props);
  const legacy = rawSeries.some((s) => Array.isArray(s.values));
  if (legacy) {
    const labels = readRawLabels(props);
    const keys = rawSeries.map((s, i) => seriesKeyOf(s, i));
    let maxLen = 0;
    for (const s of rawSeries) maxLen = Math.max(maxLen, Array.isArray(s.values) ? s.values.length : 0);
    const points: UIArcLinePoint[] = [];
    for (let i = 0; i < maxLen; i++) {
      const label = i < labels.length && labels[i] !== "" ? labels[i] : String(i + 1);
      const values: Record<string, number> = {};
      for (let si = 0; si < rawSeries.length; si++) {
        const vals = rawSeries[si].values;
        if (Array.isArray(vals) && i < vals.length) values[keys[si]] = Number(vals[i]);
      }
      points.push({ label, axisLabel: label, values });
    }
    return { points, series: rawSeries, keys, labels, legacy: true };
  }
  const rawData = readReactive(props.data, [] as UIArcLinePoint[]);
  const points: UIArcLinePoint[] = [];
  if (Array.isArray(rawData)) {
    for (let i = 0; i < rawData.length; i++) {
      const p = rawData[i];
      if (!p || typeof p !== "object") continue;
      const values = p.values && typeof p.values === "object" ? p.values : {};
      points.push({
        label: p.label === undefined ? String(i + 1) : String(p.label),
        axisLabel: p.axisLabel === undefined ? undefined : String(p.axisLabel),
        values,
      });
    }
  }
  const keys = rawSeries.map((s, i) => seriesKeyOf(s, i));
  return { points, series: rawSeries, keys, labels: points.map((p) => p.axisLabel || p.label), legacy: false };
}

function finiteValue(v: unknown): number | null {
  if (v === undefined || v === null || v === "" || typeof v === "boolean") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Multi-series line/area chart with interactive legend and floating tooltip. */
export function UIArcLineChart(props: UIArcLineChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  const uid = ++chartInstanceId;
  const hoverIdx = signal(-1);
  const hoverX = signal(0);
  const hoverY = signal(0);
  const hovering = signal(false);
  const hiddenKeys = signal<string[]>([]);

  const width = () => responsiveChartWidth(viewport, props.width, 520, 240, 560);
  const height = () => Math.max(140, Math.round(chartNumber(props.height, 220)));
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
  const seriesColor = (tk: ReturnType<typeof t>, series: UIArcLineChartSeries, index: number): string =>
    series.color ? resolveChartColor(tk, series.color) : chartColorAt(tk, colorList(), index);

  const visibleSeries = () => {
    const raw = readRawSeries(props);
    const hidden = hiddenKeys.get();
    const out: Array<{ series: UIArcLineChartSeries; index: number; key: string; label: string }> = [];
    for (let i = 0; i < raw.length; i++) {
      const key = seriesKeyOf(raw[i], i);
      if (hidden.includes(key)) continue;
      out.push({ series: raw[i], index: i, key, label: seriesLabelOf(raw[i], key) });
    }
    return out;
  };

  const legendPills = (): ChartLegendPill[] => {
    const tk = t();
    const raw = readRawSeries(props);
    return raw.map((series, index) => {
      const key = seriesKeyOf(series, index);
      return {
        key,
        label: seriesLabelOf(series, key),
        color: seriesColor(tk, series, index),
        dashed: Boolean(series.dashed),
      };
    });
  };

  const toggleHidden = (key: string) => {
    const raw = readRawSeries(props);
    const cur = hiddenKeys.get();
    if (cur.includes(key)) {
      hiddenKeys.set(cur.filter((k) => k !== key));
      return;
    }
    if (cur.length < raw.length - 1) hiddenKeys.set([...cur, key]);
  };

  const axisDomain = () => {
    const { points, keys } = normalizePoints(props);
    const hidden = hiddenKeys.get();
    let lo = 0;
    let hi = 0;
    for (let si = 0; si < keys.length; si++) {
      const key = keys[si];
      if (hidden.includes(key)) continue;
      for (let i = 0; i < points.length; i++) {
        const v = finiteValue(points[i].values[key]);
        if (v === null) continue;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    const base = axisScale(lo, hi);
    const explicitMin = props.min === undefined ? undefined : chartNumber(props.min, base.min);
    const explicitMax = props.max === undefined ? undefined : chartNumber(props.max, base.max);
    if (explicitMin === undefined && explicitMax === undefined) return base;
    const min = explicitMin === undefined ? base.min : explicitMin;
    const max = explicitMax === undefined ? base.max : explicitMax;
    const safeMax = max > min ? max : min + 1;
    return axisScale(min, safeMax);
  };

  const pad = () => {
    const left = 46;
    const right = 22;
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

  const svg = (): string => {
    const tk = t();
    const w = width();
    const h = height();
    const { points, series, keys } = normalizePoints(props);
    const n = points.length;
    if (n === 0 || series.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    const padBox = pad();
    const dom = axisDomain();
    const xs = samplePositions(n);
    const xPos = (i: number) => padBox.left + xs[i] * padBox.plotW;
    const yPos = (v: number) =>
      padBox.top + (1 - (v - dom.min) / (dom.max - dom.min)) * padBox.plotH;
    const hidden = hiddenKeys.get();
    const vis: Array<{ series: UIArcLineChartSeries; index: number; key: string; label: string }> = [];
    for (let i = 0; i < series.length; i++) {
      const key = keys[i];
      if (hidden.includes(key)) continue;
      vis.push({ series: series[i], index: i, key, label: seriesLabelOf(series[i], key) });
    }
    const curve = props.curve === "linear" ? "linear" : "monotone";
    const smooth = n > 2 && curve === "monotone";
    const showGrid = props.showGrid !== false;
    const bottomAll: IndexedTick[] = points.map((p, i) => ({
      index: i,
      label: p.axisLabel !== undefined && p.axisLabel !== "" ? p.axisLabel : p.label,
    }));
    const bottomTicks = thinBottomTicks(bottomAll, 6);
    const defs: string[] = [];
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;

    // Horizontal grid: BorderSubtle except the zero line uses Border.
    if (showGrid) {
      for (const tick of dom.ticks) {
        const y = yPos(tick);
        const color = Math.abs(tick) < 1e-9 ? resolveChartColor(tk, tk.border) : resolveChartColor(tk, tk.borderSubtle);
        out += `<line x1="${svgNumber(padBox.left)}" y1="${svgNumber(y)}" x2="${svgNumber(padBox.left + padBox.plotW)}" y2="${svgNumber(y)}" stroke="${color}" stroke-width="1"/>`;
      }
    }
    // Left axis ticks: 11px compact numbers, muted.
    const muted = resolveChartColor(tk, tk.textMuted);
    for (const tick of dom.ticks) {
      const y = yPos(tick);
      out += `<text x="${svgNumber(padBox.left - 8)}" y="${svgNumber(y + 4)}" fill="${muted}" font-size="11" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatCompactNumber(tick))}</text>`;
    }
    // Bottom ticks (thinned <=6).
    for (const tick of bottomTicks) {
      const x = xPos(tick.index);
      out += `<text x="${svgNumber(x)}" y="${svgNumber(h - 6)}" fill="${muted}" font-size="11" font-family="${SVG_FONT_FAMILY}" text-anchor="middle">${escapeSvgText(tick.label)}</text>`;
    }
    const surface = resolveChartColor(tk, tk.surface);
    const borderStrong = resolveChartColor(tk, tk.borderStrong);

    // Series traces
    for (const entry of vis) {
      const { series: s, index: origIndex, key } = entry;
      const color = seriesColor(tk, s, origIndex);
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < n; i++) {
        const v = finiteValue(points[i].values[key]);
        if (v === null) continue;
        const y = yPos(v);
        if (!Number.isFinite(y)) continue;
        pts.push([xPos(i), y]);
      }
      // First series when <=2 series visible defaults to area fill.
      let filled = entry.key === keys.find((k) => !hidden.includes(k)) && vis.length <= 2;
      if (s.area !== undefined) filled = Boolean(s.area);
      if (pts.length === 0) {
        continue;
      }
      if (pts.length === 1) {
        const [px, py] = pts[0];
        out += `<circle cx="${svgNumber(px)}" cy="${svgNumber(py)}" r="5.5" fill="${surface}"/>`;
        out += `<circle cx="${svgNumber(px)}" cy="${svgNumber(py)}" r="3.5" fill="${color}"/>`;
      } else {
        if (filled) {
          const gradId = `chart-grad-${uid}-${origIndex}`;
          defs.push(
            `<linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.20"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`
          );
          const area = curveAreaPath(pts, padBox.top + padBox.plotH, curve, smooth);
          out += `<path d="${area}" fill="url(#${gradId})" stroke="none"/>`;
        }
        const line = curvePath(pts, curve, smooth);
        const dash = s.dashed ? ` stroke-dasharray="5 4"` : "";
        out += `<path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
      }
    }

    // Hover crosshair + rings
    const hi = hoverIdx.get();
    if (hi >= 0 && hi < n) {
      const x = xPos(hi);
      out += `<line x1="${svgNumber(x)}" y1="${svgNumber(padBox.top)}" x2="${svgNumber(x)}" y2="${svgNumber(padBox.top + padBox.plotH)}" stroke="${borderStrong}" stroke-width="1"/>`;
      for (const entry of vis) {
        const v = finiteValue(points[hi].values[entry.key]);
        if (v === null) continue;
        const y = yPos(v);
        if (!Number.isFinite(y)) continue;
        const color = seriesColor(tk, entry.series, entry.index);
        out += `<circle cx="${svgNumber(x)}" cy="${svgNumber(y)}" r="5.5" fill="${surface}"/>`;
        out += `<circle cx="${svgNumber(x)}" cy="${svgNumber(y)}" r="3.5" fill="${color}"/>`;
      }
    }
    if (defs.length > 0) out = out.replace(">", "><defs>" + defs.join("") + "</defs>");
    out += "</svg>";
    return out;
  };

  const activeIndex = () => {
    const { points } = normalizePoints(props);
    const n = points.length;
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
    const { points } = normalizePoints(props);
    const n = points.length;
    if (n <= 0) return;
    const padBox = pad();
    const ratio = padBox.plotW > 0 ? (x - padBox.left) / padBox.plotW : 0;
    const index = Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
    setHover(index);
    if (props.onSelect) props.onSelect(index);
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
    const { points } = normalizePoints(props);
    const n = points.length;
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
    const hi = hoverIdx.get();
    const baseX = hovering.get() ? hoverX.get() : hi >= 0 ? padBox.left + samplePositions(normalizePoints(props).points.length)[Math.min(hi, normalizePoints(props).points.length - 1)] * padBox.plotW : 0;
    return Math.max(0, Math.min(Math.max(0, w - 290), baseX + 14));
  };
  const tooltipY = () => {
    const h = height();
    if (hovering.get()) return Math.max(0, Math.min(Math.max(0, h - 90), hoverY.get() - 12));
    return 12;
  };
  const tooltipTitle = () => {
    const { points } = normalizePoints(props);
    const i = activeIndex();
    if (i < 0 || i >= points.length) return "";
    return points[i].label;
  };
  const tooltipRows = () => {
    const tk = t();
    const { points } = normalizePoints(props);
    const i = activeIndex();
    if (i < 0 || i >= points.length) return [];
    return visibleSeries().map((entry) => ({
      key: entry.key,
      label: entry.label,
      color: seriesColor(tk, entry.series, entry.index),
      value: formatDatum(points[i].values[entry.key]),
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
  const emptyText = () => strOf(props.emptyText) || "No series data";
  const hasData = () => {
    const { points, series } = normalizePoints(props);
    return points.length > 0 && series.length > 0;
  };
  const showLegend = () =>
    props.showLegend !== false && props.hideLegend !== true && readRawSeries(props).length > 1;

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
            label="line-chart-plot"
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
