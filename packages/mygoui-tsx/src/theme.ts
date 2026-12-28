// mygoui-tsx theme tokens and color math.
//
// Ported from the design tokens of Cyenoch/mygoui (MIT License), which in
// turn attributes its Arc design and motion token values to Elia Kuratli
// (MIT License). The values are re-expressed in TypeScript for mygo-tsx; no
// Go code is copied. See ../NOTICE.md and ../LICENSE.

import type { EasingSpec, ShadowSpec, SpringOptionsSpec } from "@mygo-tsx/core";

// ---------------------------------------------------------------------------
// Color math (sRGB <-> Oklab/Oklch, matching CSS color-mix(in oklab) and
// style.Oklch in MyGo). Colors are carried as #rrggbb / #rrggbbaa strings
// because hex with alpha is already supported by the mygo-tsx style core.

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
  let h = color.trim();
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

function isBrightInk(color: string): boolean {
  const c = parseColor(color);
  return 299 * c.r + 587 * c.g + 114 * c.b > 128000;
}

// ---------------------------------------------------------------------------
// Scales

export const NeutralScale: readonly string[] = [
  oklch(1, 0, 0),
  oklch(0.99, 0, 0),
  oklch(0.978, 0, 0),
  oklch(0.958, 0, 0),
  oklch(0.915, 0, 0),
  oklch(0.84, 0, 0),
  oklch(0.72, 0, 0),
  oklch(0.59, 0, 0),
  oklch(0.46, 0, 0),
  oklch(0.34, 0, 0),
  oklch(0.23, 0, 0),
  oklch(0.15, 0, 0),
];

export const Radii = {
  control: 18,
  panel: 26,
  surface: 34,
  pill: 9999,
  checkbox: 5,
  badge: 6,
} as const;

export const ControlHeights = {
  small: 36,
  medium: 44,
  large: 50,
} as const;

export const TypeScale = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 22,
  xl2: 28,
  xl3: 36,
  xl4: 52,
  xl5: 72,
  trackingDisplay: -0.03,
  trackingBody: -0.01,
  leadingDisplay: 1.1,
  leadingBody: 1.4,
  bodyWeight: 400,
  labelWeight: 500,
  headingWeight: 500,
} as const;

export interface MotionTokens {
  duration: { instant: number; fast: number; exit: number; standard: number; considered: number };
  ease: {
    enter: EasingSpec;
    exit: EasingSpec;
    standard: EasingSpec;
    inOut: EasingSpec;
  };
  spring: {
    responsive: SpringOptionsSpec;
    gentle: SpringOptionsSpec;
    snappy: SpringOptionsSpec;
    smooth: SpringOptionsSpec;
    morph: SpringOptionsSpec;
  };
  stagger: { char: number; word: number; line: number; item: number };
  blur: { subtle: number; soft: number; text: number };
}

export const MotionTokens: MotionTokens = {
  duration: { instant: 120, fast: 160, exit: 180, standard: 240, considered: 480 },
  ease: {
    enter: [0.16, 1, 0.3, 1],
    exit: [0.7, 0, 0.84, 0],
    standard: [0.22, 1, 0.36, 1],
    inOut: [0.65, 0, 0.35, 1],
  },
  spring: {
    responsive: { stiffness: 520, damping: 44 },
    gentle: { stiffness: 340, damping: 34 },
    snappy: { duration: 260, bounce: 0 },
    smooth: { duration: 400, bounce: 0 },
    morph: { duration: 420, bounce: 0 },
  },
  stagger: { char: 16, word: 40, line: 80, item: 35 },
  blur: { subtle: 2, soft: 4, text: 8 },
};

export const Accents = ["Neutral", "Violet", "Blue", "Green", "Amber", "Orange", "Coral", "Rose"] as const;
export type AccentName = (typeof Accents)[number];

export const BadgeTones = [
  "neutral",
  "info",
  "success",
  "warning",
  "danger",
  "teal",
  "sky",
  "orchid",
  "violet",
  "rose",
  "amber",
  "green",
] as const;
export type BadgeTone = (typeof BadgeTones)[number];

export interface Tones {
  teal: string;
  sky: string;
  orchid: string;
  violet: string;
  rose: string;
  amber: string;
  green: string;
}

export interface ControlTokens {
  on: string;
  glyph: string;
  track: string;
  trackHover: string;
  thumb: string;
  thumbOn: string;
  fill: string;
  onSubtle: string;
  thumbShadow: ShadowSpec[];
}

export interface ShadowTokens {
  resting: ShadowSpec[];
  raised: ShadowSpec[];
  floating: ShadowSpec[];
}

