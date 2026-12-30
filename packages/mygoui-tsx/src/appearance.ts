// Appearance (window-level light/dark/accent/motion signals), nested ThemeScope
// contexts and reactive token views (built-in Palette + custom tokens).

import { createContext, signal, useContext } from "@mygo-tsx/core";
import type { Reactive, Signal } from "@mygo-tsx/core";
import { __setThemeColorResolver } from "./theme/color";
import { Palette, nativePalette, type AccentName, type Tokens, type Tones } from "./theme/tokens";

export type { AccentName } from "./theme/tokens";

// ---------------------------------------------------------------------------
// Appearance signals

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

/** Bind a new active window-level Appearance (called by root ThemeProvider). */
export function activateAppearance(app: Appearance): Appearance {
  activeAppearance = app;
  return app;
}

// ---------------------------------------------------------------------------
// Theme scope context (nested ThemeProvider / ThemeScope)

export interface ThemeScopeRuntime {
  parent: ThemeScopeRuntime | null;
  appearance: Appearance;
  readPaletteOverrides: () => Record<string, unknown> | undefined;
  readCustomTokens: () => Record<string, unknown> | undefined;
}

export const ThemeScopeContext = createContext<ThemeScopeRuntime | null>(null);

const scopeByAppearance = new WeakMap<Appearance, ThemeScopeRuntime>();

function isSignalLike<T>(value: unknown): value is Signal<T> {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as any).get === "function" &&
    typeof (value as any).set === "function"
  );
}

function readReactive<T>(value: Reactive<T> | undefined, track = true): T | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "function") return (value as () => T)();
  if (isSignalLike<T>(value)) return track ? value.get() : value.peek();
  return value as T;
}

function readMapProp(value: any): Record<string, unknown> | undefined {
  const resolved = readReactive<any>(value, true);
  if (!resolved || typeof resolved !== "object" || Array.isArray(resolved)) return undefined;
  return resolved as Record<string, unknown>;
}

function resolveTokenValue(value: unknown): unknown {
  if (typeof value === "function") return (value as () => unknown)();
  if (isSignalLike(value)) return value.get();
  return value;
}

function mergeTokenMaps(
  primary: Record<string, unknown> | undefined,
  extended: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!primary && !extended) return undefined;
  if (!primary) return extended;
  if (!extended) return primary;
  return { ...primary, ...extended };
}

function derivedSignal<T>(readBase: (track: boolean) => T, prop?: unknown): Signal<T> {
  const local = signal<T | undefined>(undefined);
  const writeTarget = isSignalLike<T>(prop) ? prop : null;
  const read = (track: boolean): T => {
    const localValue = track ? local.get() : local.peek();
    if (localValue !== undefined) return localValue;
    return readBase(track);
  };
  return {
    get: () => read(true),
    peek: () => read(false),
    set: (v: T) => {
      if (writeTarget) writeTarget.set(v);
      else local.set(v);
    },
    update: (fn: (v: T) => T) => {
      const next = fn(read(true));
      if (writeTarget) writeTarget.set(next);
      else local.set(next);
    },
  };
}

function deriveAppearance(base: Appearance, props: any): Appearance {
  const hasTheme = props.theme !== undefined;
  const darkBase = hasTheme
    ? (track: boolean): boolean => {
        const mode = readReactive<"light" | "dark" | "inherit">(props.theme, track);
        if (mode === "dark") return true;
        if (mode === "light") return false;
        return track ? base.dark.get() : base.dark.peek();
      }
    : props.dark !== undefined
      ? (track: boolean): boolean => Boolean(readReactive<boolean>(props.dark, track))
      : (track: boolean): boolean => (track ? base.dark.get() : base.dark.peek());
  const accentBase =
    props.accent !== undefined
      ? (track: boolean): AccentName => (readReactive<AccentName>(props.accent, track) || "Neutral") as AccentName
      : (track: boolean): AccentName => (track ? base.accent.get() : base.accent.peek());
  const spacingBase =
    props.spacing !== undefined
      ? (track: boolean): number => Number(readReactive<number>(props.spacing, track) ?? 4)
      : (track: boolean): number => (track ? base.spacing.get() : base.spacing.peek());
  const reduceBase =
    props.reduceMotion !== undefined
      ? (track: boolean): boolean => Boolean(readReactive<boolean>(props.reduceMotion, track))
      : (track: boolean): boolean => (track ? base.reduceMotion.get() : base.reduceMotion.peek());
  return {
    dark: derivedSignal(darkBase, hasTheme ? undefined : props.dark),
    accent: derivedSignal(accentBase, props.accent),
    spacing: derivedSignal(spacingBase, props.spacing),
    reduceMotion: derivedSignal(reduceBase, props.reduceMotion),
  };
}

