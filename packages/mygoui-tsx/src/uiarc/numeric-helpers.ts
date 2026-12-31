// Local UIArc Numeric helpers matching v0.6.0 numeric.go constants.
import type { StyleSpec } from "@mygo-tsx/core";
import { Radii, TypeScale, mix, type Tokens } from "../theme";
import { uiarcInputMotion, uiarcPoseMotion, uiarcReduce } from "./controls-helpers";
import { inputBorderedStyle } from "./inputs-helpers";

export function numberShellStyle(
  t: Tokens,
  reduce: boolean,
  invalid: boolean,
  overrides?: StyleSpec
): StyleSpec {
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    shrink: 0,
    w: 180,
    minW: 112,
    minH: 44,
    p: 4,
    gap: 2,
    radius: Radii.control,
    borderWidth: 1,
    overflow: "clip",
    ...inputBorderedStyle(t, t.borderStrong, uiarcReduce(() => reduce), true, invalid),
  };
  return overrides ? { ...base, ...overrides } : base;
}

export function numberStepButtonStyle(
  t: Tokens,
  reduce: boolean,
  overrides?: StyleSpec
): StyleSpec {
  const red = uiarcReduce(() => reduce);
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    w: 34,
    h: 34,
    minW: 34,
    minH: 34,
    px: 0,
    py: 0,
    radius: 13,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.textSecondary,
    cursor: "pointer",
    pressed: { bg: t.foreground ? t.surfacePressed : t.surfacePressed, scale: red ? 1 : 0.92 },
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    disabled: { opacity: 0.32, cursor: "default" },
    animate: uiarcPoseMotion(red, true),
  };
  return overrides ? { ...base, ...overrides } : base;
}

export function numberEditorStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  // Reference buildNumberShell's second BaseStyle drops numberEditorFace, so
  // the editor only gets the dynamic foreground color over its mount attrs.
  const base: StyleSpec = {
    fg: t.foreground,
  };
  return overrides ? { ...base, ...overrides } : base;
}

export function numberAffixStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    fg: t.textSecondary,
    fontSize: TypeScale.sm,
    shrink: 0,
    noWrap: true,
  };
  return overrides ? { ...base, ...overrides } : base;
}

export function scrubShellStyle(
  t: Tokens,
  reduce: boolean,
  invalid: boolean,
  scrubbing: boolean,
  overrides?: StyleSpec
): StyleSpec {
  const red = uiarcReduce(() => reduce);
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    shrink: 0,
    w: 200,
    minW: 120,
    h: 36,
    minH: 36,
    pt: 0,
    pr: 10,
    pb: 0,
    pl: 0,
    gap: 4,
    radius: 12,
    borderWidth: 1,
    overflow: "clip",
    bg: t.surfaceMuted,
    borderColor: "#00000000",
    fg: t.foreground,
    hover: { borderColor: t.border },
    focusWithin: { bg: t.surface, borderColor: t.borderStrong },
    ...(scrubbing ? { borderColor: t.borderStrong } : {}),
    ...(invalid
      ? {
          borderColor: t.danger,
          hover: { borderColor: t.danger },
          focusWithin: { borderColor: t.danger },
        }
      : {}),
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcInputMotion(red),
  };
  return overrides ? { ...base, ...overrides } : base;
}

export function scrubHandleStyle(
  t: Tokens,
  reduce: boolean,
  scrubbing: boolean,
  overrides?: StyleSpec
): StyleSpec {
  const red = uiarcReduce(() => reduce);
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    minW: 30,
    h: "fill",
    pt: 0,
    pr: 6,
    pb: 0,
    pl: 10,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    noWrap: true,
    fg: scrubbing ? t.foreground : t.textMuted,
    cursor: "ew-resize",
    ...(scrubbing ? {} : { hover: { fg: t.foreground } }),
    animate: uiarcInputMotion(red),
  };
  return overrides ? { ...base, ...overrides } : base;
}

export function scrubEditorStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    grow: 1,
    minW: 36,
    w: "fill",
    px: 2,
    py: 0,
    h: "fill",
    minH: 28,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontFeatures: "tnum",
    overflow: "clip",
    cursor: "text",
  };
  return overrides ? { ...base, ...overrides } : base;
}

/**
 * Subtle invalid affordance for composite number shells when an explicit
 * `invalid` prop is set: MyGo redirects Element.Invalid on a group to its
 * first control, so the shell's own dynamic danger border is not applied.
 */
export function numberExplicitInvalidHint(t: Tokens): StyleSpec {
  return { borderColor: mix(t.borderStrong, t.danger, 0.09) };
}

