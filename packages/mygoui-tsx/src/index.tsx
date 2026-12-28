// mygoui-tsx: mygoui (UIArc) inspired components rebuilt with mygo-tsx.
//
// MIT License. Inspired by / ported design tokens from Cyenoch/mygoui
// (https://github.com/Cyenoch/mygoui, MIT) and Arc design tokens by
// Elia Kuratli (MIT). This is an unofficial TSX reimplementation; see
// ../README.md and ../NOTICE.md.

import {
  Box,
  Row,
  Text,
  ButtonBase,
  Show,
  Spinner as CoreSpinner,
  ThemeProvider as CoreThemeProvider,
  signal,
} from "@mygo-tsx/core";
import type { EventPayload, Reactive, ShadowSpec, Signal, StyleSpec } from "@mygo-tsx/core";
import {
  MotionTokens,
  Palette,
  Radii,
  TypeScale,
  alpha,
  mix,
  mixOklab,
  nativePalette,
  type AccentName,
  type BadgeTone,
  type Tokens,
} from "./theme";

export * from "./theme";

// ---------------------------------------------------------------------------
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

let activeAppearance: Appearance = createAppearance();

/** The Appearance currently bound to this JS runtime (set by ThemeProvider). */
export function currentAppearance(): Appearance {
  return activeAppearance;
}

function tokens(): Tokens {
  return Palette(activeAppearance.dark.get(), activeAppearance.accent.get());
}

function tokenStyle<T>(compute: (t: Tokens, app: Appearance) => T): () => T {
  return () => compute(tokens(), activeAppearance);
}

// ---------------------------------------------------------------------------
// Shared component props/helpers

export type Size = "small" | "medium" | "large";
export type LooseSize = Size | "sm" | "md" | "lg";

export interface ComponentBaseProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

type TextSource = string | number | (() => string | number) | TextSource[];

function toTextGetter(raw: unknown, fallback = ""): () => string {
  if (typeof raw === "function") {
    return () => {
      const v = (raw as () => unknown)();
      return v === undefined || v === null ? "" : String(v);
    };
  }
  if (Array.isArray(raw)) {
    const parts = raw.map((item) => toTextGetter(item, ""));
    return () => parts.map((p) => p()).join("");
  }
  if (raw === undefined || raw === null || typeof raw === "boolean" || typeof raw === "object") {
    return () => fallback;
  }
  const s = String(raw);
  return () => s;
}

function propText(props: any, fallback = ""): () => string {
  const raw: TextSource | unknown = props.text !== undefined ? props.text : props.children;
  return toTextGetter(raw, fallback);
}

function labelProp(props: any, text: () => string): Reactive<string> {
  if (props.label !== undefined) return props.label;
  return () => text();
}

function mergeStyle(
  base: () => StyleSpec,
  override?: StyleSpec | (() => StyleSpec)
): () => StyleSpec {
  return () => {
    const b = base();
    const o = typeof override === "function" ? override() : override;
    return o ? { ...b, ...o } : b;
  };
}

function normalizeSize(size?: LooseSize): Size {
  switch (size) {
    case "sm":
    case "small":
      return "small";
    case "lg":
    case "large":
      return "large";
    default:
      return "medium";
  }
}

// ---------------------------------------------------------------------------
// ThemeProvider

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
  const app = props.appearance || activeAppearance;
  activeAppearance = app;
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

// ---------------------------------------------------------------------------
// Badge

export interface BadgeProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: TextSource;
  tone?: BadgeTone;
  size?: LooseSize;
  outline?: boolean;
  pill?: boolean;
  dot?: boolean;
}

function toneColor(t: Tokens, tone: BadgeTone): string {
  switch (tone) {
    case "info":
      return t.info;
    case "success":
    case "green":
      return t.tones.green;
    case "warning":
    case "amber":
      return t.tones.amber;
    case "danger":
    case "rose":
      return t.tones.rose;
    case "teal":
      return t.tones.teal;
    case "sky":
      return t.tones.sky;
    case "orchid":
      return t.tones.orchid;
    case "violet":
      return t.tones.violet;
    default:
      return t.textSecondary;
  }
}

function badgeColors(
  t: Tokens,
  tone: BadgeTone,
  outline: boolean
): { bg: string; fg: string; mark: string; border: string } {
  const base = toneColor(t, tone);
  let tint = 0.1;
  let inkMix = 0.84;
  if (t.dark) {
    tint = 0.12;
    inkMix = 0.94;
  } else if (tone === "warning" || tone === "amber") {
    // Amber is bright in daylight, so deepen its ink further toward Foreground.
    inkMix = 0.72;
  }
  const bg = mixOklab(t.surface, base, tint);
  const fg = mixOklab(t.foreground, base, inkMix);
  const mark = mixOklab(t.foreground, base, 0.88);
  let border = "#00000000";
  if (outline) {
    const borderMix = t.dark ? 0.22 : 0.14;
    border = mixOklab(t.border, base, borderMix);
  }
  return { bg, fg, mark, border };
}

interface BadgeMetrics {
  height: number;
  radius: number;
  padX: number;
  gap: number;
  fontSize: number;
  dotSize: number;
}

