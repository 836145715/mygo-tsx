// Pure geometry, formatting and token color helpers shared by the UIArc
// chart family. Internal module: not re-exported from the package barrel.

import type { Reactive, Signal, WindowSize } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { alpha, formatColor, mixOklab, parseColor, type Tokens } from "../theme";

export type ChartTone =
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "teal"
  | "sky"
  | "orchid"
  | "violet"
  | "rose"
  | "amber"
  | "green";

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
  min = 240,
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

/** Reference palette order: Sky, Teal, Violet, Amber, Rose, Green, Orchid, TextSecondary. */
export function chartPalette(t: Tokens): string[] {
  return [
    t.tones.sky,
    t.tones.teal,
    t.tones.violet,
    t.tones.amber,
    t.tones.rose,
    t.tones.green,
    t.tones.orchid,
    t.textSecondary,
  ];
}

export function chartColorAt(t: Tokens, colors: string[] | undefined, index: number): string {
  if (colors && colors.length > 0) {
    return resolveChartColor(t, colors[index % colors.length]);
  }
  const palette = chartPalette(t);
  return resolveChartColor(t, palette[index % palette.length]);
}

/** BadgeTone / NoticeTone color mapping used by Sparkline, Gauge and Heatmap. */
export function chartToneColor(t: Tokens, tone: ChartTone | undefined = "neutral"): string {
  switch (tone) {
    case "success":
    case "green":
      return t.tones.green;
    case "warning":
    case "amber":
      return t.tones.amber;
    case "danger":
    case "rose":
      return t.tones.rose;
    case "info":
      return t.info;
    case "teal":
      return t.tones.teal;
    case "sky":
      return t.tones.sky;
    case "orchid":
      return t.tones.orchid;
    case "violet":
      return t.tones.violet;
    case "accent":
      return t.accent;
    case "neutral":
    default:
      return t.textSecondary;
  }
}

/** NoticeTone colors: info/success/warning/error(danger). */
export function noticeToneColor(t: Tokens, tone: string | undefined): string {
  switch (tone) {
    case "success":
    case "green":
      return t.success;
    case "warning":
    case "amber":
      return t.warning;
    case "danger":
    case "error":
    case "rose":
      return t.danger;
    case "successTone":
      return t.success;
    case "warningTone":
      return t.warning;
    case "errorTone":
      return t.danger;
    case "info":
    case "infoTone":
    default:
      return t.info;
  }
}

/**
 * Convert a MyGo color wire value ("#hex", "ld:light:dark", or a native
 * theme token name such as "accent"/"textMuted") into concrete #hex/#rrggbbaa
 * for use inside SVG markup, where the native style resolver does not apply.
 */
function concreteChartColor(raw: string | undefined, fallback: string): string {
  const value = raw === undefined || raw === null ? "" : String(raw).trim();
  if (value === "") return fallback;
  try {
    return formatColor(parseColor(value));
  } catch {
    return fallback;
  }
}

/** Resolve any token name, wire token, or literal #hex color to concrete hex for SVG markup. */
export function resolveChartColor(t: Tokens, raw: string | undefined, fallback?: string): string {
  const value = raw === undefined || raw === null ? "" : String(raw).trim();
  const fallbackHex = (): string => {
    const fb = fallback === undefined ? "" : String(fallback).trim();
    if (fb !== "" && fb !== value) {
      const inner = resolveChartColor(t, fb, "#000000");
      if (inner !== "#000000" || fb === "#000000") return inner;
    }
    const accent = concreteChartColor(t.accent, "#000000");
    return accent === "#000000" ? concreteChartColor((t.tones as unknown as Record<string, string>).sky, "#000000") : accent;
  };
  if (value === "") return fallbackHex();
  if (value.startsWith("#")) return concreteChartColor(value, fallbackHex());
  const tones = t.tones as unknown as Record<string, string>;
  let candidate = value;
  switch (value) {
    case "accent":
      candidate = t.accent;
      break;
    case "accentStrong":
      candidate = t.accentStrong;
      break;
    case "accentSubtle":
      candidate = t.accentSubtle;
      break;
    case "accentBorder":
      candidate = t.accentBorder;
      break;
    case "foreground":
    case "fg":
    case "text":
      candidate = t.foreground;
      break;
    case "textSecondary":
      candidate = t.textSecondary;
      break;
    case "textMuted":
    case "muted":
      candidate = t.textMuted;
      break;
    case "background":
    case "bg":
      candidate = t.background;
      break;
    case "surface":
      candidate = t.surface;
      break;
    case "surfaceRaised":
      candidate = t.surfaceRaised;
      break;
    case "surfaceMuted":
      candidate = t.surfaceMuted;
      break;
    case "surfaceHover":
      candidate = t.surfaceHover;
      break;
    case "surfacePressed":
      candidate = t.surfacePressed;
      break;
    case "border":
      candidate = t.border;
      break;
    case "borderSubtle":
      candidate = t.borderSubtle;
      break;
    case "borderStrong":
      candidate = t.borderStrong;
      break;
    case "success":
      candidate = t.success;
      break;
    case "warning":
      candidate = t.warning;
      break;
    case "danger":
      candidate = t.danger;
      break;
    case "info":
      candidate = t.info;
      break;
    case "green":
    case "amber":
    case "rose":
    case "sky":
    case "teal":
    case "violet":
    case "orchid":
      candidate = tones[value] || value;
      break;
    default:
      if (value.startsWith("ld:")) {
        candidate = value;
      } else if (tones[value]) {
        candidate = tones[value];
      } else {
        candidate = value;
      }
      break;
  }
  const resolved = concreteChartColor(candidate, "");
  return resolved !== "" ? resolved : fallbackHex();
}

