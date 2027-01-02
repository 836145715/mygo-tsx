// mygoui theme color math (sRGB <-> Oklab/Oklch, CSS color-mix semantics).
// Matches MyGo's style.Oklch / Color.MixOklab, including Display P3 gamut
// mapping and wide-gamut extended components, so tokens and syntax colors
// match the native renderer byte for byte.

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

const GAMUT_JND = 0.02;
const GAMUT_EPSILON = 0.0001;
const GAMUT_IN = 0.00001;

function srgbLinearToP3(r: number, g: number, b: number): [number, number, number] {
  return [
    0.8224621 * r + 0.177538 * g,
    0.0331941 * r + 0.9668058 * g,
    0.0170827 * r + 0.0723974 * g + 0.9105199 * b,
  ];
}

function p3LinearToSrgb(r: number, g: number, b: number): [number, number, number] {
  return [
    1.2249401 * r - 0.2249404 * g,
    -0.0420569 * r + 1.0420571 * g,
    -0.0196376 * r - 0.0786361 * g + 1.0982735 * b,
  ];
}

function fromOklch(l: number, c: number, h: number): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  return [l, c * Math.cos(rad), c * Math.sin(rad)];
}

function oklabToOklch(l: number, a: number, b: number): [number, number, number] {
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return [l, Math.hypot(a, b), h];
}

function gamutWithin(r: number, g: number, b: number): boolean {
  const within = (v: number) => v >= -GAMUT_IN && v <= 1 + GAMUT_IN;
  return within(r) && within(g) && within(b);
}