function badgeMetrics(size: Size, pill: boolean): BadgeMetrics {
  let m: BadgeMetrics = {
    height: 24,
    radius: Radii.badge,
    padX: 10,
    gap: 5,
    fontSize: TypeScale.xs,
    dotSize: 6,
  };
  if (size === "small") {
    m = { height: 20, radius: 5, padX: 8, gap: 4, fontSize: 11, dotSize: 5 };
  } else if (size === "large") {
    m = {
      height: 28,
      radius: 7,
      padX: 12,
      gap: 6,
      fontSize: TypeScale.sm,
      dotSize: 7,
    };
  }
  if (pill) m.radius = Radii.pill;
  return m;
}

/** Soft Oklab-tinted badge, matching mygoui BadgeWith. */
export function Badge(props: BadgeProps = {}): unknown {
  const app = activeAppearance;
  const text = propText(props, "");
  const tone = props.tone || "neutral";
  const size = normalizeSize(props.size);
  const outline = Boolean(props.outline);
  const pill = Boolean(props.pill);
  const dot = Boolean(props.dot);
  const m = badgeMetrics(size, pill);
  const padStart = dot ? Math.max(m.padX - 1, 4) : m.padX;
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    const c = badgeColors(t, tone, outline);
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: "fit",
      shrink: 0,
      minH: m.height,
      pl: padStart,
      pr: m.padX,
      gap: m.gap,
      radius: m.radius,
      borderWidth: 1,
      fontSize: m.fontSize,
      fontWeight: 500,
      overflow: "clip",
      bg: c.bg,
      fg: c.fg,
      borderColor: c.border,
      animate: {
        duration: MotionTokens.duration.standard,
        easing: MotionTokens.ease.standard,
        colors: true,
      },
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const dotStyle = tokenStyle((t) => {
    const c = badgeColors(t, tone, outline);
    return { w: m.dotSize, h: m.dotSize, radius: Radii.pill, bg: c.mark, shrink: 0 };
  });
  return (
    <Row
      style={style}
      label={labelProp(props, text)}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      {dot ? <Box style={dotStyle} /> : null}
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    </Row>
  );
}

// ---------------------------------------------------------------------------
// Kbd

export interface KbdProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: TextSource;
  subtle?: boolean;
}