export function chartMix(t: Tokens, color: string, amount: number): string {
  return mixOklab(t.surfaceMuted, color, amount);
}

function trimNumber(value: number, decimals: number): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  const text = String(rounded === 0 ? 0 : rounded);
  if (!text.includes(".")) return text;
  return text.replace(/0+$/, "").replace(/\.$/, "");
}

/** Group digits with commas (deterministic, locale independent). */
export function formatGroupedFloat(value: number, decimals = 0, grouped = true): string {
  if (!Number.isFinite(value)) return "0";
  const factor = Math.pow(10, Math.max(0, decimals));
  const rounded = Math.round(value * factor) / factor;
  let text = rounded.toFixed(Math.max(0, decimals));
  if (decimals > 0) text = text.replace(/0+$/, "").replace(/\.$/, "");
  if (!grouped) return text;
  const negative = text.startsWith("-");
  if (negative) text = text.slice(1);
  const parts = text.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (negative ? "-" : "") + parts.join(".");
}

/** Reference formatChartNumber(v, unit): 0 decimals unless a small fractional value (<10). */
export function formatChartNumber(value: number, unit = ""): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  let decimals = 0;
  if (abs > 0 && abs < 10 && Math.abs(value - Math.round(value)) > 1e-6) decimals = 1;
  const out = formatGroupedFloat(value, decimals, true);
  return unit ? out + " " + unit : out;
}

/** Compact axis tick formatter: 1.5K / 2M / rounded integer. */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const v = value === 0 ? 0 : value;
  const abs = Math.abs(v);
  if (abs >= 1e15) return String(Number(v.toFixed(6)));
  if (abs >= 1_000_000) return trimNumber(v / 1_000_000, 1) + "M";
  if (abs >= 1_000) return trimNumber(v / 1_000, 1) + "K";
  if (abs > 0 && abs < 10 && Math.abs(v - Math.round(v)) > 1e-6) return trimNumber(v, 1);
  return String(Math.round(v) === 0 ? 0 : Math.round(v));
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

const E10 = Math.sqrt(50);
const E5 = Math.sqrt(10);
const E2 = Math.sqrt(2);

/** d3-array tickSpec: first/last tick index and step (negative inverse below 1), matching ui/chart Linear. */
function tickSpec(lo: number, hi: number, count: number): [number, number, number] {
  const step = (hi - lo) / Math.max(0, count);
  const power = Math.floor(Math.log10(step));
  const e = step / Math.pow(10, power);
  let factor = 1;
  if (e >= E10) factor = 10;
  else if (e >= E5) factor = 5;
  else if (e >= E2) factor = 2;
  let i1: number;
  let i2: number;
  let inc: number;
  if (power < 0) {
    inc = Math.pow(10, -power) / factor;
    i1 = Math.round(lo * inc);
    i2 = Math.round(hi * inc);
    if (i1 / inc < lo) i1++;
    if (i2 / inc > hi) i2--;
    inc = -inc;
  } else {
    inc = Math.pow(10, power) * factor;
    i1 = Math.round(lo / inc);
    i2 = Math.round(hi / inc);
    if (i1 * inc < lo) i1++;
    if (i2 * inc > hi) i2--;
  }
  if (i2 < i1 && 0.5 <= count && count < 2) return tickSpec(lo, hi, count * 2);
  return [i1, i2, inc];
}

function tickIncrement(lo: number, hi: number, count: number): number {
  return tickSpec(lo, hi, count)[2];
}

