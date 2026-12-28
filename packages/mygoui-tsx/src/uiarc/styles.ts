// Shared UIArc style helpers consumed by the styled controls layer.

import type { AnimationSpec, StyleSpec } from "@mygo-tsx/core";
import { MotionTokens, Spacing, TypeScale, alpha, type Tokens } from "../theme";

/** Spring-based color/pose/shadow transition used by UIArc controls. */
export function uiarcMotion(reduceMotion = false): AnimationSpec {
  if (reduceMotion) {
    return { duration: 0, colors: true, opacity: true, pose: true, shadow: true };
  }
  return {
    spring: "snappy",
    colors: true,
    pose: true,
    opacity: true,
    shadow: true,
  };
}

/** Short eased transition for positional indicators (switch thumbs, radio dots). */
export function uiarcIndicatorMotion(reduceMotion = false): AnimationSpec {
  return {
    duration: reduceMotion ? 0 : MotionTokens.duration.fast,
    easing: "easeOut",
    oklab: true,
    colors: true,
    pose: true,
  };
}

/** Shared UIArc row affordance for checkbox/switch/radio option rows. */
export function uiarcOptionRow(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    gap: 9,
    p: 7,
    px: 9,
    radius: 8,
    w: "fit",
    alignSelf: "start",
    shrink: 0,
    cursor: "pointer",
    hover: { bg: t.surfaceHover },
    animate: uiarcMotion(reduceMotion),
  };
}

/** Shared 18px checkbox / radio outline mark. */
export function uiarcMarkStyle(
  t: Tokens,
  active: boolean,
  radius: number
): StyleSpec {
  return {
    w: 18,
    h: 18,
    radius,
    align: "center",
    justify: "center",
    shrink: 0,
    borderWidth: 1,
    borderColor: active ? t.accent : t.textMuted,
    bg: active ? t.accent : "#00000000",
    animate: uiarcMotion(false),
  };
}

/** Focus-ring compatible focus-visible outline style (native ring uses palette). */
export function uiarcFocusVisible(t: Tokens): StyleSpec {
  return {
    focusVisible: {
      borderColor: t.focus,
    },
  };
}

/** Shared UIArc input shell face (38px text field). */
export function uiarcInputFace(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    w: "fill",
    minW: 0,
    h: 38,
    minH: 38,
    px: 11,
    py: 0,
    radius: 10,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    placeholderColor: t.textMuted,
    fontSize: TypeScale.sm,
    cursor: "text",
    hover: { borderColor: t.borderStrong },
    focused: { borderColor: t.foreground },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcMotion(reduceMotion),
  };
}

/** Shared UIArc popover/drawer panel face. */
export function uiarcPanelFace(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    p: 16,
    gap: 10,
    radius: 16,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    shadow: t.shadows.floating,
    animate: uiarcMotion(reduceMotion),
  };
}

/** Shared UIArc option / menu row face. */
export function uiarcRowFace(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    w: "fill",
    minW: 0,
    h: 32,
    minH: 32,
    px: 9,
    py: 0,
    radius: 8,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.foreground,
    fontSize: TypeScale.sm,
    cursor: "pointer",
    hover: { bg: t.surfaceHover },
    pressed: { bg: t.surfacePressed },
    checked: { bg: t.accentSubtle },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: uiarcMotion(reduceMotion),
  };
}

/** Shared UIArc small ghost icon button face. */
export function uiarcIconButton(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    w: 28,
    h: 28,
    minW: 28,
    minH: 28,
    px: 0,
    py: 0,
    radius: 8,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.textSecondary,
    cursor: "pointer",
    hover: { bg: t.surfaceHover, fg: t.foreground },
    pressed: { bg: t.surfacePressed },
    animate: uiarcMotion(reduceMotion),
  };
}

/** Shared UIArc tray face shared by segmented toggle groups and toolbars. */
export function uiarcTrayStyle(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    alignSelf: "start",
    gap: Spacing.xs,
    p: Spacing.xs,
    radius: 12,
    w: "fit",
    bg: t.surfaceHover,
    animate: uiarcMotion(reduceMotion),
  };
}

/** Item face inside a segmented toggle group or toolbar. */
export function uiarcTrayItemStyle(t: Tokens, reduceMotion = false): StyleSpec {
  return {
    px: 12,
    py: 7,
    radius: 8,
    w: "fit",
    shrink: 0,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.foreground,
    fontWeight: TypeScale.labelWeight,
    fontSize: TypeScale.sm,
    cursor: "pointer",
    hover: { bg: t.surfacePressed },
    checked: { bg: alpha(t.accent, 0.22) },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: uiarcMotion(reduceMotion),
  };
}
