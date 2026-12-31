// Local UIArc Choices helpers matching v0.6.0 checks.go/choices.go constants.
import type { StyleSpec } from "@mygo-tsx/core";
import { Radii, TypeScale, type Tokens } from "../theme";
import { uiarcControlMotion, uiarcReduce } from "./controls-helpers";

export function choiceRowStyle(): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    shrink: 0,
  };
}

/** Reference choiceButton base (buttonStyle + Small button geometry). */
export function choiceButtonStyle(overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    w: "fit",
    h: "fit",
    minH: 36,
    px: 12,
    py: 0,
    gap: 8,
    borderWidth: 1,
    borderColor: "#00000000",
    fontWeight: TypeScale.labelWeight,
    fontSize: TypeScale.sm,
    cursor: "pointer",
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference tray face: p4/p3 gap4/2 radius18 border1 SurfaceMuted. */
export function trayStyle(
  t: Tokens,
  reduce: boolean,
  padding: 4 | 3,
  gap: number,
  bg: string,
  overrides?: StyleSpec
): StyleSpec {
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    alignSelf: "start",
    p: padding,
    gap,
    radius: Radii.control,
    borderWidth: 1,
    borderColor: t.border,
    bg,
    w: "fit",
    animate: uiarcControlMotion(uiarcReduce(() => reduce)),
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference raisedTabStyle for Tabs (accent active) and Segmented (Foreground). */
export function raisedTabStyle(
  t: Tokens,
  reduce: boolean,
  activeColor: string,
  radius: number,
  _raised: true,
  overrides?: StyleSpec
): StyleSpec {
  const red = uiarcReduce(() => reduce);
  const base: StyleSpec = {
    ...choiceButtonStyle(),
    radius,
    bg: "#00000000",
    borderColor: "#00000000",
    fg: t.textMuted,
    hover: { fg: t.foreground },
    pressed: { fg: t.foreground },
    // Raised surface/border/resting shadow is painted by the shared sliding
    // indicator so it can slide between tabs/segments; the face only shifts ink.
    checked: { fg: activeColor },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcControlMotion(red),
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference underline tab face: 2px foreground bottom bar. */
export function underlineTabStyle(t: Tokens, reduce: boolean, overrides?: StyleSpec): StyleSpec {
  const red = uiarcReduce(() => reduce);
  const base: StyleSpec = {
    ...choiceButtonStyle(),
    radius: 0,
    borderWidth: 0,
    borderBottomWidth: 2,
    borderColor: "#00000000",
    bg: "#00000000",
    fg: t.textSecondary,
    hover: { fg: t.foreground },
    pressed: { fg: t.foreground },
    // The 2px Foreground bar is painted by the shared sliding indicator.
    checked: { fg: t.foreground },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcControlMotion(red),
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference toggleFace (borderless tray item). */
export function toggleFaceStyle(t: Tokens, reduce: boolean, overrides?: StyleSpec): StyleSpec {
  const red = uiarcReduce(() => reduce);
  const base: StyleSpec = {
    ...choiceButtonStyle(),
    px: 10,
    borderWidth: 0,
    borderColor: "#00000000",
    radius: 15,
    bg: "#00000000",
    fg: t.textSecondary,
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { fg: t.foreground },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: uiarcControlMotion(red),
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference radioIndicator style. */
export function radioIndicatorStyle(
  t: Tokens,
  reduce: boolean,
  active: () => boolean,
  ringSize: number,
  _dotSize: number,
  borderWidth: number
): StyleSpec {
  const red = uiarcReduce(() => reduce);
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: ringSize,
    h: ringSize,
    minW: ringSize,
    minH: ringSize,
    shrink: 0,
    radius: ringSize / 2,
    borderWidth,
    borderColor: active() ? t.control.on : t.borderStrong,
    bg: active() ? t.control.on : "#00000000",
    groupHover: { borderColor: active() ? t.control.on : t.textMuted },
    groupPressed: { scale: red ? 1 : 0.9 },
    disabled: { borderColor: t.border },
    animate: uiarcControlMotion(red),
  };
}

export function radioDotStyle(
  t: Tokens,
  reduce: boolean,
  active: boolean = true
): StyleSpec {
  const red = uiarcReduce(() => reduce);
  return {
    w: 7,
    h: 7,
    minW: 7,
    minH: 7,
    radius: 3.5,
    shrink: 0,
    bg: t.control.glyph,
    scale: active ? 1 : 0,
    animate: red
      ? { duration: -1, pose: true, colors: true }
      : { spring: { duration: 260, bounce: 0 }, pose: true, colors: true },
  };
}