function gamutClip(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** CSS Color 4 gamut mapping into sRGB or Display P3 linear RGB. */
function mapGamut(
  space: "srgb" | "p3",
  l: number,
  c: number,
  h: number
): [number, number, number] {
  if (l >= 1) return [1, 1, 1];
  if (!(l > 0)) return [0, 0, 0];
  if (!(c > 0)) c = 0;
  if (c > 1) c = 1;
  if (!Number.isFinite(h)) h = 0;
  const [, oa, ob] = fromOklch(l, c, h);
  const toSpace = (L: number, A: number, B: number): [number, number, number] => {
    const [r, g, b] = oklabToLinear(L, A, B);
    return space === "p3" ? srgbLinearToP3(r, g, b) : [r, g, b];
  };
  const fromSpace = (r: number, g: number, b: number): [number, number, number] => {
    if (space === "p3") [r, g, b] = p3LinearToSrgb(r, g, b);
    return linearToOklab(r, g, b);
  };
  let [r, g, b] = toSpace(l, oa, ob);
  if (gamutWithin(r, g, b)) return [gamutClip(r), gamutClip(g), gamutClip(b)];
  const clipped = (A: number, B: number): [number, number, number, number] => {
    let [cr, cg, cb] = toSpace(l, A, B);
    cr = gamutClip(cr);
    cg = gamutClip(cg);
    cb = gamutClip(cb);
    const [cl, ca, cbb] = fromSpace(cr, cg, cb);
    return [cr, cg, cb, Math.sqrt((cl - l) ** 2 + (ca - A) ** 2 + (cbb - B) ** 2)];
  };
  let [cr, cg, cb, e] = clipped(oa, ob);
  if (e < GAMUT_JND) return [cr, cg, cb];
  let lo = 0;
  let hi = c;
  let loIn = true;
  while (hi - lo > GAMUT_EPSILON) {
    const mid = (lo + hi) / 2;
    const [, a, bb] = fromOklch(l, mid, h);
    const [mr, mg, mb] = toSpace(l, a, bb);
    if (loIn && gamutWithin(mr, mg, mb)) {
      lo = mid;
      continue;
    }
    [cr, cg, cb, e] = clipped(a, bb);
    if (e < GAMUT_JND) {
      if (GAMUT_JND - e < GAMUT_EPSILON) return [cr, cg, cb];
      loIn = false;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return [cr, cg, cb];
}

function decodeExt(v: number): number {
  const a = Math.abs(v);
  if (a <= 0.04045) return v / 12.92;
  return Math.sign(v) * Math.pow((a + 0.055) / 1.055, 2.4);
}

function encodeExt(v: number): number {
  const a = Math.abs(v);
  if (a <= 0.0031308) return v * 12.92;
  return Math.sign(v) * (1.055 * Math.pow(a, 1 / 2.4) - 0.055);
}

// Extended sRGB components for wide-gamut colors keyed by sRGB fallback hex.
const wideExt = new Map<string, [number, number, number]>();

function rgbKey(r: number, g: number, b: number): string {
  const h = (v: number) => byte(v).toString(16).padStart(2, "0");
  return "#" + h(r) + h(g) + h(b);
}

function extendedOf(c: RGBA): [number, number, number] {
  const wide = wideExt.get(rgbKey(c.r, c.g, c.b));
  if (wide) return wide;
  return [c.r / 255, c.g / 255, c.b / 255];
}

function fromWideEncoded(er: number, eg: number, eb: number): [number, number, number] {
  const wide = (v: number): number =>
    Math.max(-32768, Math.min(32767, Math.round(v * 8192))) / 8192;
  const rr = wide(er);
  const gg = wide(eg);
  const bb = wide(eb);
  const eps = 1 / 512;
  const inSrgb = (v: number) => v >= -eps && v <= 1 + eps;
  if (inSrgb(rr) && inSrgb(gg) && inSrgb(bb)) {
    const byteOf = (v: number) => Math.floor(Math.max(0, Math.min(v, 1)) * 255 + 0.5);
    return [byteOf(rr), byteOf(gg), byteOf(bb)];
  }
  const [ol, oa, ob] = linearToOklab(decodeExt(rr), decodeExt(gg), decodeExt(bb));
  const [l2, c2, h2] = oklabToOklch(ol, oa, ob);
  const [sr, sg, sb] = mapGamut("srgb", l2, c2, h2);
  const byteOf = (v: number) => Math.floor(encodeExt(v) * 255 + 0.5);
  const R = byteOf(sr);
  const G = byteOf(sg);
  const B = byteOf(sb);
  wideExt.set(rgbKey(R, G, B), [rr, gg, bb]);
  return [R, G, B];
}

/** CSS oklch(l c h) matching MyGo's style.Oklch. */
export function oklch(l: number, c: number, hDeg: number, alpha = 1): string {
  let [lr, lg, lb] = mapGamut("p3", l, c, hDeg);
  [lr, lg, lb] = p3LinearToSrgb(lr, lg, lb);
  const [r, g, b] = fromWideEncoded(encodeExt(lr), encodeExt(lg), encodeExt(lb));
  return formatColor({ r, g, b, a: clamp01(alpha) });
}

/** Multiply a color's alpha by `alpha` (CSS /a). */
export function alpha(color: string, amount: number): string {
  const c = parseColor(color);
  const ext = wideExt.get(rgbKey(c.r, c.g, c.b));
  c.a = clamp01(c.a * amount);
  if (ext) wideExt.set(rgbKey(c.r, c.g, c.b), ext);
  return formatColor(c);
}

function mixPremultiplied(a: RGBA, b: RGBA, t: number, lab: boolean): string {
  t = clamp01(t);
  const aa = a.a;
  const ba = b.a;
  const outA = aa + (ba - aa) * t;
  if (outA <= 0) return "#00000000";
  const w = (t * ba) / outA;
  const wa = 1 - w;
  let ee: [number, number, number];
  if (lab) {
    const ea = extendedOf(a);
    const eb = extendedOf(b);
    const la = linearToOklab(decodeExt(ea[0]), decodeExt(ea[1]), decodeExt(ea[2]));
    const lb = linearToOklab(decodeExt(eb[0]), decodeExt(eb[1]), decodeExt(eb[2]));
    const L = la[0] * wa + lb[0] * w;
    const A = la[1] * wa + lb[1] * w;
    const B = la[2] * wa + lb[2] * w;
    const [lr, lg, lbl] = oklabToLinear(L, A, B);
    ee = [encodeExt(lr), encodeExt(lg), encodeExt(lbl)];
  } else {
    const ea = extendedOf(a);
    const eb = extendedOf(b);
    ee = [
      ea[0] * wa + eb[0] * w,
      ea[1] * wa + eb[1] * w,
      ea[2] * wa + eb[2] * w,
    ];
  }
  const [r, g, bblue] = fromWideEncoded(ee[0], ee[1], ee[2]);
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

/** Oklab mix over sRGB fallbacks (reference editor mixLab / non-wide math). */
export function mixOklabFallback(colorA: string, colorB: string, t: number): string {
  const a = parseColor(colorA);
  const b = parseColor(colorB);
  t = clamp01(t);
  const outA = a.a + (b.a - a.a) * t;
  if (outA <= 0) return "#00000000";
  const w = (t * b.a) / outA;
  const wa = 1 - w;
  const la = linearToOklab(srgbToLinear(a.r), srgbToLinear(a.g), srgbToLinear(a.b));
  const lb = linearToOklab(srgbToLinear(b.r), srgbToLinear(b.g), srgbToLinear(b.b));
  const L = la[0] * wa + lb[0] * w;
  const A = la[1] * wa + lb[1] * w;
  const B = la[2] * wa + lb[2] * w;
  const [lr, lg, lbl] = oklabToLinear(L, A, B);
  return formatColor({
    r: linearToSrgb(lr),
    g: linearToSrgb(lg),
    b: linearToSrgb(lbl),
    a: outA,
  });
}

export function isBrightInk(color: string): boolean {
  const c = parseColor(color);
  return 299 * c.r + 587 * c.g + 114 * c.b > 128000;
}