/** Whether scope props contain any theme/appearance/token override. */
export function hasThemeOverrides(props: any): boolean {
  return (
    props.theme !== undefined ||
    props.dark !== undefined ||
    props.accent !== undefined ||
    props.spacing !== undefined ||
    props.reduceMotion !== undefined ||
    props.palette !== undefined ||
    props.tokens !== undefined ||
    props.extendPalette !== undefined
  );
}

/**
 * Create a theme scope runtime for a ThemeProvider (root) or ThemeScope
 * (nested). `reuseBase` keeps the base appearance identity when there are no
 * appearance overrides (root ThemeProvider compatibility).
 */
export function createThemeScopeRuntime(
  parent: ThemeScopeRuntime | null,
  base: Appearance,
  props: any,
  reuseBase = false
): ThemeScopeRuntime {
  const app = reuseBase && !hasThemeOverrides(props) ? base : deriveAppearance(base, props);
  const runtime: ThemeScopeRuntime = {
    parent,
    appearance: app,
    readPaletteOverrides: () => readMapProp(props.palette),
    readCustomTokens: () => mergeTokenMaps(readMapProp(props.tokens), readMapProp(props.extendPalette)),
  };
  scopeByAppearance.set(app, runtime);
  return runtime;
}

/** Nearest theme scope runtime during component render (null outside providers). */
export function currentThemeScope(): ThemeScopeRuntime | null {
  return useContext(ThemeScopeContext);
}

/** The Appearance visible at the current component render position. */
export function currentAppearance(): Appearance {
  const scope = useContext(ThemeScopeContext);
  return scope ? scope.appearance : activeAppearance;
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

interface ScopeTokenHit {
  found: boolean;
  value?: unknown;
}

function lookupScopeToken(app: Appearance, name: string): ScopeTokenHit {
  for (
    let runtime: ThemeScopeRuntime | null = scopeByAppearance.get(app) || null;
    runtime;
    runtime = runtime.parent
  ) {
    const custom = runtime.readCustomTokens();
    if (custom && Object.prototype.hasOwnProperty.call(custom, name)) {
      return { found: true, value: resolveTokenValue(custom[name]) };
    }
    const palette = runtime.readPaletteOverrides();
    if (palette && Object.prototype.hasOwnProperty.call(palette, name)) {
      return { found: true, value: resolveTokenValue(palette[name]) };
    }
  }
  return { found: false };
}

function concreteTokensForApp(app: Appearance): Tokens {
  const base = Palette(app.dark.get(), app.accent.get()) as any;
  const runtime = scopeByAppearance.get(app);
  if (!runtime) return base as Tokens;
  const chain: ThemeScopeRuntime[] = [];
  for (let cur: ThemeScopeRuntime | null = runtime; cur; cur = cur.parent) chain.push(cur);
  let merged: any = null;
  for (let i = chain.length - 1; i >= 0; i--) {
    const maps = [chain[i].readPaletteOverrides(), chain[i].readCustomTokens()];
    for (const map of maps) {
      if (!map) continue;
      for (const key of Object.keys(map)) {
        if (!Object.prototype.hasOwnProperty.call(base, key)) continue;
        const value = resolveTokenValue(map[key]);
        if (value === undefined) continue;
        if (!merged) merged = { ...base };
        merged[key] = value;
      }
    }
  }
  return (merged || base) as Tokens;
}

/** Native palette for an appearance, including scoped palette/token overrides. */
export function scopedNativePalette(app: Appearance): Record<string, string | number> {
  return nativePalette(concreteTokensForApp(app));
}

/** Flattened JSON-safe custom tokens from a scope and its ancestors. */
export function flattenScopeCustomTokens(runtime: ThemeScopeRuntime | null): Record<string, unknown> {
  if (!runtime) return {};
  const chain: ThemeScopeRuntime[] = [];
  for (let cur: ThemeScopeRuntime | null = runtime; cur; cur = cur.parent) chain.push(cur);
  const out: Record<string, unknown> = {};
  for (let i = chain.length - 1; i >= 0; i--) {
    const map = chain[i].readCustomTokens();
    if (!map) continue;
    for (const key of Object.keys(map)) {
      const value = resolveTokenValue(map[key]);
      if (typeof value === "function" || typeof value === "symbol" || value === undefined) continue;
      out[key] = value;
    }
  }
  return out;
}

const tokenProxyCache = new WeakMap<Appearance, Tokens>();

/**
 * Lazy Tokens view for the current component styles. Property access only
 * reads the appearance signals that the requested token actually depends on.
 * Inside a native ThemeProvider (markNativeTheme) common color tokens resolve
 * through the MyGo theme palette so theme switches do not rebuild every style.
 * Nearest ThemeScope custom tokens and palette overrides take precedence.
 */
export function themedTokens(app: Appearance): Tokens {
  const cached = tokenProxyCache.get(app);
  if (cached) return cached;
  const proxy = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        const hit = lookupScopeToken(app, prop);
        if (hit.found) return hit.value;
        if (nativeApps.has(app)) return nativeField(app, prop);
        return (Palette(app.dark.get(), app.accent.get()) as any)[prop];
      },
      has(_target, prop) {
        return typeof prop === "string";
      },
      ownKeys() {
        const keys = new Set<string>(Object.keys(Palette(app.dark.peek(), app.accent.peek())));
        for (
          let runtime: ThemeScopeRuntime | null = scopeByAppearance.get(app) || null;
          runtime;
          runtime = runtime.parent
        ) {
          for (const map of [runtime.readCustomTokens(), runtime.readPaletteOverrides()]) {
            if (map) for (const key of Object.keys(map)) keys.add(key);
          }
        }
        return Array.from(keys);
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (typeof prop !== "string") return undefined;
        const value = (proxy as any)[prop];
        if (value === undefined) return undefined;
        return { configurable: true, enumerable: true, value, writable: false };
      },
    }
  ) as Tokens;
  tokenProxyCache.set(app, proxy);
  return proxy;
}

