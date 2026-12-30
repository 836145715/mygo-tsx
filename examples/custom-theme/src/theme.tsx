import {
  createContext,
  ThemeProvider as CoreThemeProvider,
  useContext,
} from "@mygo-tsx/core";
import type { AnimationSpec } from "@mygo-tsx/core";

export interface CustomTokens {
  bg: string;
  surface: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentText: string;
  radius: number;
  gap: number;
  tag: string;
}

export interface MotionTokens {
  spring: AnimationSpec;
  curve: AnimationSpec;
}

export interface CustomTheme {
  mode: "day" | "night";
  dark: boolean;
  accent: string;
  spacing: number;
  tokens: CustomTokens;
  motion: MotionTokens;
}

const dayTokens: CustomTokens = {
  bg: "#f4f6fb",
  surface: "#ffffff",
  border: "#cbd5e1",
  ink: "#18202f",
  muted: "#5b6475",
  accent: "#2563eb",
  accentText: "#ffffff",
  radius: 12,
  gap: 10,
  tag: "root",
};

const nightTokens: CustomTokens = {
  bg: "#0b1020",
  surface: "#151b2e",
  border: "#2b3652",
  ink: "#e6edf7",
  muted: "#93a0b8",
  accent: "#22c55e",
  accentText: "#052e16",
  radius: 12,
  gap: 10,
  tag: "root",
};

export const customMotion: MotionTokens = {
  spring: {
    spring: { stiffness: 360, damping: 34 },
    pose: true,
    size: true,
  },
  curve: {
    duration: 260,
    easing: [0.16, 1, 0.3, 1],
    colors: true,
    opacity: true,
  },
};

export const defaultTheme: CustomTheme = {
  mode: "day",
  dark: false,
  accent: dayTokens.accent,
  spacing: 10,
  tokens: dayTokens,
  motion: customMotion,
};

export const CustomThemeContext = createContext<CustomTheme>(defaultTheme);

export function useCustomTheme(): CustomTheme {
  return useContext(CustomThemeContext);
}

type ValueOrGetter<T> = T | (() => T);

export interface CustomThemeProps {
  mode?: ValueOrGetter<"day" | "night">;
  accent?: ValueOrGetter<string>;
  spacing?: ValueOrGetter<number>;
  tokens?: ValueOrGetter<Partial<CustomTokens>>;
  children?: unknown;
}

function readValue<T>(value: ValueOrGetter<T>): T {
  return typeof value === "function" ? (value as () => T)() : value;
}

function computeTheme(parent: CustomTheme | null, props: CustomThemeProps): CustomTheme {
  const requestedMode = props.mode !== undefined ? readValue(props.mode) : undefined;
  const mode = requestedMode ?? (parent ? parent.mode : "day");
  const modeTokens = mode === "night" ? nightTokens : dayTokens;
  const modeChanged = parent !== null && mode !== parent.mode;
  const baseTokens = parent && !modeChanged ? parent.tokens : modeTokens;
  const overrides = props.tokens !== undefined ? readValue(props.tokens) : {};
  const merged: CustomTokens = { ...baseTokens, ...overrides };
  const accent = props.accent !== undefined ? readValue(props.accent) : merged.accent;
  const tokens: CustomTokens = { ...merged, accent };
  const spacing =
    props.spacing !== undefined
      ? readValue(props.spacing)
      : parent
        ? parent.spacing
        : 10;
  return {
    mode,
    dark: mode === "night",
    accent,
    spacing,
    tokens,
    motion: parent ? parent.motion : customMotion,
  };
}

function nativePalette(tokens: CustomTokens): Record<string, string | number> {
  return {
    background: tokens.bg,
    surface: tokens.surface,
    surfaceHover: tokens.surface,
    surfacePressed: tokens.surface,
    border: tokens.border,
    borderStrong: tokens.muted,
    text: tokens.ink,
    textMuted: tokens.muted,
    accent: tokens.accent,
    accentHover: tokens.accent,
    accentPressed: tokens.accent,
    accentText: tokens.accentText,
    focus: tokens.accent,
    danger: "#dc2626",
    warning: "#d97706",
    success: "#16a34a",
    radius: tokens.radius,
    fontSize: 14,
  };
}

function renderScope(parent: CustomTheme | null, props: CustomThemeProps): unknown {
  const readTheme = (): CustomTheme => computeTheme(parent, props);
  return (
    <CustomThemeContext.Provider value={readTheme}>
      <CoreThemeProvider
        theme={() => (readTheme().dark ? "dark" : "light")}
        spacing={() => readTheme().spacing}
        palette={() => nativePalette(readTheme().tokens)}
        tokens={() => {
          const tokens = readTheme().tokens;
          return { ...tokens, brand: tokens.accent };
        }}
      >
        {props.children}
      </CoreThemeProvider>
    </CustomThemeContext.Provider>
  );
}

/** Root theme provider: owns custom tokens, motion tokens and the native palette. */
export function ThemeProvider(props: CustomThemeProps = {}): unknown {
  return renderScope(null, props);
}

/** Nested theme scope: inherits the parent theme and overrides selected tokens. */
export function ThemeScope(props: CustomThemeProps = {}): unknown {
  const parent = useContext(CustomThemeContext);
  return renderScope(parent, props);
}
