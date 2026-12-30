// Shared UIArc token skins for the picker family (calendar, date/range
// pickers, time picker, color picker/well). Kept out of the public barrel.

import type { StyleSpec } from "@mygo-tsx/core";
import type { CalendarDayState, CalendarDayStyle } from "../headless/pickers/calendar-parts";
import type { CalendarDate } from "../shared/date";
import { MotionTokens, TypeScale, alpha, type Tokens } from "../theme";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export type ThemeGetter = () => Tokens;
export type ReduceGetter = () => boolean;

export function uiarcCalendarPanelStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    w: "fit",
    p: 10,
    gap: 8,
    radius: 14,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    shadow: t.shadows.raised,
    animate: uiarcMotion(reduce),
  };
}

export function uiarcCalendarInPopupStyle(): StyleSpec {
  return {
    p: 0,
    borderWidth: 0,
    bg: "#00000000",
    shadow: [],
  };
}

export function uiarcCalendarTitleStyle(t: Tokens): StyleSpec {
  return {
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: 600,
    noWrap: true,
  };
}

export function uiarcCalendarNavButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    w: 26,
    h: 26,
    minW: 26,
    minH: 26,
    radius: 7,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.textSecondary,
    hover: { bg: t.surfaceHover, fg: t.foreground },
    pressed: { bg: t.surfacePressed },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: uiarcMotion(reduce),
  };
}

export function uiarcCalendarWeekdayStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    fontWeight: 500,
    noWrap: true,
  };
}

export function uiarcCalendarDayStyle(t: Tokens, reduce: boolean) {
  return (_day: CalendarDate, state: CalendarDayState): StyleSpec => {
    const selected = state.selected();
    const inRange = state.inRange();
    const disabled = state.disabled();
    const today = state.today();
    const background = selected
      ? t.accent
      : inRange
        ? t.accentSubtle
        : "#00000000";
    const foreground = disabled
      ? t.textMuted
      : selected
        ? t.accentForeground
        : today
          ? t.accent
          : t.foreground;
    return {
      w: 34,
      h: 34,
      minW: 34,
      minH: 34,
      radius: 9,
      borderWidth: 0,
      bg: background,
      fg: foreground,
      cursor: disabled ? "default" : "pointer",
      hover: { bg: selected ? t.accentStrong : t.surfaceHover },
      pressed: { bg: selected ? t.accentStrong : t.surfacePressed },
      focused: { borderWidth: 1, borderColor: t.accent },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce),
    };
  };
}

export function uiarcCalendarSkin(t: ThemeGetter, reduce: ReduceGetter) {
  const dayStyle = (day: CalendarDate, state: CalendarDayState): StyleSpec =>
    uiarcCalendarDayStyle(t(), reduce())(day, state);
  return {
    style: (): StyleSpec => uiarcCalendarPanelStyle(t(), reduce()),
    titleStyle: (): StyleSpec => uiarcCalendarTitleStyle(t()),
    navButtonStyle: (): StyleSpec => uiarcCalendarNavButtonStyle(t(), reduce()),
    weekdayStyle: (): StyleSpec => uiarcCalendarWeekdayStyle(t()),
    dayStyle,
  };
}

export function uiarcMergeDayStyle(
  base: CalendarDayStyle,
  override?: CalendarDayStyle
): CalendarDayStyle {
  if (!override) return base;
  return (day: CalendarDate, state: CalendarDayState): StyleSpec => {
    const baseStyle = typeof base === "function" ? (base as any)(day, state) : base;
    let custom: any;
    if (typeof override === "function") {
      custom = (override as any).length >= 2 ? (override as any)(day, state) : (override as () => StyleSpec)();
    } else {
      custom = override;
    }
    if (typeof custom === "function") custom = (custom as () => StyleSpec)();
    const resolvedBase = typeof baseStyle === "function" ? (baseStyle as () => StyleSpec)() : baseStyle;
    return { ...(resolvedBase || {}), ...(custom || {}) };
  };
}

export function uiarcDateTriggerStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "start",
    h: 38,
    minH: 38,
    minW: 200,
    px: 11,
    gap: 8,
    radius: 10,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    fontSize: TypeScale.sm,
    cursor: "pointer",
    hover: { borderColor: t.borderStrong },
    pressed: { bg: t.surfaceMuted },
    focused: { borderColor: t.foreground },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcMotion(reduce),
  };
}

export function uiarcPickerPopupStyle(t: Tokens, reduce: boolean): StyleSpec {
  return uiarcPanelFace(t, reduce, {
    p: 10,
    gap: 8,
    minW: 280,
    radius: 14,
    shadow: t.shadows.floating,
  });
}

