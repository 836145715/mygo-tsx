// UIArc DateRangePicker reference styles (mygoui v0.6.0 uiarc/calendar.go +
// pickers.go date trigger/preset/footer/day grid). Local to the date-range
// picker so the reference calendar popup can be matched 1:1.

import type { StyleSpec } from "@mygo-tsx/core";
import type { CalendarDayState } from "../headless/pickers/calendar-parts";
import { MotionTokens, TypeScale, mix, type Tokens } from "../theme";
import { uiarcSpring } from "./styles";

const PILL = 9999;
const DISC = 36;

function inputMotion(reduce: boolean): StyleSpec["animate"] {
  return reduce
    ? { duration: -1, colors: true }
    : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true };
}

function pickerTriggerMotion(reduce: boolean): StyleSpec["animate"] {
  return reduce
    ? { duration: -1, colors: true, shadow: true }
    : { spring: uiarcSpring("snappy"), colors: true, shadow: true };
}

function choiceMotion(reduce: boolean): StyleSpec["animate"] {
  return reduce
    ? { duration: -1, colors: true, pose: true, shadow: true }
    : { spring: uiarcSpring("snappy"), colors: true, pose: true, shadow: true };
}

export function dateRangeTriggerStyle(
  t: Tokens,
  open: boolean,
  invalid: boolean,
  reduce: boolean
): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    alignSelf: "start",
    shrink: 0,
    minH: 44,
    minW: 140,
    px: 12,
    py: 0,
    gap: 9,
    radius: 18,
    borderWidth: 1,
    borderColor: invalid ? t.danger : open ? t.borderStrong : t.border,
    bg: open ? t.surfaceMuted : t.surface,
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    pressed: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    focused: { borderColor: invalid ? t.danger : t.borderStrong },
    invalid: { borderColor: t.danger },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: pickerTriggerMotion(reduce),
  };
}

export function dateRangePanelStyle(t: Tokens): StyleSpec {
  return {
    p: 16,
    gap: 10,
    radius: 20,
    overflow: "scroll",
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surfaceRaised,
    fg: t.foreground,
    shadow: t.shadows.floating,
  };
}

export function dateRangePresetRailStyle(t: Tokens): StyleSpec {
  return {
    direction: "vertical",
    gap: 2,
    pr: 12,
    borderRightWidth: 1,
    borderColor: t.borderSubtle,
    shrink: 0,
  };
}

export function dateRangePresetButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    shrink: 0,
    h: 32,
    px: 10,
    py: 0,
    radius: 10,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.bodyWeight,
    cursor: "pointer",
    bg: "#00000000",
    fg: t.textSecondary,
    borderColor: "#00000000",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground },
    disabled: { opacity: 1, fg: t.textMuted },
    animate: inputMotion(reduce),
  };
}

export function dateRangeFooterStyle(t: Tokens): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    gap: 8,
    shrink: 0,
    pt: 10,
    pr: 2,
    pb: 0,
    pl: 2,
    mt: 4,
    borderTopWidth: 1,
    borderColor: t.borderSubtle,
  };
}

export function dateRangeFooterButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    gap: 8,
    w: "fit",
    h: "fit",
    minH: 28,
    px: 10,
    py: 0,
    radius: 18,
    borderWidth: 1,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    bg: "#00000000",
    fg: t.textSecondary,
    borderColor: "#00000000",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
    disabled: { opacity: 1, fg: t.textMuted },
    animate: choiceMotion(reduce),
  };
}

export function dateRangeFooterDaysStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    fontFeatures: "tnum",
  };
}

export function dateRangeCalendarBareStyle(): StyleSpec {
  return {
    shrink: 0,
    alignSelf: "start",
    maxW: "fill",
    gap: 10,
  };
}

export function dateRangeTitleStyle(t: Tokens): StyleSpec {
  return {
    fg: t.foreground,
    fontSize: TypeScale.base,
    fontWeight: TypeScale.headingWeight,
    fontFeatures: "tnum",
    minW: 0,
    noWrap: true,
  };
}

export function dateRangeNavButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    gap: 8,
    fontWeight: TypeScale.labelWeight,
    w: 30,
    h: 30,
    minW: 30,
    minH: 30,
    p: 0,
    px: 0,
    py: 0,
    radius: PILL,
    borderWidth: 1,
    bg: "#00000000",
    fg: t.textSecondary,
    borderColor: "#00000000",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
    disabled: { opacity: 1, fg: t.textMuted },
    animate: choiceMotion(reduce),
  };
}

export function dateRangeTodayButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    shrink: 0,
    gap: 8,
    fontWeight: TypeScale.labelWeight,
    h: 30,
    minH: 30,
    px: 10,
    py: 0,
    radius: PILL,
    borderWidth: 1,
    fontSize: TypeScale.xs,
    bg: "#00000000",
    fg: t.textSecondary,
    borderColor: "#00000000",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
    disabled: { opacity: 1, fg: t.textMuted },
    animate: choiceMotion(reduce),
  };
}

export function dateRangeWeekdayStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
  };
}

export function dateRangeSubheadingStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textSecondary,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    pb: 2,
    alignSelf: "center",
  };
}

export function dateRangeDayStyle(t: Tokens, reduce: boolean) {
  return (_day: unknown, state: CalendarDayState): StyleSpec => {
    const endpoint = state.selected();
    if (endpoint) {
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: "fill",
        maxW: DISC,
        h: "auto",
        aspectRatio: 1,
        radius: PILL,
        borderWidth: 1,
        fontSize: TypeScale.sm,
        fontFeatures: "tnum",
        cursor: "pointer",
        bg: t.control.on,
        borderColor: t.control.on,
        fg: t.control.glyph,
        fontWeight: TypeScale.labelWeight,
        hover: { bg: mix(t.control.on, t.control.glyph, 0.1) },
        pressed: { scale: reduce ? 1 : 0.93 },
        animate: choiceMotion(reduce),
      };
    }
    const inMonth = state.inMonth ? state.inMonth() : true;
    const atCursor = state.atCursor ? state.atCursor() : false;
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fill",
      maxW: DISC,
      h: "auto",
      aspectRatio: 1,
      radius: PILL,
      borderWidth: 1,
      fontSize: TypeScale.sm,
      fontFeatures: "tnum",
      cursor: "pointer",
      bg: atCursor ? t.surfaceMuted : "#00000000",
      borderColor: atCursor ? t.borderStrong : "#00000000",
      fg: inMonth ? t.foreground : t.textMuted,
      fontWeight: state.today() ? TypeScale.labelWeight : TypeScale.bodyWeight,
      hover: { bg: t.surfaceMuted, fg: t.foreground },
      pressed: { scale: reduce ? 1 : 0.93 },
      animate: choiceMotion(reduce),
    };
  };
}

export function dateRangeBandStyle(t: Tokens) {
  return (_day: unknown, _state: CalendarDayState): StyleSpec => ({ bg: t.accentSubtle });
}
