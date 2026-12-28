// Window-level appearance signals bound to the active mygo-tsx runtime.

import { signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Palette, type AccentName, type Tokens } from "./theme";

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

export function tokens(): Tokens {
  return Palette(activeAppearance.dark.get(), activeAppearance.accent.get());
}

export function tokenStyle<T>(compute: (t: Tokens, app: Appearance) => T): () => T {
  return () => compute(tokens(), activeAppearance);
}
