// Pure geometry, formatting and token color helpers shared by the UIArc
// chart family. Internal module: not re-exported from the package barrel.

import type { Reactive, Signal, WindowSize } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { alpha, mixOklab, type Tokens } from "../theme";

export type ChartTone = "accent" | "success" | "warning" | "danger" | "info" | "neutral";

export interface ChartDomain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

export function chartNumber(value: Reactive<number> | undefined, fallback: number): number {
  const n = Number(readReactive(value, fallback));
  return Number.isFinite(n) ? n : fallback;
}

/** Chart default width: tracks the window when no explicit width is given. */
export function responsiveChartWidth(
  viewport: Signal<WindowSize>,
  explicit: Reactive<number> | undefined,
  fallback = 520,
  min = 220,
  max = 560
): number {
  if (explicit !== undefined) {
    const n = Number(readReactive(explicit, fallback));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
  }
  const windowWidth = Number(viewport.get().width);
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) return fallback;
  const budget = windowWidth < 780 ? windowWidth - 48 : windowWidth - 360;
  return Math.max(min, Math.min(max, Math.round(budget)));
}

export function responsiveSparklineWidth(
  viewport: Signal<WindowSize>,
  explicit: Reactive<number> | undefined,
  fallback = 180
): number {
  if (explicit !== undefined) {
    const n = Number(readReactive(explicit, fallback));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
  }
  const windowWidth = Number(viewport.get().width);
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) return fallback;
  const budget = windowWidth < 780 ? windowWidth - 96 : 200;
  return Math.max(96, Math.min(220, Math.round(budget)));
}

export function chartToneColor(t: Tokens, tone: ChartTone = "accent"): string {
  switch (tone) {
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "danger":
      return t.danger;
    case "info":
      return t.info;
    case "neutral":
      return t.textSecondary;
    default:
      return t.accent;
  }
}

/** Resolve a token name or literal #hex color for use inside SVG markup. */
export function resolveChartColor(t: Tokens, raw: string | undefined, fallback?: string): string {
  const value = raw === undefined || raw === null ? "" : String(raw).trim();
  if (value === "") return fallback || t.accent;
  if (value.startsWith("#")) return value;
  const tones = t.tones as unknown as Record<string, string>;
  switch (value) {
    case "accent":
      return t.accent;
    case "accentStrong":
      return t.accentStrong;
    case "accentSubtle":
      return t.accentSubtle;
    case "accentBorder":
      return t.accentBorder;
    case "foreground":
    case "fg":
      return t.foreground;
    case "text":
      return t.foreground;
    case "textSecondary":
      return t.textSecondary;
    case "textMuted":
    case "muted":
      return t.textMuted;
    case "background":
    case "bg":
      return t.background;
    case "surface":
      return t.surface;
    case "surfaceRaised":
      return t.surfaceRaised;
    case "surfaceMuted":
      return t.surfaceMuted;
    case "surfaceHover":
      return t.surfaceHover;
    case "surfacePressed":
      return t.surfacePressed;
    case "border":
      return t.border;
    case "borderSubtle":
      return t.borderSubtle;
    case "borderStrong":
      return t.borderStrong;
    case "success":
      return t.success;
    case "warning":
      return t.warning;
    case "danger":
      return t.danger;
    case "info":
      return t.info;
    default:
      if (tones[value]) return tones[value];
      if (value === "teal" || value === "sky" || value === "orchid" || value === "violet" || value === "rose" || value === "amber" || value === "green") {
        return tones[value];
      }
      return fallback || t.accent;
  }
}

export function chartPalette(t: Tokens): string[] {
  return [
    t.accent,
    t.tones.sky,
    t.tones.green,
    t.tones.amber,
    t.tones.rose,
    t.tones.violet,
    t.tones.orchid,
    t.tones.teal,
  ];
}

export function chartColorAt(t: Tokens, colors: string[] | undefined, index: number): string {
  if (colors && colors.length > 0) {
    return resolveChartColor(t, colors[index % colors.length]);
  }
  const palette = chartPalette(t);
  return palette[index % palette.length];
}

export function chartSoftColor(color: string, amount = 0.18): string {
  return alpha(color, amount);
}

export function chartMix(t: Tokens, color: string, amount: number): string {
  return mixOklab(t.surfaceMuted, color, amount);
}

function trimNumber(value: number, decimals: number): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  const text = String(rounded);
  if (!text.includes(".")) return text;
  return text.replace(/0+$/, "").replace(/\.$/, "");
}

/** Deterministic compact number formatter (no locale dependence). */
export function formatChartNumber(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return trimNumber(value / 1_000_000_000, maxDecimals) + "B";
  if (abs >= 1_000_000) return trimNumber(value / 1_000_000, maxDecimals) + "M";
  if (abs >= 10_000) return trimNumber(value / 1_000, maxDecimals) + "k";
  const text = trimNumber(value, maxDecimals);
  const parts = text.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.join(".");
}

