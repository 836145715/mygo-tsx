// Token-styled preview props for the Headless picker pages. UIArc picker
// pages use the UIArc components directly and do not need these helpers.

import type { StyleSpec } from "@mygo-tsx/core";
import type { CalendarDate, CalendarDayState, Tokens } from "mygoui-tsx";

export function calendarPreviewStyles(t: () => Tokens) {
  const dayStyle = (day: CalendarDate, state: CalendarDayState): StyleSpec => {
    const selected = state.selected();
    const atCursor = state.atCursor ? state.atCursor() : false;
    return {
      w: "fill",
      minW: 0,
      maxW: "fill",
      grow: 1,
      basis: 0,
      h: 30,
      minH: 30,
      radius: 9,
      borderWidth: 1,
      borderColor: selected ? "#00000000" : atCursor ? t().foreground : "#00000000",
      bg: selected ? t().accent : state.inRange() ? t().accentSubtle : "#00000000",
      fg: selected ? t().accentForeground : day.inMonth ? t().foreground : t().textMuted,
      fontWeight: selected ? 600 : 400,
      hover: { bg: selected ? t().accentStrong : t().surfaceHover, fg: t().foreground },
      focused: { borderColor: t().foreground },
      disabled: { opacity: 0.35, cursor: "default" },
      animate: { duration: 120, oklab: true, colors: true },
    };
  };
  return {
    style: (): StyleSpec => ({
      w: 238,
      minW: 0,
      p: 0,
      gap: 3,
      radius: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
    }),
    titleStyle: (): StyleSpec => ({
      fg: t().foreground,
      fontSize: 14,
      fontWeight: 600,
      noWrap: true,
    }),
    navButtonStyle: (): StyleSpec => ({
      w: 30,
      h: 30,
      minW: 30,
      minH: 30,
      fg: t().textSecondary,
      bg: "#00000000",
      radius: 9,
      borderWidth: 0,
      hover: { bg: t().surfaceHover, fg: t().foreground },
      focused: { bg: t().accentSubtle },
      animate: { colors: true },
    }),
    weekdayStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: 11,
      fontWeight: 500,
      grow: 1,
      basis: 0,
      minW: 0,
      maxW: "fill",
      h: "fit",
    }),
    dayStyle,
  };
}

export function triggerPreviewStyle(t: () => Tokens): () => StyleSpec {
  return () => ({
    h: "fit",
    minH: 36,
    w: "fit",
    minW: 0,
    px: 14,
    py: 9,
    radius: 9,
    borderWidth: 0,
    bg: t().surface,
    fg: t().foreground,
    fontSize: 14,
    cursor: "pointer",
    hover: { bg: t().surfaceHover },
    pressed: { bg: t().surfacePressed },
    focused: { bg: t().accentSubtle },
    animate: { colors: true },
  });
}

export function popupPreviewStyle(t: () => Tokens): () => StyleSpec {
  return () => ({
    p: 10,
    gap: 6,
    w: 258,
    radius: 12,
    borderWidth: 0,
    bg: t().surface,
    fg: t().foreground,
    shadow: t().shadows.floating,
    animate: { colors: true },
  });
}

export function timePreviewStyles(t: () => Tokens) {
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
    }),
    valueStyle: (): StyleSpec => ({
      w: 40,
      h: 32,
      minW: 40,
      minH: 32,
      radius: 8,
      bg: t().surfaceMuted,
      fg: t().foreground,
      fontSize: 16,
      fontWeight: 600,
      focused: { borderWidth: 1, borderColor: t().accent },
      animate: { colors: true },
    }),
    periodStyle: (): StyleSpec => ({
      w: 44,
      minW: 44,
      radius: 8,
      borderWidth: 0,
      bg: t().accentSubtle,
      fg: t().accent,
      fontSize: 14,
      fontWeight: 600,
      animate: { colors: true },
    }),
    buttonStyle: (): StyleSpec => ({
      radius: 6,
      fg: t().textMuted,
      bg: "#00000000",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      animate: { colors: true },
    }),
    separatorStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: 16,
      noWrap: true,
    }),
  };
}

export function colorPreviewStyles(t: () => Tokens) {
  return {
    style: (): StyleSpec => ({
      w: 224,
      p: 0,
      gap: 10,
      radius: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
    }),
    previewStyle: (): StyleSpec => ({
      w: 36,
      h: 36,
      minW: 36,
      minH: 36,
      radius: 10,
      borderWidth: 0,
    }),
    sliderStyle: (): StyleSpec => ({
      grow: 1,
      minW: 0,
      h: 20,
      minH: 20,
      radius: 10,
    }),
    channelStyle: (): StyleSpec => ({ gap: 8 }),
    labelStyle: (): StyleSpec => ({
      fg: t().foreground,
      fontSize: 13,
      fontWeight: 400,
      w: "fit",
      noWrap: true,
    }),
    valueStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: 11,
      noWrap: true,
    }),
    inputStyle: (): StyleSpec => ({
      w: "fill",
      h: 36,
      minH: 36,
      px: 10,
      radius: 9,
      borderWidth: 1,
      borderColor: t().border,
      focused: { borderColor: t().accent },
      bg: t().surface,
      fg: t().foreground,
      fontSize: 13,
    }),
    swatchGridStyle: (): StyleSpec => ({ gap: 8, wrap: false }),
    swatchStyle: (_swatch: string, selected: boolean): StyleSpec => ({
      w: 30,
      h: 30,
      minW: 30,
      minH: 30,
      radius: 15,
      borderWidth: 2,
      borderColor: selected ? t().foreground : "#00000000",
      hover: { borderColor: selected ? t().foreground : t().borderStrong },
    }),
  };
}

export function colorWellStyles(t: () => Tokens) {
  return {
    style: popupPreviewStyle(t),
    anchorStyle: (): StyleSpec => ({
      h: 36,
      minH: 36,
      minW: 96,
      px: 10,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      fontSize: 12,
      fontWeight: 600,
      cursor: "pointer",
    }),
    pickerStyle: (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 10,
      p: 0,
      borderWidth: 0,
      bg: "#00000000",
    }),
  };
}