function tickValues(lo: number, hi: number, count: number): number[] {
  if (!(count > 0) || !Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  if (lo === hi) return [lo];
  let a = lo;
  let b = hi;
  const reverse = b < a;
  if (reverse) {
    const tmp = a;
    a = b;
    b = tmp;
  }
  const [i1, i2, inc] = tickSpec(a, b, count);
  if (!(i2 >= i1) || !Number.isFinite(inc)) return [];
  const n = Math.floor(i2 - i1) + 1;
  const out: number[] = [];
  const factor = Math.pow(10, Math.max(0, -Math.floor(Math.log10(Math.abs(inc || 1))) + 6));
  const snap = (v: number) => Math.round(v * factor) / factor;
  for (let i = 0; i < n; i++) {
    const k = reverse ? n - 1 - i : i;
    const value = inc < 0 ? (i1 + k) / -inc : (i1 + k) * inc;
    out.push(snap(value === 0 ? 0 : value));
  }
  return out;
}

/** Reference chartScale: chart.NewLinear(lo, hi).Nice(4) then Ticks(4) (d3 ticks). */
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
  const count = Math.max(1, Math.floor(targetTicks));
  // Port of ui/chart Linear.Nice(count): iterate tickIncrement up to 10 times.
  let niceLo = lo;
  let niceHi = hi;
  let prev = 0;
  for (let iter = 0; iter < 10; iter++) {
    const step = tickIncrement(niceLo, niceHi, count);
    if (step === prev) break;
    if (step > 0) {
      niceLo = Math.floor(niceLo / step) * step;
      niceHi = Math.ceil(niceHi / step) * step;
    } else if (step < 0) {
      niceLo = Math.ceil(niceLo * step) / step;
      niceHi = Math.floor(niceHi * step) / step;
    } else {
      break;
    }
    prev = step;
  }
  const raw = tickValues(niceLo, niceHi, count);
  const ticks = raw.map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : Math.abs(niceHi - niceLo);
  const decimals = Math.max(0, tickDecimals(step));
  const factor = Math.pow(10, decimals);
  const snapped = ticks.map((v) => Math.round(v * factor) / factor);
  return { min: Math.round(niceLo * factor) / factor, max: Math.round(niceHi * factor) / factor, step, ticks: snapped };
}

export function linearTicks(min: number, max: number, count = 4): number[] {
  const steps = Math.max(1, count);
  const ticks: number[] = [];
  for (let i = 0; i <= steps; i++) {
    ticks.push(min + ((max - min) * i) / steps);
  }
  return ticks;
}

/** Reference chartScale: nice ticks from [lo, hi], with 0-inclusive bounds. */
export function axisScale(lo: number, hi: number): ChartDomain {
  if (!(hi > lo)) hi = lo + 1;
  return niceDomain(lo, hi, 4);
}

export function svgNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 100) / 100;
  return String(rounded === 0 ? 0 : rounded);
}

export function escapeSvgText(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function samplePositions(n: number): number[] {
  const xs: number[] = new Array(Math.max(0, n));
  if (n <= 0) return xs;
  if (n === 1) {
    xs[0] = 0.5;
    return xs;
  }
  for (let i = 0; i < n; i++) xs[i] = i / (n - 1);
  return xs;
}

export interface IndexedTick {
  index: number;
  label: string;
}

/** Thin tick rows down to maxCount while keeping the last tick. */
export function thinBottomTicks(ticks: IndexedTick[], maxCount: number): IndexedTick[] {
  if (ticks.length <= maxCount || maxCount < 2) return ticks;
  const stride = Math.max(1, Math.floor((ticks.length - 1 + maxCount - 2) / (maxCount - 1)));
  const out: IndexedTick[] = [];
  for (let i = 0; i < ticks.length; i += stride) out.push(ticks[i]);
  const last = ticks[ticks.length - 1];
  if (out.length === 0 || out[out.length - 1].label !== last.label) {
    if (out.length === 0) out.push(last);
    else out[out.length - 1] = last;
  }
  return out;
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

/** Fritsch-Carlson monotone cubic curve path through the points. */
export function monotonePath(points: Array<[number, number]>): string {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return "M " + svgNumber(points[0][0]) + " " + svgNumber(points[0][1]);
  const dx: number[] = [];
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = points[i + 1][0] - points[i][0];
    dx.push(h);
    delta.push(h !== 0 ? (points[i + 1][1] - points[i][1]) / h : 0);
  }
  const m: number[] = new Array(n);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }
  let out = "M " + svgNumber(points[0][0]) + " " + svgNumber(points[0][1]);
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const h = dx[i];
    const c1x = x0 + h / 3;
    const c1y = y0 + (m[i] * h) / 3;
    const c2x = x1 - h / 3;
    const c2y = y1 - (m[i + 1] * h) / 3;
    out +=
      " C " +
      svgNumber(c1x) +
      " " +
      svgNumber(c1y) +
      " " +
      svgNumber(c2x) +
      " " +
      svgNumber(c2y) +
      " " +
      svgNumber(x1) +
      " " +
      svgNumber(y1);
  }
  return out;
}