/** Current scoped tokens (alias of useTokens for imperative/test use). */
export function tokens(): Tokens {
  return themedTokens(currentAppearance());
}

export function tokenStyle<T>(compute: (t: Tokens, app: Appearance) => T): () => T {
  const app = currentAppearance();
  return () => compute(themedTokens(app), app);
}

// ---------------------------------------------------------------------------
// Theme hooks

export interface ThemeHandle {
  appearance: Appearance;
  tokens: Tokens;
  dark: () => boolean;
  accent: () => AccentName;
  spacing: () => number;
  reduceMotion: () => boolean;
  token<T = unknown>(name: string, fallback?: T): T | undefined;
  nativePalette: () => Record<string, string | number>;
}

function makeThemeHandle(app: Appearance): ThemeHandle {
  return {
    appearance: app,
    tokens: themedTokens(app),
    dark: () => app.dark.get(),
    accent: () => app.accent.get(),
    spacing: () => app.spacing.get(),
    reduceMotion: () => app.reduceMotion.get(),
    token<T = unknown>(name: string, fallback?: T): T | undefined {
      const hit = lookupScopeToken(app, name);
      const value = hit.found ? resolveTokenValue(hit.value) : undefined;
      return (value === undefined ? fallback : value) as T | undefined;
    },
    nativePalette: () => scopedNativePalette(app),
  };
}

/** Nearest theme scope handle: appearance signals, tokens and custom lookup. */
export function useTheme(): ThemeHandle {
  const scope = useContext(ThemeScopeContext);
  return makeThemeHandle(scope ? scope.appearance : activeAppearance);
}

/** Nearest theme tokens including built-in Palette and custom tokens. */
export function useTokens(): Tokens {
  return useTheme().tokens;
}

/** Read one custom token from the nearest theme scope. */
export function useToken<T = unknown>(name: string, fallback?: T): T | undefined {
  return useTheme().token<T>(name, fallback);
}

/** Whether reduced motion is requested in the nearest theme scope. */
export function useReduceMotion(): boolean {
  return currentAppearance().reduceMotion.get();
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