export function uiarcTimePickerSkin(t: ThemeGetter, reduce: ReduceGetter) {
  return {
    style: (): StyleSpec => ({
      w: "fit",
      p: 10,
      gap: 8,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      animate: uiarcMotion(reduce()),
    }),
    segmentStyle: (): StyleSpec => ({ gap: 2, w: 48, shrink: 0 }),
    valueStyle: (): StyleSpec => ({
      w: 40,
      h: 32,
      minW: 40,
      minH: 32,
      radius: 8,
      borderWidth: 1,
      borderColor: "#00000000",
      bg: t().surfaceMuted,
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontWeight: 600,
      focused: { borderColor: t().accent, bg: t().surfaceHover },
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    periodStyle: (): StyleSpec => ({
      w: 44,
      minW: 44,
      radius: 8,
      borderWidth: 0,
      bg: t().accentSubtle,
      fg: t().accent,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    buttonStyle: (): StyleSpec => ({
      w: 26,
      h: 20,
      minW: 26,
      minH: 20,
      radius: 6,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textMuted,
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.4, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    separatorStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.base,
      noWrap: true,
    }),
  };
}

export function uiarcColorInputStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    h: 30,
    minH: 30,
    px: 8,
    py: 0,
    radius: 8,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    placeholderColor: t.textMuted,
    fontSize: TypeScale.xs,
    cursor: "text",
    hover: { borderColor: t.borderStrong },
    focused: { borderColor: t.foreground },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcMotion(reduce),
  };
}

export interface UIArcColorPickerSkin {
  style: () => StyleSpec;
  previewStyle: () => StyleSpec;
  sliderStyle: () => StyleSpec;
  channelStyle: () => StyleSpec;
  labelStyle: () => StyleSpec;
  valueStyle: () => StyleSpec;
  inputStyle: () => StyleSpec;
  swatchGridStyle: () => StyleSpec;
  swatchStyle: (swatch: string, selected: boolean) => StyleSpec;
}

export function uiarcColorPickerSkin(
  t: ThemeGetter,
  reduce: ReduceGetter,
  inPopup = false
): UIArcColorPickerSkin {
  const panelStyle = (): StyleSpec =>
    inPopup
      ? {
          w: "fill",
          minW: 0,
          gap: 10,
          p: 0,
          borderWidth: 0,
          bg: "#00000000",
          shadow: [],
        }
      : uiarcPanelFace(t(), reduce(), {
          w: 268,
          p: 12,
          gap: 10,
          radius: 14,
          shadow: t().shadows.raised,
        });
  return {
    style: panelStyle,
    previewStyle: (): StyleSpec => ({
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      animate: uiarcMotion(reduce()),
    }),
    sliderStyle: (): StyleSpec => ({
      grow: 1,
      minW: 0,
      h: 30,
      minH: 30,
      radius: 8,
      focused: { bg: t().surfaceHover },
      animate: reduce()
        ? { duration: 0, colors: true }
        : {
            duration: MotionTokens.duration.fast,
            easing: MotionTokens.ease.standard,
            colors: true,
          },
    }),
    channelStyle: (): StyleSpec => ({
      gap: 8,
      w: "fill",
      minW: 0,
    }),
    labelStyle: (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: 500,
      noWrap: true,
    }),
    valueStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
      align: "end",
    }),
    inputStyle: (): StyleSpec => uiarcColorInputStyle(t(), reduce()),
    swatchGridStyle: (): StyleSpec => ({
      gap: 5,
      w: "fill",
      minW: 0,
      wrap: true,
    }),
    swatchStyle: (_swatch: string, selected: boolean): StyleSpec => {
      const tk = t();
      return {
        radius: 6,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? tk.accent : tk.border,
        hover: { borderColor: tk.borderStrong },
        animate: uiarcMotion(reduce()),
      };
    },
  };
}

export function uiarcColorWellAnchorStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    h: 36,
    minH: 36,
    minW: 96,
    px: 10,
    radius: 10,
    borderWidth: 1,
    borderColor: t.border,
    fontSize: TypeScale.xs,
    fontWeight: 600,
    cursor: "pointer",
    hover: { borderColor: t.borderStrong },
    pressed: { opacity: 0.85 },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: uiarcMotion(reduce),
  };
}

export function uiarcColorWellPanelStyle(t: Tokens, reduce: boolean): StyleSpec {
  return uiarcPanelFace(t, reduce, {
    p: 12,
    gap: 10,
    minW: 280,
    radius: 14,
    shadow: t.shadows.floating,
  });
}

// Keeps a subtle accent tint helper available for skins without importing
// alpha at every call site.
export function uiarcAccentTint(t: Tokens, amount = 0.18): string {
  return alpha(t.accent, amount);
}
