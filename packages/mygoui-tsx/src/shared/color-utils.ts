// Pure color utilities for the color picker/color well: hex parsing/formatting,
// RGB <-> HSV conversion and alpha helpers. Independent from the theme layer so
// Headless components can use them without importing appearance/theme.

export interface RGBChannels {
  /** 0..255 */
  r: number;
  g: number;
  b: number;
}

export interface HSVChannels {
  /** 0..360 */
  h: number;
  /** 0..1 */
  s: number;
  /** 0..1 */
  v: number;
  /** 0..1 */
  a: number;
}

export interface ColorValue {
  hex: string;
  r: number;
  g: number;
  b: number;
  a: number;
  h: number;
  s: number;
  v: number;
}

/** Default swatch data for the color picker grid (semantic color data, not theme chrome). */
export const DEFAULT_COLOR_SWATCHES: readonly string[] = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f43f5e",
  "#64748b",
  "#0f172a",
];

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function byte(value: number): number {
  return clamp(Math.round(Number.isFinite(value) ? value : 0), 0, 255);
}

function hexByte(value: number): string {
  return byte(value).toString(16).padStart(2, "0");
}

/** Accept #rgb/#rgba/#rrggbb/#rrggbbaa (hash optional) and return lowercase hex. */
export function normalizeHex(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let raw = input.trim().toLowerCase();
  if (raw.startsWith("#")) raw = raw.slice(1);
  if (!/^[0-9a-f]+$/.test(raw)) return null;
  if (raw.length === 3 || raw.length === 4) {
    raw = raw
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (raw.length !== 6 && raw.length !== 8) return null;
  return "#" + raw;
}

export function parseHex(input: unknown): ColorValue | null {
  const hex = normalizeHex(input);
  if (!hex) return null;
  const body = hex.slice(1);
  const r = parseInt(body.slice(0, 2), 16);
  const g = parseInt(body.slice(2, 4), 16);
  const b = parseInt(body.slice(4, 6), 16);
  const a = body.length === 8 ? parseInt(body.slice(6, 8), 16) / 255 : 1;
  const hsv = rgbToHsv(r, g, b);
  return { hex, r, g, b, a, h: hsv.h, s: hsv.s, v: hsv.v };
}

export function rgbToHex(r: number, g: number, b: number, a = 1): string {
  const alphaByte = clamp(Math.round(clamp(a, 0, 1) * 255), 0, 255);
  const base = "#" + hexByte(r) + hexByte(g) + hexByte(b);
  return alphaByte >= 255 ? base : base + alphaByte.toString(16).padStart(2, "0");
}

export function hexToRgb(hex: unknown): RGBChannels | null {
  const parsed = parseHex(hex);
  if (!parsed) return null;
  return { r: parsed.r, g: parsed.g, b: parsed.b };
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rr = clamp(r, 0, 255) / 255;
  const gg = clamp(g, 0, 255) / 255;
  const bb = clamp(b, 0, 255) / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): RGBChannels {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 1);
  const vv = clamp(v, 0, 1);
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hh < 60) {
    rp = c;
    gp = x;
  } else if (hh < 120) {
    rp = x;
    gp = c;
  } else if (hh < 180) {
    gp = c;
    bp = x;
  } else if (hh < 240) {
    gp = x;
    bp = c;
  } else if (hh < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }
  return { r: (rp + m) * 255, g: (gp + m) * 255, b: (bp + m) * 255 };
}

export function hsvToHex(h: number, s: number, v: number, a = 1): string {
  const rgb = hsvToRgb(h, s, v);
  return rgbToHex(rgb.r, rgb.g, rgb.b, a);
}

export function hexToHsv(hex: unknown): HSVChannels | null {
  const parsed = parseHex(hex);
  if (!parsed) return null;
  return { h: parsed.h, s: parsed.s, v: parsed.v, a: parsed.a };
}

export function withAlpha(hex: unknown, alpha: number): string {
  const parsed = parseHex(hex);
  if (!parsed) return rgbToHex(0, 0, 0, alpha);
  return rgbToHex(parsed.r, parsed.g, parsed.b, alpha);
}

export function colorAlpha(hex: unknown): number {
  const parsed = parseHex(hex);
  return parsed ? parsed.a : 1;
}

export function isBrightColor(hex: unknown): boolean {
  const parsed = parseHex(hex);
  if (!parsed) return false;
  return 299 * parsed.r + 587 * parsed.g + 114 * parsed.b > 128000;
}

/** Contrast ink for arbitrary swatch/color values (WCAG luminance approximation). */
export function readableTextColor(hex: unknown): string {
  return isBrightColor(hex) ? "#000000" : "#ffffff";
}

export function normalizeColor(input: unknown, fallback = "#7747ff"): string {
  return normalizeHex(input) || normalizeHex(fallback) || "#7747ff";
}
