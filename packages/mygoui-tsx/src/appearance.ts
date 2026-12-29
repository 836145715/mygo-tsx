// Window-level appearance signals bound to the active mygo-tsx runtime.

import { signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { __setThemeColorResolver } from "./theme/color";
import { Palette, type AccentName, type Tokens, type Tones } from "./theme/tokens";

// Appearance (window-level light/dark/accent/motion signals)

export interface Appearance {
  dark: Signal<boolean>;
  accent: Signal<AccentName>;
  reduceMotion: Signal<boolean>;
  spacing: Signal<number>;
}

export interface AppearanceInit {
  dark?: boolean;
  accent?: AccentName;
  reduceMotion?: boolean;
  spacing?: number;
}

export function createAppearance(init: AppearanceInit = {}): Appearance {
  return {
    dark: signal(Boolean(init.dark)),
    accent: signal<AccentName>(init.accent || "Neutral"),
    reduceMotion: signal(Boolean(init.reduceMotion)),
    spacing: signal(init.spacing === undefined ? 4 : init.spacing),
  };
}

export let activeAppearance: Appearance = createAppearance();

/** The Appearance currently bound to this JS runtime (set by ThemeProvider). */
export function currentAppearance(): Appearance {
  return activeAppearance;
}

/** Bind a new active Appearance (called by ThemeProvider on mount/render). */
export function activateAppearance(app: Appearance): Appearance {
  activeAppearance = app;
  return app;
}

// Appearances whose colors are rendered through a native ThemeProvider palette
// (see markNativeTheme). Only those may use native theme color tokens / light-
// dark pair values; components used without ThemeProvider keep concrete hex
// values from Palette() so their standalone appearance is unchanged.
const nativeApps = new WeakSet<Appearance>();

export function markNativeTheme(app: Appearance): void {
  nativeApps.add(app);
}

const lightBase = Palette(false, "Neutral");
const darkBase = Palette(true, "Neutral");

function ld(light: string, dark: string): string {
  return "ld:" + light + ":" + dark;
}

// Direct UIArc token fields whose values equal the native MyGo theme palette
// fields populated by ThemeProvider's nativePalette(). Returning the token name
// lets the adapter resolve the color from the active theme without JS style
// recomputation on theme/accent switches.
const NATIVE_TOKENS: Record<string, string> = {
  background: "background",
  surface: "surface",
  surfaceHover: "surfaceHover",
  surfaceMuted: "surfaceHover",
  surfacePressed: "surfacePressed",
  border: "border",
  borderStrong: "borderStrong",
  foreground: "text",
  textMuted: "textMuted",
  accent: "accent",
  accentForeground: "accentText",
  danger: "danger",
  warning: "warning",
  success: "success",
  focus: "focus",
};

// Tokens that only depend on light/dark appearance (not accent) are encoded as
// a light/dark pair resolved by the adapter through MyGo's LightDark colors.
const PAIR_TOKENS: Record<string, string> = {
  textSecondary: ld(lightBase.textSecondary, darkBase.textSecondary),
  borderSubtle: ld(lightBase.borderSubtle, darkBase.borderSubtle),
  surfaceRaised: ld(lightBase.surfaceRaised, darkBase.surfaceRaised),
};

const toneTokens: Tones = {
  teal: ld(lightBase.tones.teal, darkBase.tones.teal),
  sky: ld(lightBase.tones.sky, darkBase.tones.sky),
  orchid: ld(lightBase.tones.orchid, darkBase.tones.orchid),
  violet: ld(lightBase.tones.violet, darkBase.tones.violet),
  rose: ld(lightBase.tones.rose, darkBase.tones.rose),
  amber: ld(lightBase.tones.amber, darkBase.tones.amber),
  green: ld(lightBase.tones.green, darkBase.tones.green),
};

const STATIC_FIELDS = new Set<string>([
  "spacing",
  "icons",
  "focusRing",
  "radius",
  "controlHeight",
  "typography",
]);

// Native MyGo token name -> UIArc Palette field and whether that field depends
// on the accent. Used by the color math resolver during style construction.
const TOKEN_FIELDS: Record<string, readonly [keyof Tokens, boolean]> = {
  background: ["background", false],
  surface: ["surface", false],
  surfaceHover: ["surfaceHover", false],
  surfacePressed: ["surfacePressed", false],
  border: ["border", false],
  borderStrong: ["borderStrong", false],
  text: ["foreground", false],
  textMuted: ["textMuted", false],
  accent: ["accent", true],
  accentText: ["accentForeground", true],
  focus: ["focus", false],
  danger: ["danger", false],
  warning: ["warning", false],
  success: ["success", false],
};

function nativeField(app: Appearance, prop: string): any {
  const token = NATIVE_TOKENS[prop];
  if (token) return token;
  const pair = PAIR_TOKENS[prop];
  if (pair) return pair;
  if (prop === "tones") return toneTokens;
  if (prop === "info") return toneTokens.sky;
  if (prop === "shadows") {
    // Shadow layers have different geometry per mode, so resolve the concrete
    // set for the current light/dark appearance (independent of accent).
    return Palette(app.dark.get(), "Neutral").shadows;
  }
  if (prop === "dark") return app.dark.get();
  if (STATIC_FIELDS.has(prop)) return (lightBase as any)[prop];
  if (prop === "control" || prop === "accentStrong" || prop === "accentSubtle" || prop === "accentBorder") {
    return (Palette(app.dark.get(), app.accent.get()) as any)[prop];
  }
  return (Palette(app.dark.get(), app.accent.get()) as any)[prop];
}

const tokenProxyCache = new WeakMap<Appearance, Tokens>();

/**
 * Lazy Tokens view for the current component styles. Property access only
 * reads the appearance signals that the requested token actually depends on.
 * Inside a native ThemeProvider (markNativeTheme) common color tokens resolve
 * through the MyGo theme palette so theme switches do not rebuild every style.
 */
export function themedTokens(app: Appearance): Tokens {
  const cached = tokenProxyCache.get(app);
  if (cached) return cached;
  const proxy = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        if (nativeApps.has(app)) return nativeField(app, prop);
        return (Palette(app.dark.get(), app.accent.get()) as any)[prop];
      },
      has(_target, prop) {
        return typeof prop === "string";
      },
    }
  ) as Tokens;
  tokenProxyCache.set(app, proxy);
  return proxy;
}

export function tokens(): Tokens {
  return themedTokens(activeAppearance);
}

export function tokenStyle<T>(compute: (t: Tokens, app: Appearance) => T): () => T {
  return () => compute(themedTokens(activeAppearance), activeAppearance);
}

// Resolve native token names and "ld:light:dark" pairs for the exported color
// math helpers (mix/alpha/mixOklab) when styles combine token fields.
__setThemeColorResolver((color: string): string | undefined => {
  if (color.startsWith("ld:")) {
    const rest = color.slice(3);
    const idx = rest.indexOf(":");
    if (idx <= 0 || idx === rest.length - 1) return undefined;
    return activeAppearance.dark.get() ? rest.slice(idx + 1) : rest.slice(0, idx);
  }
  const entry = TOKEN_FIELDS[color];
  if (!entry) return undefined;
  const [field, accentDependent] = entry;
  const dark = activeAppearance.dark.get();
  const palette = accentDependent
    ? Palette(dark, activeAppearance.accent.get())
    : Palette(dark, "Neutral");
  const value = (palette as any)[field];
  return typeof value === "string" ? value : undefined;
});
