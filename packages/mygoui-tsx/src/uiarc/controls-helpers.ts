// Local UIArc Controls helper constants (Button faces, motion reduction, row
// geometry). Kept out of styles.ts so the shared foundation helpers stay
// untouched while Controls match the v0.6.0 reference constants.
import { host } from "@mygo-tsx/core";
import type { AnimationSpec, StyleSpec } from "@mygo-tsx/core";
import { mix, mixOklab, NeutralScale, type Tokens } from "../theme";
import { uiarcSpring, uiarcSpringMs } from "./styles";

/**
 * Reduce motion when either the appearance flag or the host desktop
 * preference requests it. Host preference is reactive (host.window.preferences
 * is a Signal), so style getters re-evaluate when the OS setting changes.
 */
export function uiarcReduce(reduce: () => boolean): boolean {
  if (reduce()) return true;
  try {
    return Boolean(host.window.preferences().get().reduceMotion);
  } catch (_) {
    return false;
  }
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export const BUTTON_HEIGHTS = { small: 36, medium: 44, large: 50 } as const;
export const BUTTON_PAD_X = { small: 12, medium: 16, large: 20 } as const;

/** Snappy colors/pose/shadow transition shared by UIArc buttons/chips. */
export function uiarcControlMotion(reduce: boolean, width = false): AnimationSpec {
  const base = width
    ? { colors: true, pose: true, shadow: true, width: true }
    : { colors: true, pose: true, shadow: true };
  if (reduce) return { duration: -1, ...base };
  return { spring: uiarcSpring("snappy"), ...base };
}

/** Checkbox/radio/chip glyph pose + colors (reference defaults.Spring.Snappy). */
export function uiarcPoseMotion(reduce: boolean, colors = true): AnimationSpec {
  if (reduce) {
    return colors
      ? { duration: -1, pose: true, colors: true }
      : { duration: -1, pose: true };
  }
  return colors
    ? { spring: uiarcSpring("snappy"), pose: true, colors: true }
    : { spring: uiarcSpring("snappy"), pose: true };
}

/** Input color transition: 160ms Standard ease (reference inputMotion). */
export function uiarcInputMotion(reduce: boolean): AnimationSpec {
  if (reduce) return { duration: -1, colors: true };
  return { duration: 160, easing: [0.22, 1, 0.36, 1], colors: true };
}

/** 300ms position/width/colors spring for switch thumbs and numeric sliders. */
export function uiarcPositionMotion(reduce: boolean, width = false): AnimationSpec {
  if (reduce) {
    return width
      ? { duration: -1, position: true, width: true, colors: true }
      : { duration: -1, position: true, colors: true };
  }
  return width
    ? { spring: uiarcSpringMs(300), position: true, width: true, colors: true }
    : { spring: uiarcSpringMs(300), position: true, colors: true };
}

/** Reference button faces (controls.go buttonFaceFor). */
export function buttonFace(variant: ButtonVariant, t: Tokens): StyleSpec {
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
          shadow: [],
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

/** Destructive solid button face (reference overlay.go destructiveButtonFace). */
export function destructiveButtonFace(t: Tokens): StyleSpec {
  const fill = t.danger;
  const ink = t.dark ? t.background : NeutralScale[0];
  const edge = t.dark ? NeutralScale[0] : NeutralScale[11];
  const hover = mixOklab(fill, edge, 0.08);
  const press = mixOklab(fill, edge, 0.16);
  return {
    bg: fill,
    fg: ink,
    borderColor: fill,
    hover: { bg: hover, borderColor: hover, shadow: t.shadows.resting },
    pressed: { bg: press, borderColor: press },
    disabled: { opacity: 0.52 },
  };
}

/** Reference checkRow (checks.go): horizontal center gap9 minH28 r6 shrink0. */
export function checkRowStyle(): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    shrink: 0,
    gap: 9,
    minH: 28,
    radius: 6,
    w: "fit",
    alignSelf: "start",
  };
}

/** Reference choice chip face (choices.go chipFace + chipColors). */
export function chipFaceStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    alignSelf: "start",
    w: "fit",
    h: "fit",
    minH: 36,
    px: 14,
    py: 0,
    gap: 6,
    radius: 9999,
    borderWidth: 1,
    borderColor: t.border,
    shrink: 0,
    cursor: "pointer",
    bg: t.surface,
    fg: t.textSecondary,
    fontSize: 14,
    fontWeight: 500,
    shadow: [],
    hover: { borderColor: t.borderStrong, fg: t.foreground },
    pressed: { scale: uiarcReduce(() => reduce) ? 1 : 0.97 },
    checked: {
      bg: t.accentSubtle,
      borderColor: t.accentBorder,
      fg: t.accentStrong,
      shadow: { inset: true, spread: 0.5, color: t.accentBorder },
    },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcControlMotion(uiarcReduce(() => reduce)),
  };
}