export function curvePath(points: Array<[number, number]>, curve: "monotone" | "linear", smooth: boolean): string {
  if (!smooth || curve === "linear" || points.length < 3) return linePath(points);
  return monotonePath(points);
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

export function curveAreaPath(
  points: Array<[number, number]>,
  baseline: number,
  curve: "monotone" | "linear",
  smooth: boolean
): string {
  if (points.length === 0) return "";
  const first = points[0];
  const last = points[points.length - 1];
  return (
    curvePath(points, curve, smooth) +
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

/**
 * Reference gauge arc path: angle 0 is 12 o'clock and positive angles turn
 * clockwise. Built from cubic segments so rounded caps render cleanly.
 */
export function gaugeArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  spanDeg: number
): string {
  const endDeg = startDeg + spanDeg;
  if (Math.abs(endDeg - startDeg) < 0.01 || r <= 0) return "";
  const a0 = (startDeg * Math.PI) / 180;
  const a1 = (endDeg * Math.PI) / 180;
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2)));
  const step = (a1 - a0) / n;
  const k = (4 / 3) * Math.tan(step / 4);
  const pt = (a: number): [number, number] => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  let [sx, sy] = pt(a0);
  let out = "M " + svgNumber(sx) + " " + svgNumber(sy);
  for (let i = 0; i < n; i++) {
    const b0 = a0 + i * step;
    const b1 = a0 + (i + 1) * step;
    const [x0, y0] = pt(b0);
    const [x1, y1] = pt(b1);
    const t0x = Math.cos(b0);
    const t0y = Math.sin(b0);
    const t1x = Math.cos(b1);
    const t1y = Math.sin(b1);
    out +=
      " C " +
      svgNumber(x0 + k * r * t0x) +
      " " +
      svgNumber(y0 + k * r * t0y) +
      " " +
      svgNumber(x1 - k * r * t1x) +
      " " +
      svgNumber(y1 - k * r * t1y) +
      " " +
      svgNumber(x1) +
      " " +
      svgNumber(y1);
  }
  return out;
}

/** Rounded-on-one-end bar path (top or bottom corners only). */
export function roundedBarPath(
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number,
  end: "top" | "bottom" | "square"
): string {
  const r = Math.max(0, Math.min(rad, w / 2, h));
  if (end === "square" || r <= 0) {
    return (
      "M " +
      svgNumber(x) +
      " " +
      svgNumber(y) +
      " L " +
      svgNumber(x + w) +
      " " +
      svgNumber(y) +
      " L " +
      svgNumber(x + w) +
      " " +
      svgNumber(y + h) +
      " L " +
      svgNumber(x) +
      " " +
      svgNumber(y + h) +
      " Z"
    );
  }
  if (end === "top") {
    return (
      "M " +
      svgNumber(x) +
      " " +
      svgNumber(y + h) +
      " L " +
      svgNumber(x) +
      " " +
      svgNumber(y + r) +
      " Q " +
      svgNumber(x) +
      " " +
      svgNumber(y) +
      " " +
      svgNumber(x + r) +
      " " +
      svgNumber(y) +
      " L " +
      svgNumber(x + w - r) +
      " " +
      svgNumber(y) +
      " Q " +
      svgNumber(x + w) +
      " " +
      svgNumber(y) +
      " " +
      svgNumber(x + w) +
      " " +
      svgNumber(y + r) +
      " L " +
      svgNumber(x + w) +
      " " +
      svgNumber(y + h) +
      " Z"
    );
  }
  return (
    "M " +
    svgNumber(x) +
    " " +
    svgNumber(y) +
    " L " +
    svgNumber(x + w) +
    " " +
    svgNumber(y) +
    " L " +
    svgNumber(x + w) +
    " " +
    svgNumber(y + h - r) +
    " Q " +
    svgNumber(x + w) +
    " " +
    svgNumber(y + h) +
    " " +
    svgNumber(x + w - r) +
    " " +
    svgNumber(y + h) +
    " L " +
    svgNumber(x + r) +
    " " +
    svgNumber(y + h) +
    " Q " +
    svgNumber(x) +
    " " +
    svgNumber(y + h) +
    " " +
    svgNumber(x) +
    " " +
    svgNumber(y + h - r) +
    " Z"
  );
}

export function softAlpha(color: string, amount: number): string {
  return alpha(color, amount);
}

export const SVG_FONT_FAMILY = "sans-serif";
