import { ThemeProvider as CoreThemeProvider } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  activateAppearance,
  createThemeScopeRuntime,
  currentAppearance,
  currentThemeScope,
  flattenScopeCustomTokens,
  markNativeTheme,
  scopedNativePalette,
  ThemeScopeContext,
  type Appearance,
  type AccentName,
  type ThemeScopeRuntime,
} from "../appearance";

export interface ThemeScopeProps {
  /** Light/dark override for this subtree ("inherit" follows the parent scope). */
  theme?: Reactive<"light" | "dark" | "inherit">;
  /** Boolean light/dark shorthand (used when `theme` is omitted). */
  dark?: Reactive<boolean>;
  accent?: Reactive<AccentName>;
  spacing?: Reactive<number>;
  reduceMotion?: Reactive<boolean>;
  /** Partial built-in palette override (e.g. { surface, accent, danger }). */
  palette?: Reactive<Record<string, unknown>>;
  /** Custom semantic tokens merged over built-in Palette/Tokens. */
  tokens?: Reactive<Record<string, unknown>>;
  /** Alias/additional custom token map merged after `tokens`. */
  extendPalette?: Reactive<Record<string, unknown>>;
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  key?: string | number;
  children?: unknown;
}

export interface ThemeProviderProps extends ThemeScopeProps {
  /** Window-level Appearance bound at the root (or base for nested scopes). */
  appearance?: Appearance;
}

function renderThemeScope(props: ThemeProviderProps, rootProvider: boolean): unknown {
  const parent = currentThemeScope();
  const isRoot = rootProvider && !parent;
  let runtime: ThemeScopeRuntime;
  if (isRoot) {
    const base = props.appearance || currentAppearance();
    activateAppearance(base);
    runtime = createThemeScopeRuntime(null, base, props, true);
    if (runtime.appearance === base) {
      // Root with no overrides keeps the existing native-token fast path.
      markNativeTheme(base);
    }
  } else {
    const base = props.appearance || (parent ? parent.appearance : currentAppearance());
    runtime = createThemeScopeRuntime(parent, base, props, false);
  }
  const app = runtime.appearance;
  const theme = () => (app.dark.get() ? "dark" : "light");
  const palette = () => scopedNativePalette(app);
  const spacing = () => app.spacing.get();
  const reduceMotion = () => app.reduceMotion.get();
  const tokens = () => flattenScopeCustomTokens(runtime);

  return (
    <ThemeScopeContext.Provider value={runtime}>
      <CoreThemeProvider
        theme={theme}
        palette={palette}
        spacing={spacing}
        reduceMotion={reduceMotion}
        tokens={tokens}
        style={props.style}
        label={props.label}
        windowTheme={isRoot}
        key={props.key}
      >
        {props.children}
      </CoreThemeProvider>
    </ThemeScopeContext.Provider>
  );
}

/**
 * Root window/provider entry for mygoui Appearance, or a nested theme scope
 * when rendered inside another ThemeProvider/ThemeScope. Nested usage never
 * mutates the window-level activeAppearance.
 */
export function ThemeProvider(props: ThemeProviderProps = {}): unknown {
  return renderThemeScope(props, true);
}

/**
 * Subtree-scoped theme/palette/accent/spacing/custom-token override. Does not
 * affect the window Appearance or sibling subtrees; nested scopes inherit and
 * can override ancestor tokens.
 */
export function ThemeScope(props: ThemeScopeProps = {}): unknown {
  return renderThemeScope(props, false);
}