function tickDecimals(step: number): number {
  if (!Number.isFinite(step) || step === 0) return 0;
  const text = String(step);
  const dot = text.indexOf(".");
  if (dot >= 0) return Math.min(6, text.length - dot - 1);
  const exponent = text.indexOf("e-");
  if (exponent >= 0) return Math.min(6, Number(text.slice(exponent + 2)) || 0);
  return 0;
}

/** Nice linear scale with deterministic tick values. */
export function niceDomain(min: number, max: number, targetTicks = 4): ChartDomain {
  let lo = Number.isFinite(min) ? min : 0;
  let hi = Number.isFinite(max) ? max : 1;
  if (hi < lo) {
    const tmp = lo;
    lo = hi;
    hi = tmp;
  }
  if (hi === lo) {
    if (hi === 0) hi = 1;
    else {
      const pad = Math.abs(hi) * 0.1;
      lo -= pad;
      hi += pad;
    }
  }
  const span = hi - lo;
  const rawStep = span / Math.max(1, targetTicks);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceStep =
    (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10) *
    magnitude;
  const niceLo = Math.floor(lo / niceStep + 1e-9) * niceStep;
  const niceHi = Math.ceil(hi / niceStep - 1e-9) * niceStep;
  const decimals = tickDecimals(niceStep);
  const factor = Math.pow(10, decimals);
  const count = Math.max(1, Math.round((niceHi - niceLo) / niceStep));
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    ticks.push(Math.round((niceLo + i * niceStep) * factor) / factor);
  }
  return { min: niceLo, max: niceHi, step: niceStep, ticks };
}

export function linearTicks(min: number, max: number, count = 4): number[] {
  const steps = Math.max(1, count);
  const ticks: number[] = [];
  for (let i = 0; i <= steps; i++) {
    ticks.push(min + ((max - min) * i) / steps);
  }
  return ticks;
}

export function svgNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

export function escapeSvgText(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function linePath(points: Array<[number, number]>): string {
  if (points.length === 0) return "";
  let out = "";
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    out += (i === 0 ? "M " : " L ") + svgNumber(x) + " " + svgNumber(y);
  }
  return out;
}

export function areaPath(points: Array<[number, number]>, baseline: number): string {
  if (points.length === 0) return "";
  const first = points[0];
  const last = points[points.length - 1];
  return (
    linePath(points) +
    " L " +
    svgNumber(last[0]) +
    " " +
    svgNumber(baseline) +
    " L " +
    svgNumber(first[0]) +
    " " +
    svgNumber(baseline) +
    " Z"
  );
}

/** Polar point: angle 0 = 3 o'clock, positive angles turn clockwise in SVG. */
export function polarPoint(cx: number, cy: number, radius: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius];
}

export function arcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const sweep = endAngleDeg - startAngleDeg;
  if (!(Math.abs(sweep) > 0.0001)) return "";
  const [x1, y1] = polarPoint(cx, cy, radius, startAngleDeg);
  const [x2, y2] = polarPoint(cx, cy, radius, endAngleDeg);
  const large = Math.abs(sweep) > 180 ? 1 : 0;
  const clockwise = sweep >= 0 ? 1 : 0;
  return (
    "M " +
    svgNumber(x1) +
    " " +
    svgNumber(y1) +
    " A " +
    svgNumber(radius) +
    " " +
    svgNumber(radius) +
    " 0 " +
    large +
    " " +
    clockwise +
    " " +
    svgNumber(x2) +
    " " +
    svgNumber(y2)
  );
}

export function donutSlicePath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const sweep = endAngleDeg - startAngleDeg;
  if (!(sweep > 0.0001)) return "";
  const large = sweep > 180 ? 1 : 0;
  const [ox1, oy1] = polarPoint(cx, cy, outer, startAngleDeg);
  const [ox2, oy2] = polarPoint(cx, cy, outer, endAngleDeg);
  const [ix2, iy2] = polarPoint(cx, cy, inner, endAngleDeg);
  const [ix1, iy1] = polarPoint(cx, cy, inner, startAngleDeg);
  return (
    "M " +
    svgNumber(ox1) +
    " " +
    svgNumber(oy1) +
    " A " +
    svgNumber(outer) +
    " " +
    svgNumber(outer) +
    " 0 " +
    large +
    " 1 " +
    svgNumber(ox2) +
    " " +
    svgNumber(oy2) +
    " L " +
    svgNumber(ix2) +
    " " +
    svgNumber(iy2) +
    " A " +
    svgNumber(inner) +
    " " +
    svgNumber(inner) +
    " 0 " +
    large +
    " 0 " +
    svgNumber(ix1) +
    " " +
    svgNumber(iy1) +
    " Z"
  );
}

export const SVG_FONT_FAMILY = "sans-serif";