export interface TypographyTokens {
  xs: number;
  sm: number;
  base: number;
  lg: number;
  xl: number;
  xl2: number;
  xl3: number;
  xl4: number;
  xl5: number;
  trackingDisplay: number;
  trackingBody: number;
  leadingDisplay: number;
  leadingBody: number;
  bodyWeight: number;
  labelWeight: number;
  headingWeight: number;
}

export interface Tokens {
  dark: boolean;
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceMuted: string;
  surfaceHover: string;
  surfacePressed: string;
  borderSubtle: string;
  border: string;
  borderStrong: string;
  foreground: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentStrong: string;
  accentSubtle: string;
  accentForeground: string;
  accentBorder: string;
  control: ControlTokens;
  focus: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  tones: Tones;
  shadows: ShadowTokens;
  radius: typeof Radii;
  controlHeight: typeof ControlHeights;
  typography: TypographyTokens;
}

function shadowLayer(y: number, blur: number, alphaValue: number): ShadowSpec {
  return { y, blur, color: alpha("#000000", alphaValue) };
}

type AccentEntry = {
  day: string;
  dayStrong: string;
  daySubtle: string;
  dayInk: string;
  night: string;
  nightStrong: string;
  nightSubtle: string;
  nightInk: string;
  ctrlDayOn: string;
  ctrlDayGlyph: string;
  ctrlDayThumbOn: string;
  ctrlNightOn: string;
  ctrlNightGlyph: string;
  ctrlNightThumbOn: string;
  ctrlFillN: string;
};

const N = NeutralScale;
const gray = (l: number) => oklch(l, 0, 0);

const accentEntries: Record<AccentName, AccentEntry> = {
  Neutral: {
    day: gray(0.33),
    dayStrong: gray(0.24),
    daySubtle: alpha(gray(0.33), 0.1),
    dayInk: N[0],
    night: gray(0.8),
    nightStrong: gray(0.91),
    nightSubtle: alpha(gray(0.8), 0.13),
    nightInk: gray(0.19),
    ctrlDayOn: N[10],
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: gray(0.93),
    ctrlNightGlyph: gray(0.19),
    ctrlNightThumbOn: gray(0.19),
    ctrlFillN: gray(0.62),
  },
  Violet: {
    day: "#7747ff",
    dayStrong: "#5528ce",
    daySubtle: alpha("#7747ff", 0.13),
    dayInk: N[0],
    night: "#a78bff",
    nightStrong: "#c7b7ff",
    nightSubtle: alpha("#7747ff", 0.22),
    nightInk: gray(0.19),
    ctrlDayOn: "#7747ff",
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#8a66ff",
    ctrlNightGlyph: N[0],
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#8a66ff",
  },
  Blue: {
    day: "#0562ef",
    dayStrong: "#074db7",
    daySubtle: alpha("#0562ef", 0.12),
    dayInk: N[0],
    night: "#6ba3ff",
    nightStrong: "#a4c7ff",
    nightSubtle: alpha("#0562ef", 0.22),
    nightInk: gray(0.19),
    ctrlDayOn: "#0562ef",
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#3b82f6",
    ctrlNightGlyph: N[0],
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#3b82f6",
  },
  Green: {
    day: "#0db879",
    dayStrong: "#087c54",
    daySubtle: alpha("#0db879", 0.13),
    dayInk: "#102016",
    night: "#53dca6",
    nightStrong: "#93efd0",
    nightSubtle: alpha("#0db879", 0.2),
    nightInk: gray(0.19),
    ctrlDayOn: "#10a870",
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#1fae78",
    ctrlNightGlyph: N[0],
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#1fae78",
  },
  Amber: {
    day: "#f3ad20",
    dayStrong: "#9c6300",
    daySubtle: alpha("#f3ad20", 0.16),
    dayInk: "#20190d",
    night: "#ffcb62",
    nightStrong: "#ffe0a1",
    nightSubtle: alpha("#f3ad20", 0.2),
    nightInk: gray(0.19),
    ctrlDayOn: "#eda11a",
    ctrlDayGlyph: "#2a1c03",
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#e8a52a",
    ctrlNightGlyph: "#241803",
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#e8a52a",
  },
  Orange: {
    day: "#f48120",
    dayStrong: "#aa4700",
    daySubtle: alpha("#f48120", 0.13),
    dayInk: "#17130f",
    night: "#ffad5e",
    nightStrong: "#ffd0a0",
    nightSubtle: alpha("#f48120", 0.2),
    nightInk: "#17130f",
    ctrlDayOn: "#f07818",
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#ef873a",
    ctrlNightGlyph: N[0],
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#ef873a",
  },
  Coral: {
    day: "#f15f55",
    dayStrong: "#b92c27",
    daySubtle: alpha("#f15f55", 0.14),
    dayInk: "#21110f",
    night: "#ff9386",
    nightStrong: "#ffc1ba",
    nightSubtle: alpha("#f15f55", 0.2),
    nightInk: gray(0.19),
    ctrlDayOn: "#ec564b",
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#ec6a60",
    ctrlNightGlyph: N[0],
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#ec6a60",
  },
  Rose: {
    day: "#ed4e9d",
    dayStrong: "#ae2570",
    daySubtle: alpha("#ed4e9d", 0.14),
    dayInk: "#250f1b",
    night: "#ff8bc5",
    nightStrong: "#ffc0df",
    nightSubtle: alpha("#ed4e9d", 0.2),
    nightInk: gray(0.19),
    ctrlDayOn: "#e64494",
    ctrlDayGlyph: N[0],
    ctrlDayThumbOn: N[0],
    ctrlNightOn: "#e457a0",
    ctrlNightGlyph: N[0],
    ctrlNightThumbOn: N[0],
    ctrlFillN: "#e457a0",
  },
};