/** Flat keyboard shortcut badge or subtle hint, matching mygoui KbdText. */
export function Kbd(props: KbdProps = {}): unknown {
  const app = activeAppearance;
  const text = propText(props, "");
  const subtle = Boolean(props.subtle);
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    const visual = {
      direction: "horizontal" as const,
      align: "center" as const,
      justify: "center" as const,
      w: "fit" as const,
      h: "fit" as const,
      shrink: 0,
      fontWeight: 500,
      fontSize: TypeScale.xs,
    };
    if (subtle) {
      return {
        ...visual,
        px: 0,
        py: 0,
        gap: 2,
        borderWidth: 0,
        bg: "#00000000",
        fg: t.textMuted,
      };
    }
    return {
      ...visual,
      minW: 22,
      minH: 22,
      h: 22,
      px: 6,
      py: 0,
      gap: 3,
      radius: Radii.badge,
      borderWidth: 1,
      bg: t.surfaceMuted,
      borderColor: t.border,
      fg: t.textMuted,
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  return (
    <Row
      style={style}
      label={labelProp(props, text)}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    </Row>
  );
}

// ---------------------------------------------------------------------------
// Separator

export interface SeparatorProps extends ComponentBaseProps {
  orientation?: "horizontal" | "vertical";
}

/**
 * Crisp 1px BorderSubtle divider. Without an explicit orientation it stretches
 * across a Column (horizontal) or down a Row (vertical), matching mygoui's
 * inferred-axis Separator.
 */
export function Separator(props: SeparatorProps = {}): unknown {
  const app = activeAppearance;
  const orientation = props.orientation;
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    const axis: StyleSpec =
      orientation === "horizontal"
        ? { h: 1 }
        : orientation === "vertical"
        ? { w: 1 }
        : {};
    return {
      ...axis,
      minW: 1,
      minH: 1,
      alignSelf: "stretch",
      shrink: 0,
      bg: t.borderSubtle,
      borderWidth: 0,
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  return (
    <Box
      style={style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    />
  );
}

// ---------------------------------------------------------------------------
// Spinner

export interface SpinnerProps extends ComponentBaseProps {
  size?: LooseSize;
  /** Accessible progress name; defaults to "Loading". */
  label?: Reactive<string>;
}

/**
 * Spinning progress indicator (14/18/24 DIP). Continuous rotation is a native
 * MyGo Spinner (ui.Spinner) added to mygo-tsx core for this slice; it never
 * runs a JS frame loop and keeps turning under reduced motion like system
 * spinners, whereas mygoui swaps to a static glyph when ReduceMotion is on.
 */
export function Spinner(props: SpinnerProps = {}): unknown {
  const app = activeAppearance;
  const size = normalizeSize(props.size);
  const dim = size === "small" ? 14 : size === "large" ? 24 : 18;
  const label = props.label !== undefined ? props.label : "Loading";
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    return { w: dim, h: dim, fg: t.textMuted, shrink: 0 };
  };
  const style = mergeStyle(baseStyle, props.style);
  return (
    <CoreSpinner
      label={label}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    />
  );
}

// ---------------------------------------------------------------------------
// Button

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: TextSource;
  variant?: ButtonVariant;
  size?: LooseSize;
  loading?: Reactive<boolean>;
  onClick?: (event: EventPayload) => void;
}

function buttonFace(variant: ButtonVariant, t: Tokens): StyleSpec {
  switch (variant) {
    case "secondary":
      return {
        bg: t.surface,
        fg: t.foreground,
        borderColor: t.border,
        hover: {
          bg: t.surfaceMuted,
          borderColor: t.borderStrong,
          shadow: t.shadows.resting,
        },
        pressed: {
          bg: t.surfaceMuted,
          borderColor: t.borderStrong,
        },
        disabled: {
          opacity: 1,
          bg: t.surfaceMuted,
          fg: t.textMuted,
          borderColor: t.border,
        },
      };
    case "ghost":
      return {
        bg: "#00000000",
        fg: t.textSecondary,
        borderColor: "#00000000",
        hover: {
          bg: t.surfaceMuted,
          fg: t.foreground,
        },
        pressed: {
          bg: t.surfaceMuted,
          fg: t.foreground,
        },
        disabled: {
          opacity: 1,
          fg: t.textMuted,
        },
      };
    case "danger":
      return {
        bg: t.surface,
        fg: t.danger,
        borderColor: t.border,
        hover: {
          bg: t.surfaceMuted,
          borderColor: t.danger,
          fg: t.danger,
        },
        pressed: {
          bg: t.surfaceMuted,
          borderColor: t.danger,
          fg: t.danger,
        },
        disabled: {
          opacity: 1,
          bg: t.surfaceMuted,
          fg: mixOklab(t.danger, t.textMuted, 0.28),
          borderColor: t.border,
        },
      };
    default:
      return {
        bg: t.foreground,
        fg: t.background,
        borderColor: t.foreground,
        hover: {
          bg: mix(t.foreground, t.background, 0.09),
          shadow: t.shadows.resting,
        },
        pressed: {
          bg: mix(t.foreground, t.background, 0.16),
        },
        disabled: {
          opacity: 0.52,
        },
      };
  }
}

const buttonHeight = { small: 36, medium: 44, large: 50 };
const buttonPadX = { small: 12, medium: 16, large: 20 };

/** Button with primary/secondary/ghost/danger variants, sizes and loading. */
export function Button(props: ButtonProps = {}): unknown {
  const app = activeAppearance;
  const variant: ButtonVariant = props.variant || "primary";
  const size = normalizeSize(props.size);
  const text = propText(props, "");
  const loading = (): boolean => {
    const v = props.loading;
    if (typeof v === "function") return Boolean(v());
    return Boolean(v);
  };
  const isDisabled = (): boolean => {
    if (loading()) return true;
    const d = props.disabled;
    if (typeof d === "function") return Boolean(d());
    return Boolean(d);
  };
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    const reduce = app.reduceMotion.get();
    const face = buttonFace(variant, t);
    const pressedScale = reduce ? 1 : 0.97;
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: "fit",
      shrink: 0,
      gap: 8,
      minH: buttonHeight[size],
      px: buttonPadX[size],
      py: 0,
      radius: Radii.control,
      borderWidth: 1,
      fontWeight: TypeScale.labelWeight,
      animate: {
        spring: "snappy",
        colors: true,
        pose: true,
        shadow: true,
        width: true,
      },
      ...face,
      pressed: {
        ...(face.pressed || {}),
        scale: pressedScale,
      },
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const spinnerStyle = tokenStyle((t) => ({
    fg: buttonFace(variant, t).fg as string,
    w: 14,
    h: 14,
  }));
  return (
    <ButtonBase
      style={style}
      label={labelProp(props, text)}
      disabled={() => isDisabled()}
      hidden={props.hidden}
      onClick={props.onClick}
      key={props.key}
    >
      <Show when={() => loading()}>
        <Spinner size="small" label={() => text() || "Loading"} style={spinnerStyle} />
      </Show>
      <Text style={{ shrink: 0, noWrap: true }}>{() => text()}</Text>
    </ButtonBase>
  );
}

// Explicit aliases mirroring uiarc's exported helper names.
export const KbdText = Kbd;
export const KbdSubtle = (props: Omit<KbdProps, "subtle">): unknown => Kbd({ ...props, subtle: true });
export const SeparatorHorizontal = (props: Omit<SeparatorProps, "orientation"> = {}): unknown =>
  Separator({ ...props, orientation: "horizontal" });
export const SeparatorVertical = (props: Omit<SeparatorProps, "orientation"> = {}): unknown =>
  Separator({ ...props, orientation: "vertical" });

// Marker export so unused imports in this file remain explicit for typecheck.
export type { ShadowSpec };

// Headless controls mirroring mygoui/headless (Controls group first).
export * from "./headless";
