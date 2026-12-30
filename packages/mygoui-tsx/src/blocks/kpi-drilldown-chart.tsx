// Local LineChart enhancement for the KPI drilldown block.
//
// UIArcLineChart does not yet paint dashed series, so this block-local chart
// mirrors the reference chartShell (title/subtitle/legend/230px plot) and
// supports solid current + dashed prior series, area fill, pointer scrub and
// toggleable legend pills without changing shared UIArc sources.

import { Box, ButtonBase, Column, For, Row, Show, Svg, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { TypeScale, alpha } from "../theme";
import {
  SVG_FONT_FAMILY,
  areaPath,
  chartSoftColor,
  escapeSvgText,
  formatChartNumber,
  linePath,
  niceDomain,
  svgNumber,
} from "../uiarc/chart-utils";
import { MotionTokens } from "../theme";
import { useCompositionView } from "./shared";

export interface KpiLineSeries {
  key: string;
  label: string;
  values: number[];
  dashed?: boolean;
}

export interface KpiLineChartProps {
  title: string;
  subtitle: string;
  unit: string;
  height?: number;
  labels: string[];
  series: KpiLineSeries[];
  width: () => number;
}

function thinLabels(labels: string[], maxCount: number): string[] {
  const n = labels.length;
  if (n <= maxCount || maxCount < 2) return labels;
  const stride = Math.max(1, Math.floor((n - 1 + maxCount - 2) / (maxCount - 1)));
  const out: string[] = [];
  for (let i = 0; i < n; i += stride) out.push(labels[i]);
  if (out[out.length - 1] !== labels[n - 1]) {
    out[out.length - 1] = labels[n - 1];
  }
  return out;
}

/** Reference-aligned line chart with dashed prior series and legend pills. */
export function KpiLineChart(props: KpiLineChartProps) {
  const { t } = useCompositionView();
  const height = props.height === undefined ? 230 : props.height;
  const hidden = signal<Record<string, boolean>>({});
  const selected = signal(-1);

  const palette = () => {
    const tk = t();
    return [tk.tones.sky, tk.tones.teal, tk.tones.violet, tk.tones.amber, tk.tones.rose, tk.tones.green];
  };
  const colorOf = (index: number) => {
    const list = palette();
    return alpha(list[index % list.length], 1);
  };
  const visibleSeries = () =>
    props.series.filter((series) => !hidden.get()[series.key]);
  const pointCount = () => {
    let n = props.labels.length;
    for (const series of props.series) n = Math.max(n, series.values.length);
    return Math.max(1, n);
  };
  const isHidden = (key: string) => Boolean(hidden.get()[key]);
  const toggleHidden = (key: string) => {
    const current = hidden.get();
    const next: Record<string, boolean> = { ...current };
    if (next[key]) {
      delete next[key];
    } else {
      const hiddenCount = Object.keys(next).length;
      if (hiddenCount < props.series.length - 1) next[key] = true;
    }
    hidden.set(next);
  };

  const padding = () => ({
    left: 44,
    right: 22,
    top: 12,
    bottom: 26,
  });
  const domain = () => {
    const visible = visibleSeries();
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const series of visible) {
      for (const raw of series.values) {
        const value = Number(raw);
        if (!Number.isFinite(value)) continue;
        if (value < lo) lo = value;
        if (value > hi) hi = value;
      }
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return niceDomain(0, 1, 4);
    return niceDomain(lo, hi, 4);
  };
  const xFor = (index: number, pad: ReturnType<typeof padding>) => {
    const n = pointCount();
    const plotW = Math.max(10, props.width() - pad.left - pad.right);
    return n <= 1 ? pad.left + plotW / 2 : pad.left + (index / (n - 1)) * plotW;
  };
  const yFor = (value: number, pad: ReturnType<typeof padding>, dom: ReturnType<typeof domain>) => {
    const plotH = Math.max(10, height - pad.top - pad.bottom);
    const safeSpan = dom.max > dom.min ? dom.max - dom.min : 1;
    return pad.top + (1 - (value - dom.min) / safeSpan) * plotH;
  };
  const formatValue = (value: number) => {
    const text = formatChartNumber(value);
    return props.unit ? text + " " + props.unit : text;
  };

  const buildSvg = (): string => {
    const tk = t();
    const w = Math.max(240, props.width());
    const pad = padding();
    const dom = domain();
    const n = pointCount();
    const plotW = Math.max(10, w - pad.left - pad.right);
    const plotH = Math.max(10, height - pad.top - pad.bottom);
    const visibleKeys = new Set(visibleSeries().map((s) => s.key));
    if (visibleKeys.size === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}"></svg>`;
    }
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}">`;
    const gridColor = chartSoftColor(tk.border, 0.2);
    const zeroColor = alpha(tk.border, 1);
    const axisColor = alpha(tk.borderSubtle, 1);
    const tickColor = alpha(tk.textMuted, 1);
    for (const tick of dom.ticks) {
      const y = yFor(tick, pad, dom);
      const color = tick === 0 ? zeroColor : gridColor;
      out += `<line x1="${svgNumber(pad.left)}" y1="${svgNumber(y)}" x2="${svgNumber(pad.left + plotW)}" y2="${svgNumber(y)}" stroke="${color}" stroke-width="1"/>`;
    }
    out += `<line x1="${svgNumber(pad.left)}" y1="${svgNumber(pad.top)}" x2="${svgNumber(pad.left)}" y2="${svgNumber(pad.top + plotH)}" stroke="${axisColor}" stroke-width="1"/>`;
    out += `<line x1="${svgNumber(pad.left)}" y1="${svgNumber(pad.top + plotH)}" x2="${svgNumber(pad.left + plotW)}" y2="${svgNumber(pad.top + plotH)}" stroke="${axisColor}" stroke-width="1"/>`;
    for (const tick of dom.ticks) {
      const y = yFor(tick, pad, dom);
      out += `<text x="${svgNumber(pad.left - 8)}" y="${svgNumber(y + 3)}" fill="${tickColor}" font-size="11" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatChartNumber(tick))}</text>`;
    }
    const shownLabels = thinLabels(props.labels, 6);
    const shownSet = new Set(shownLabels);
    for (let i = 0; i < n; i++) {
      const label = props.labels[i] === undefined ? String(i + 1) : props.labels[i];
      if (!shownSet.has(label)) continue;
      const x = xFor(i, pad);
      const anchor = x <= pad.left + 1 ? "start" : x >= w - pad.right - 1 ? "end" : "middle";
      out += `<text x="${svgNumber(x)}" y="${svgNumber(height - 8)}" fill="${tickColor}" font-size="11" font-family="${SVG_FONT_FAMILY}" text-anchor="${anchor}">${escapeSvgText(label)}</text>`;
    }
    for (let si = 0; si < props.series.length; si++) {
      const series = props.series[si];
      if (!visibleKeys.has(series.key)) continue;
      const color = colorOf(si);
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < series.values.length; i++) {
        pts.push([xFor(i, pad), yFor(Number(series.values[i]), pad, dom)]);
      }
      if (pts.length === 0) continue;
      if (!series.dashed && si === 0) {
        out += `<path d="${areaPath(pts, pad.top + plotH)}" fill="${chartSoftColor(color, 0.16)}" stroke="none"/>`;
      }
      const dash = series.dashed ? ' stroke-dasharray="5 4"' : "";
      out += `<path d="${linePath(pts)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
    }
    const sel = selected.get();
    if (sel >= 0 && sel < n) {
      const sx = xFor(sel, pad);
      out += `<line x1="${svgNumber(sx)}" y1="${svgNumber(pad.top)}" x2="${svgNumber(sx)}" y2="${svgNumber(pad.top + plotH)}" stroke="${alpha(tk.borderStrong, 1)}" stroke-width="1" stroke-dasharray="3 3"/>`;
      for (let si = 0; si < props.series.length; si++) {
        const series = props.series[si];
        if (!visibleKeys.has(series.key) || sel >= series.values.length) continue;
        const color = colorOf(si);
        const sy = yFor(Number(series.values[sel]), pad, dom);
        out += `<circle cx="${svgNumber(sx)}" cy="${svgNumber(sy)}" r="4.2" fill="${color}" stroke="${alpha(tk.surface, 1)}" stroke-width="2"/>`;
      }
    }
    out += "</svg>";
    return out;
  };

  const selectAtX = (x: number) => {
    const n = pointCount();
    const pad = padding();
    const plotW = Math.max(10, props.width() - pad.left - pad.right);
    const ratio = plotW > 0 ? (x - pad.left) / plotW : 0;
    const index = Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
    if (index !== selected.get()) selected.set(index);
  };
  const onPointer = (event: EventPayload) => {
    const x = Number(event.x);
    if (Number.isFinite(x)) selectAtX(x);
  };
  const tooltipText = () => {
    const index = selected.get();
    if (index < 0 || index >= pointCount()) return "";
    const label = props.labels[index] === undefined ? String(index + 1) : props.labels[index];
    const parts: string[] = [];
    const visible = visibleSeries();
    for (const series of visible) {
      if (index >= series.values.length) continue;
      parts.push(series.label + " " + formatValue(Number(series.values[index])));
    }
    return label + " · " + parts.join(" · ");
  };
  const legendItems = () =>
    props.series.map((series, index) => ({
      key: series.key,
      label: series.label,
      dashed: Boolean(series.dashed),
      color: colorOf(index),
    }));

  return (
    <Column
      role="group"
      label={props.title}
      style={() => ({
        w: "fill",
        minW: 0,
        p: 18,
        px: 20,
        gap: 14,
        radius: 26,
        borderWidth: 1,
        borderColor: t().border,
        bg: t().surface,
        animate: { spring: MotionTokens.spring.smooth, colors: true },
      })}
    >
      <Column style={{ w: "fill", minW: 0, gap: 2 }}>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: TypeScale.base,
            fontWeight: TypeScale.headingWeight,
            noWrap: false,
          })}
        >
          {props.title}
        </Text>
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: TypeScale.xs,
            noWrap: false,
          })}
        >
          {props.subtitle}
        </Text>
      </Column>
      <Show when={() => props.series.length > 1}>
        <Row
          role="group"
          label="Chart legend"
          style={() => ({
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            wrap: true,
            gap: 8,
          })}
        >
          <For each={legendItems} key={(item: ReturnType<typeof legendItems>[number]) => item.key}>
            {(item: ReturnType<typeof legendItems>[number]) => (
              <ButtonBase
                role="button"
                label={"Toggle " + item.label}
                checked={() => !isHidden(item.key)}
                onClick={() => toggleHidden(item.key)}
                style={() => {
                  const tk = t();
                  const off = isHidden(item.key);
                  return {
                    direction: "horizontal",
                    align: "center",
                    gap: 6,
                    h: 26,
                    minH: 26,
                    px: 10,
                    py: 0,
                    radius: 9999,
                    borderWidth: 1,
                    shrink: 0,
                    cursor: "pointer",
                    bg: off ? "#00000000" : tk.surfaceMuted,
                    borderColor: off ? tk.borderSubtle : tk.border,
                    fg: off ? tk.textMuted : tk.foreground,
                    opacity: off ? 0.55 : 1,
                    hover: { borderColor: tk.borderStrong },
                    animate: { spring: MotionTokens.spring.snappy, colors: true },
                  };
                }}
              >
                <Box
                  style={() => ({
                    w: item.dashed ? 12 : 8,
                    h: item.dashed ? 2.5 : 8,
                    minW: item.dashed ? 12 : 8,
                    minH: item.dashed ? 2.5 : 8,
                    radius: item.dashed ? 1 : 4,
                    shrink: 0,
                    bg: item.color,
                  })}
                />
                <Text
                  style={() => ({
                    fg: isHidden(item.key) ? t().textMuted : t().foreground,
                    fontSize: TypeScale.xs,
                    fontWeight: TypeScale.labelWeight,
                    noWrap: true,
                  })}
                >
                  {item.label}
                </Text>
              </ButtonBase>
            )}
          </For>
        </Row>
      </Show>
      <Svg
        label="line-chart-plot"
        fit="fill"
        svg={buildSvg}
        onPointer={onPointer}
        style={() => ({
          w: "fill",
          h: height,
          minH: height,
          shrink: 0,
        })}
      />
      <Show when={() => selected.get() >= 0}>
        <Text
          style={() => ({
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
    </Column>
  );
}

export interface KpiSparklineProps {
  /** Approximate plot width in viewBox units; the SVG scales to fill its card. */
  width: () => number;
  height: number;
  /** Theme token name or color resolved against the active appearance. */
  color: Reactive<string>;
  label: Reactive<string>;
  values: () => number[];
}

/** Block-local area sparkline that fills its container and resolves SVG colors. */
export function KpiSparkline(props: KpiSparklineProps) {
  const { t } = useCompositionView();
  const height = props.height;
  const buildSvg = (): string => {
    const tk = t();
    const w = Math.max(60, props.width());
    const h = height;
    const list = props.values();
    if (list.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    let lo = Math.min(...list);
    let hi = Math.max(...list);
    if (hi === lo) {
      const pad = Math.abs(hi) * 0.08 || 1;
      lo -= pad;
      hi += pad;
    }
    const padX = 3;
    const padY = 4;
    const plotW = Math.max(1, w - padX * 2);
    const plotH = Math.max(1, h - padY * 2);
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < list.length; i++) {
      const x = list.length === 1 ? padX + plotW / 2 : padX + (i / (list.length - 1)) * plotW;
      const y = padY + (1 - (list[i] - lo) / (hi - lo)) * plotH;
      pts.push([x, y]);
    }
    const color = alpha(strOf(props.color), 1);
    const surface = alpha(tk.surface, 1);
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
    if (pts.length > 1) {
      out += `<path d="${areaPath(pts, h - 1)}" fill="${alpha(color, 0.16)}" stroke="none"/>`;
      out += `<path d="${linePath(pts)}" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const last = pts[pts.length - 1];
    out += `<circle cx="${svgNumber(last[0])}" cy="${svgNumber(last[1])}" r="4" fill="${surface}" stroke="none"/>`;
    out += `<circle cx="${svgNumber(last[0])}" cy="${svgNumber(last[1])}" r="2.6" fill="${color}" stroke="none"/>`;
    out += "</svg>";
    return out;
  };
  return (
    <Column
      role="group"
      label={props.label}
      style={{ w: "fill", minW: 0, gap: 4, align: "start" }}
    >
      <Svg
        label="sparkline-plot"
        fit="fill"
        svg={buildSvg}
        style={() => ({
          w: "fill",
          h: height,
          minH: height,
          shrink: 0,
        })}
      />
    </Column>
  );
}
