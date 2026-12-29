// mygoui theme color math (sRGB <-> Oklab/Oklch, CSS color-mix semantics).

import type { EasingSpec, ShadowSpec, SpringOptionsSpec } from "@mygo-tsx/core";

// ---------------------------------------------------------------------------
// Color math (sRGB <-> Oklab/Oklch, matching CSS color-mix(in oklab) and
// style.Oklch in MyGo). Colors are carried as #rrggbb / #rrggbbaa strings
// because hex with alpha is already supported by the mygo-tsx style core.

// Optional resolver for theme token names (for example "surface" or the
// light/dark pair wire format "ld:#light:#dark") passed into the color math
// helpers while building style specs. Registered by the appearance layer;
// concrete #hex inputs never consult it.
let themeColorResolver: ((color: string) => string | undefined) | null = null;

export function __setThemeColorResolver(fn: ((color: string) => string | undefined) | null): void {
  themeColorResolver = fn;
}

function resolveColorInput(color: string): string {
  if (!themeColorResolver || color.startsWith("#")) return color;
  const resolved = themeColorResolver(color);
  return resolved === undefined ? color : resolved;
}

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number; // 0..1
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function byte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function parseColor(color: string): RGBA {
  let h = resolveColorInput(color).trim();
  if (h.startsWith("#")) h = h.slice(1);
  if (h.length === 3 || h.length === 4) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (h.length !== 6 && h.length !== 8) {
    throw new Error("mygoui-tsx: invalid hex color " + color);
  }
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return {
    r: n(0),
    g: n(2),
    b: n(4),
    a: h.length === 8 ? n(6) / 255 : 1,
  };
}

export function formatColor(c: RGBA): string {
  const h = (v: number) => byte(v).toString(16).padStart(2, "0");
  const a = Math.round(clamp01(c.a) * 255);
  if (a >= 255) return "#" + h(c.r) + h(c.g) + h(c.b);
  return "#" + h(c.r) + h(c.g) + h(c.b) + a.toString(16).padStart(2, "0");
}

function srgbToLinear(v: number): number {
  const x = v / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const x = clamp01(v);
  return (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055) * 255;
}

function linearToOklab(r: number, g: number, b: number): [number, number, number] {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

function oklabToLinear(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** CSS oklch(l c h) with optional alpha. */
export function oklch(l: number, c: number, hDeg: number, alpha = 1): string {
  const rad = (hDeg * Math.PI) / 180;
  const a = Math.max(0, c) * Math.cos(rad);
  const b = Math.max(0, c) * Math.sin(rad);
  const [lr, lg, lb] = oklabToLinear(l, a, b);
  return formatColor({
    r: linearToSrgb(lr),
    g: linearToSrgb(lg),
    b: linearToSrgb(lb),
    a: clamp01(alpha),
  });
}

/** Multiply a color's alpha by `alpha` (CSS /a). */
export function alpha(color: string, amount: number): string {
  const c = parseColor(color);
  c.a = clamp01(c.a * amount);
  return formatColor(c);
}

function mixPremultiplied(a: RGBA, b: RGBA, t: number, lab: boolean): string {
  t = clamp01(t);
  const aa = a.a;
  const ba = b.a;
  const outA = aa + (ba - aa) * t;
  if (outA <= 0) return "#00000000";
  // premultiplied weighting
  const w = (t * ba) / outA;
  const wa = 1 - w;
  let r: number, g: number, bblue: number;
  if (lab) {
    const la = linearToOklab(srgbToLinear(a.r), srgbToLinear(a.g), srgbToLinear(a.b));
    const lb = linearToOklab(srgbToLinear(b.r), srgbToLinear(b.g), srgbToLinear(b.b));
    const L = la[0] * wa + lb[0] * w;
    const A = la[1] * wa + lb[1] * w;
    const B = la[2] * wa + lb[2] * w;
    const [lr, lg, lbl] = oklabToLinear(L, A, B);
    r = linearToSrgb(lr);
    g = linearToSrgb(lg);
    bblue = linearToSrgb(lbl);
  } else {
    r = a.r * wa + b.r * w;
    g = a.g * wa + b.g * w;
    bblue = a.b * wa + b.b * w;
  }
  return formatColor({ r, g, b: bblue, a: outA });
}

/** sRGB mix, like MyGo Color.Mix(a, t). */
export function mix(colorA: string, colorB: string, t: number): string {
  return mixPremultiplied(parseColor(colorA), parseColor(colorB), t, false);
}

/** Oklab mix, like MyGo Color.MixOklab(a, t) / CSS color-mix(in oklab). */
export function mixOklab(colorA: string, colorB: string, t: number): string {
  return mixPremultiplied(parseColor(colorA), parseColor(colorB), t, true);
}

export function isBrightInk(color: string): boolean {
  const c = parseColor(color);
  return 299 * c.r + 587 * c.g + 114 * c.b > 128000;
}