function baseTokens(dark: boolean): Tokens {
  const typography: TypographyTokens = {
    xs: TypeScale.xs,
    sm: TypeScale.sm,
    base: TypeScale.base,
    lg: TypeScale.lg,
    xl: TypeScale.xl,
    xl2: TypeScale.xl2,
    xl3: TypeScale.xl3,
    xl4: TypeScale.xl4,
    xl5: TypeScale.xl5,
    trackingDisplay: TypeScale.trackingDisplay,
    trackingBody: TypeScale.trackingBody,
    leadingDisplay: TypeScale.leadingDisplay,
    leadingBody: TypeScale.leadingBody,
    bodyWeight: TypeScale.bodyWeight,
    labelWeight: TypeScale.labelWeight,
    headingWeight: TypeScale.headingWeight,
  };
  const tones: Tones = dark
    ? {
        teal: oklch(0.79, 0.13, 182),
        sky: oklch(0.79, 0.095, 236),
        orchid: oklch(0.76, 0.15, 322),
        violet: oklch(0.74, 0.125, 290),
        rose: oklch(0.71, 0.155, 8),
        amber: oklch(0.83, 0.12, 78),
        green: oklch(0.79, 0.14, 162),
      }
    : {
        teal: oklch(0.5, 0.095, 182),
        sky: oklch(0.51, 0.11, 240),
        orchid: oklch(0.52, 0.17, 322),
        violet: oklch(0.51, 0.16, 290),
        rose: oklch(0.53, 0.18, 10),
        amber: oklch(0.55, 0.12, 68),
        green: oklch(0.5, 0.12, 162),
      };
  const shadows: ShadowTokens = dark
    ? {
        resting: [shadowLayer(1, 2, 0.18)],
        raised: [shadowLayer(8, 22, 0.22)],
        floating: [shadowLayer(22, 55, 0.34)],
      }
    : {
        resting: [shadowLayer(1, 2, 0.035)],
        raised: [shadowLayer(6, 18, 0.065), shadowLayer(1, 3, 0.035)],
        floating: [shadowLayer(20, 48, 0.105), shadowLayer(3, 10, 0.045)],
      };
  const control: ControlTokens = dark
    ? {
        on: accentEntries.Neutral.ctrlNightOn,
        glyph: accentEntries.Neutral.ctrlNightGlyph,
        track: gray(0.33),
        trackHover: gray(0.37),
        thumb: gray(0.97),
        thumbOn: accentEntries.Neutral.ctrlNightThumbOn,
        fill: accentEntries.Neutral.ctrlFillN,
        onSubtle: alpha(accentEntries.Neutral.ctrlNightOn, 0.1),
        thumbShadow: [
          { spread: 0.5, color: alpha("#000000", 0.3), y: 0, blur: 0 },
          { y: 1, blur: 2, color: alpha("#000000", 0.35), spread: 0 },
          { y: 2, blur: 6, color: alpha("#000000", 0.2), spread: 0 },
        ],
      }
    : {
        on: accentEntries.Neutral.ctrlDayOn,
        glyph: accentEntries.Neutral.ctrlDayGlyph,
        track: gray(0.895),
        trackHover: gray(0.86),
        thumb: N[0],
        thumbOn: accentEntries.Neutral.ctrlDayThumbOn,
        fill: accentEntries.Neutral.ctrlDayOn,
        onSubtle: alpha(accentEntries.Neutral.ctrlDayOn, 0.1),
        thumbShadow: [
          { spread: 0.5, color: alpha("#000000", 0.07), y: 0, blur: 0 },
          { y: 1, blur: 2, color: alpha("#000000", 0.14), spread: 0 },
          { y: 2, blur: 6, color: alpha("#000000", 0.06), spread: 0 },
        ],
      };
  const base: Tokens = dark
    ? {
        dark: true,
        background: gray(0.19),
        surface: gray(0.215),
        surfaceRaised: gray(0.24),
        surfaceMuted: gray(0.26),
        surfaceHover: gray(0.26),
        surfacePressed: gray(0.3),
        borderSubtle: gray(0.25),
        border: gray(0.29),
        borderStrong: gray(0.4),
        foreground: gray(0.96),
        textSecondary: gray(0.77),
        textMuted: gray(0.64),
        accent: "",
        accentStrong: "",
        accentSubtle: "",
        accentForeground: "",
        accentBorder: "",
        control,
        focus: gray(0.77),
        success: tones.green,
        warning: tones.amber,
        danger: tones.rose,
        info: tones.sky,
        tones,
        shadows,
        radius: Radii,
        controlHeight: ControlHeights,
        typography,
      }
    : {
        dark: false,
        background: N[0],
        surface: N[0],
        surfaceRaised: N[0],
        surfaceMuted: N[2],
        surfaceHover: N[2],
        surfacePressed: N[4],
        borderSubtle: gray(0.965),
        border: gray(0.935),
        borderStrong: gray(0.82),
        foreground: N[11],
        textSecondary: N[8],
        textMuted: N[7],
        accent: "",
        accentStrong: "",
        accentSubtle: "",
        accentForeground: "",
        accentBorder: "",
        control,
        focus: N[8],
        success: tones.green,
        warning: tones.amber,
        danger: tones.rose,
        info: tones.sky,
        tones,
        shadows,
        radius: Radii,
        controlHeight: ControlHeights,
        typography,
      };
  return base;
}

