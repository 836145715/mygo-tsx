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

/** Tray face shared by segmented toggle groups and toolbars. */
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
