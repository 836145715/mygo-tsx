// UIArc sparkline: compact monotone trend curve with optional gradient area
// fill, semantic tones, end ring dot and interactive pointer/keyboard scrub.

import { Box, Show, Svg, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ChartTooltipBox } from "./chart-parts";
import {
  chartNumber,
  chartToneColor,
  curveAreaPath,
  curvePath,
  formatChartNumber,
  resolveChartColor,
  samplePositions,
  svgNumber,
  type ChartTone,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcSparklineProps {
  values?: Reactive<number[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  tone?: ChartTone;
  color?: Reactive<string>;
  area?: Reactive<boolean>;
  interactive?: boolean;
  labels?: string[];
  formatValue?: (value: number) => string;
  showDot?: Reactive<boolean>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

let sparkId = 0;

function readSparkValues(props: UIArcSparklineProps): number[] {
  const raw = readReactive(props.values, [] as number[]);
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i] === undefined || raw[i] === null ? NaN : Number(raw[i]);
    out.push(Number.isFinite(n) ? n : NaN);
  }
  return out;
}

function finiteOrNull(v: number): number | null {
  return Number.isFinite(v) ? v : null;
}

/** Mini trend sparkline with monotone curve, gradient area and optional scrub. */
export function UIArcSparkline(props: UIArcSparklineProps = {}): unknown {
  const { t } = uiarcTheme();
  const uid = ++sparkId;
  const width = () => Math.max(16, Math.round(chartNumber(props.width, 150)));
  const height = () => Math.max(12, Math.round(chartNumber(props.height, 44)));
  const values = () => readSparkValues(props);
  const hoverIdx = signal(-1);
  const hoverX = signal(0);
  const hoverY = signal(0);
  const hovering = signal(false);
  const interactive = () => props.interactive === true;

  const strokeColor = () => {
    const tk = t();
    const custom = strOf(props.color);
    if (custom !== "") return resolveChartColor(tk, custom);
    const tone = props.tone;
    if (tone === undefined || tone === "neutral") return resolveChartColor(tk, tk.tones.sky);
    return resolveChartColor(tk, chartToneColor(tk, tone), tk.tones.sky);
  };
  const formatValue = (v: number) =>
    props.formatValue ? props.formatValue(v) : formatChartNumber(v, "");

  const scaleBounds = () => {
    const list = values();
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const v of list) {
      if (Number.isFinite(v)) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    if (props.min !== undefined) lo = chartNumber(props.min, lo);
    if (props.max !== undefined) hi = chartNumber(props.max, hi);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) return { lo: 0, hi: 1 };
    if (hi === lo) return { lo: lo - 0.5, hi: hi + 0.5 };
    return { lo, hi };
  };

  const yAt = (v: number, h: number): number => {
    const { lo, hi } = scaleBounds();
    const frac = hi > lo ? (v - lo) / (hi - lo) : 0;
    const inset = 0.12;
    return h * (inset + (1 - frac) * (1 - 2 * inset));
  };
  const xAt = (i: number, n: number, w: number) => {
    const xs = samplePositions(n);
    return (i >= 0 && i < n ? xs[i] : 0) * w;
  };

  const svg = (): string => {
    const tk = t();
    const w = width();
    const h = height();
    const list = values();
    const n = list.length;
    if (n === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    const color = strokeColor();
    const pts: Array<{ i: number; x: number; y: number }> = [];
    for (let i = 0; i < n; i++) {
      const v = finiteOrNull(list[i]);
      if (v === null) continue;
      const y = yAt(v, h);
      if (!Number.isFinite(y)) continue;
      pts.push({ i, x: xAt(i, n, w), y });
    }
    if (pts.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    const points: Array<[number, number]> = pts.map((p) => [p.x, p.y]);
    const areaOn = props.area === undefined ? false : Boolean(readReactive(props.area, false));
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
    const showDot = props.showDot === undefined ? true : Boolean(readReactive(props.showDot, true));
    let lastPoint = points[points.length - 1];
    if (points.length > 1) {
      if (areaOn) {
        const gradId = `spark-grad-${uid}`;
        const area = curveAreaPath(points, h, "monotone", true);
        out += `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.20"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
        out += `<path d="${area}" fill="url(#${gradId})" stroke="none"/>`;
      }
      const line = curvePath(points, "monotone", true);
      out += `<path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const hi = hoverIdx.get();
    if (hi >= 0 && hi < n && Number.isFinite(list[hi])) {
      const hx = xAt(hi, n, w);
      const hy = yAt(list[hi], h);
      out += `<line x1="${svgNumber(hx)}" y1="0" x2="${svgNumber(hx)}" y2="${svgNumber(h)}" stroke="${resolveChartColor(tk, tk.borderStrong)}" stroke-width="1"/>`;
      lastPoint = [hx, hy];
    }
    if (showDot && Number.isFinite(lastPoint[1])) {
      out += `<circle cx="${svgNumber(lastPoint[0])}" cy="${svgNumber(lastPoint[1])}" r="4.5" fill="${resolveChartColor(tk, tk.surface)}"/>`;
      out += `<circle cx="${svgNumber(lastPoint[0])}" cy="${svgNumber(lastPoint[1])}" r="2.8" fill="${color}"/>`;
    }
    out += "</svg>";
    return out;
  };

  const setHover = (next: number) => {
    if (next !== hoverIdx.get()) hoverIdx.set(next);
  };
  const onPointerMove = (event: EventPayload) => {
    if (!interactive()) return;
    const x = Number(event.x);
    const y = Number(event.y);
    if (Number.isFinite(x)) hoverX.set(x);
    if (Number.isFinite(y)) hoverY.set(y);
    hovering.set(true);
    const n = values().length;
    if (n <= 0 || !Number.isFinite(x)) return;
    const ratio = Math.max(0, Math.min(1, x / width()));
    const idx = n <= 1 ? 0 : Math.round(ratio * (n - 1));
    setHover(idx);
  };
  const onPointerLeave = () => {
    hovering.set(false);
    setHover(-1);
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (!interactive()) return false;
    const key = String(event.key || "");
    const n = values().length;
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

  const hoverText = () => {
    const i = hoverIdx.get();
    const list = values();
    if (i < 0 || i >= list.length) return "";
    const v = list[i];
    const val = Number.isFinite(v) ? formatValue(v) : "—";
    const labels = Array.isArray(props.labels) ? props.labels : [];
    if (i < labels.length && labels[i] !== "") return labels[i] + ": " + val;
    return val;
  };
  const tooltipX = () => {
    const w = width();
    const hi = hoverIdx.get();
    const base = hovering.get() ? hoverX.get() : xAt(hi, values().length, w);
    return Math.max(0, Math.min(Math.max(0, w - 220), base + 10));
  };
  const tooltipY = () => {
    const h = height();
    if (hovering.get()) return Math.max(0, Math.min(h, hoverY.get() - 36));
    return 0;
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: width(),
      h: height(),
      minW: width(),
      minH: height(),
      shrink: 0,
      alignSelf: "start",
      animate: { colors: true },
    }),
    props.style
  );
  return (
    <Box
      role="group"
      label={() => strOf(props.label) || "Trend"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show
        when={interactive}
        fallback={
          <Svg
            label={() => (strOf(props.label) || "Trend") + " plot"}
            fit="fill"
            svg={svg}
            style={(): StyleSpec => ({
              w: width(),
              h: height(),
            })}
          />
        }
      >
        <Svg
          label={() => (strOf(props.label) || "Trend") + " plot"}
          focusable
          onPointerMove={onPointerMove}
          onPointerEnter={() => hovering.set(true)}
          onPointerLeave={onPointerLeave}
          onKeyDown={onKeyDown}
          fit="fill"
          svg={svg}
          style={(): StyleSpec => ({
            w: width(),
            h: height(),
          })}
        />
      </Show>
      <Show when={() => interactive() && hoverText() !== ""}>
        <ChartTooltipBox
          visible={() => interactive() && hoverText() !== ""}
          x={tooltipX}
          y={tooltipY}
          maxWidth={220}
        >
          <Text
            style={(): StyleSpec => ({
              fontSize: TypeScale.xs,
              fontWeight: TypeScale.labelWeight,
              fontFeatures: "tnum",
              fg: t().foreground,
              noWrap: true,
            })}
          >
            {() => hoverText()}
          </Text>
        </ChartTooltipBox>
      </Show>
    </Box>
  );
}
