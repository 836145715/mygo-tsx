import { ThemeProvider as CoreThemeProvider } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { activateAppearance, currentAppearance, markNativeTheme, type Appearance } from "../appearance";
import { Palette, nativePalette } from "../theme";

export interface ThemeProviderProps {
  appearance?: Appearance;
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  key?: string | number;
  children?: unknown;
}

/**
 * Binds the window-level Appearance to the native MyGo ThemeProvider.
 * The native theme receives the full mygoui palette via ThemeProvider's
 * palette override so built-in controls/focus rings match the TSX components.
 */
export function ThemeProvider(props: ThemeProviderProps): unknown {
  const app = props.appearance || currentAppearance();
  activateAppearance(app);
  markNativeTheme(app);
  const theme = () => (app.dark.get() ? "dark" : "light");
  const palette = () => nativePalette(Palette(app.dark.get(), app.accent.get()));
  const spacing = () => app.spacing.get();
  return (
    <CoreThemeProvider
      theme={theme}
      palette={palette}
      spacing={spacing}
      style={props.style}
      label={props.label}
      key={props.key}
    >
      {props.children}
    </CoreThemeProvider>
  );
}