const lightBase = baseTokens(false);
const darkBase = baseTokens(true);

function applyAccent(palette: Tokens, accent: AccentName): Tokens {
  const c = accentEntries[accent] || accentEntries.Neutral;
  const borderBase = palette.dark ? darkBase.border : lightBase.border;
  const accentBorder = mixOklab(borderBase, palette.dark ? c.night : c.day, 0.42);
  const control: ControlTokens = {
    ...palette.control,
    on: palette.dark ? c.ctrlNightOn : c.ctrlDayOn,
    glyph: palette.dark ? c.ctrlNightGlyph : c.ctrlDayGlyph,
    thumbOn: palette.dark ? c.ctrlNightThumbOn : c.ctrlDayThumbOn,
    fill: palette.dark ? c.ctrlFillN : c.ctrlDayOn,
    onSubtle: alpha(palette.dark ? c.ctrlNightOn : c.ctrlDayOn, 0.1),
  };
  return {
    ...palette,
    accent: palette.dark ? c.night : c.day,
    accentStrong: palette.dark ? c.nightStrong : c.dayStrong,
    accentSubtle: palette.dark ? c.nightSubtle : c.daySubtle,
    accentForeground: palette.dark ? c.nightInk : c.dayInk,
    accentBorder,
    control,
  };
}

const paletteCache = new Map<string, Tokens>();

/** Palette returns independent concrete colors for drawing/custom edits. */
export function Palette(isDark: boolean, accent: AccentName = "Neutral"): Tokens {
  const key = (isDark ? "d:" : "l:") + accent;
  const hit = paletteCache.get(key);
  if (hit) return hit;
  const t = applyAccent(isDark ? darkBase : lightBase, accent);
  paletteCache.set(key, t);
  return t;
}

/**
 * Map mygoui Tokens to the native ThemeProvider palette prop so built-in
 * MyGo controls (dialogs, inputs, focus ring) follow the same appearance.
 */
export function nativePalette(t: Tokens): Record<string, string | number> {
  const edge = isBrightInk(t.accentForeground) ? N[11] : N[0];
  const selectionAlpha = t.dark ? 0.24 : 0.22;
  return {
    background: t.background,
    surface: t.surface,
    surfaceHover: t.surfaceHover,
    surfacePressed: mix(t.surface, t.foreground, 0.1),
    border: t.border,
    borderStrong: t.borderStrong,
    text: t.foreground,
    textMuted: t.textMuted,
    accent: t.accent,
    accentHover: mix(t.accent, edge, 0.08),
    accentPressed: mix(t.accent, edge, 0.16),
    accentText: t.accentForeground,
    inactiveAccent: t.textMuted,
    focus: t.focus,
    selection: alpha(t.accent, selectionAlpha),
    danger: t.danger,
    warning: t.warning,
    success: t.success,
    inverse: t.foreground,
    inverseText: t.background,
    focusRingWidth: 2,
    focusRingOffset: 2,
    radius: 6,
    fontSize: TypeScale.sm,
  };
}
