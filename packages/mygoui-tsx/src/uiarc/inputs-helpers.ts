// Local UIArc Inputs/Forms helper constants matching v0.6.0 inputs.go/form.go.
import type { StyleSpec } from "@mygo-tsx/core";
import { Radii, TypeScale, type Tokens } from "../theme";
import { uiarcInputMotion } from "./controls-helpers";

/** Reference inputBorderedStyle(t, restBorder, focusWithin, invalid). */
export function inputBorderedStyle(
  t: Tokens,
  restBorder: string,
  reduce: boolean,
  focusWithin = true,
  invalid = false
): StyleSpec {
  let base: StyleSpec = {
    bg: t.surface,
    fg: t.foreground,
    placeholderColor: t.textMuted,
    borderColor: restBorder,
    hover: { borderColor: t.foreground },
    focused: { borderColor: t.foreground },
    invalid: { borderColor: t.danger },
    disabled: { opacity: 0.5, bg: t.surfaceMuted, cursor: "default" },
  };
  if (focusWithin) {
    base = { ...base, focusWithin: { borderColor: t.foreground } };
  }
  if (invalid) {
    base = {
      ...base,
      borderColor: t.danger,
      hover: { borderColor: t.danger },
      focused: { borderColor: t.danger },
      ...(focusWithin ? { focusWithin: { borderColor: t.danger } } : {}),
    };
  }
  return { ...base, animate: uiarcInputMotion(reduce) };
}

/** Reference inputBaseFace: 44 minH, px12, r18, border1, body 14, motion 160. */
export function uiarcInputFaceLocal(
  t: Tokens,
  reduce = false,
  invalid = false,
  overrides?: StyleSpec
): StyleSpec {
  const base: StyleSpec = {
    ...inputBorderedStyle(t, t.borderStrong, reduce, false, invalid),
    minH: 44,
    minW: 80,
    px: 12,
    py: 0,
    radius: Radii.control,
    shrink: 0,
    overflow: "clip",
    cursor: "text",
    borderWidth: 1,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference textAreaFace: inputBaseFace + padding 12, minH110. */
export function uiarcTextAreaFace(
  t: Tokens,
  reduce = false,
  invalid = false,
  overrides?: StyleSpec
): StyleSpec {
  return uiarcInputFaceLocal(t, reduce, invalid, {
    px: 12,
    py: 12,
    h: "fit",
    minH: 110,
    lineHeight: TypeScale.leadingBody,
    noWrap: false,
    ...(overrides || {}),
  });
}

/** Reference shellBoxFace: row shell for Search/Password/InlineEdit. */
export function uiarcShellBoxFace(
  t: Tokens,
  reduce = false,
  invalid = false,
  overrides?: StyleSpec
): StyleSpec {
  const base: StyleSpec = {
    ...inputBorderedStyle(t, t.borderStrong, reduce, true, invalid),
    direction: "horizontal",
    align: "center",
    minH: 44,
    minW: 80,
    radius: Radii.control,
    shrink: 0,
    overflow: "clip",
    cursor: "text",
    borderWidth: 1,
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference shellEditorFace. */
export function uiarcShellEditorStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    grow: 1,
    minW: 0,
    px: 0,
    py: 0,
    h: "fill",
    minH: 28,
    overflow: "clip",
    cursor: "text",
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.foreground,
    placeholderColor: t.textMuted,
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference shellIconColors (transparent/TextMuted hover/pressed). */
export function shellIconColors(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    bg: "#00000000",
    fg: t.textMuted,
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground },
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference shellIconButtonFace base. */
export function shellIconButtonFace(
  t: Tokens,
  reduce = false,
  overrides?: StyleSpec
): StyleSpec {
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    h: "fit",
    shrink: 0,
    px: 0,
    py: 0,
    borderWidth: 0,
    cursor: "pointer",
    animate: { spring: { duration: 260, bounce: 0 }, colors: true, pose: true, shadow: true },
    ...shellIconColors(t),
  };
  if (reduce) {
    base.animate = { duration: -1, colors: true, pose: true, shadow: true };
  }
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference formFace / fieldsetFace / fieldFace. */
export function formFaceStyle(overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = { gap: 16, shrink: 0 };
  return overrides ? { ...base, ...overrides } : base;
}

export function fieldsetFaceStyle(overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = { gap: 12, shrink: 0 };
  return overrides ? { ...base, ...overrides } : base;
}

export function fieldFaceStyle(overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = { gap: 8, minW: 0 };
  return overrides ? { ...base, ...overrides } : base;
}

/** Reference field label: 14 / Medium / Foreground. */
export function fieldLabelStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    noWrap: true,
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Helper line / error text sizes used by UIArc Field/Fieldset/form shells. */
export function fieldHelperStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    lineHeight: TypeScale.leadingBody,
    noWrap: false,
  };
}

export function fieldErrorStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    fg: t.danger,
    fontSize: TypeScale.xs,
    lineHeight: 1.4,
    noWrap: false,
  };
  return overrides ? { ...base, ...overrides } : base;
}

/** Shared dropzone/empty icon box: 48x48 r16 border1. */
export function emptyIconBoxStyle(): StyleSpec {
  return {
    w: 48,
    h: 48,
    minW: 48,
    minH: 48,
    radius: 16,
    borderWidth: 1,
    align: "center",
    justify: "center",
    shrink: 0,
  };
}
