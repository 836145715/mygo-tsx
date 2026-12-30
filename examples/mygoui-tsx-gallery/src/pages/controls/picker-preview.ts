// Token-styled preview props for the Headless picker pages. UIArc picker
// pages use the UIArc components directly and do not need these helpers.

import type { StyleSpec } from "@mygo-tsx/core";
import type { CalendarDate, CalendarDayState, Tokens } from "mygoui-tsx";

export function calendarPreviewStyles(t: () => Tokens) {
  const dayStyle = (_day: CalendarDate, state: CalendarDayState): StyleSpec => {
    const selected = state.selected();
    return {
      radius: 9,
      bg: selected ? t().accent : state.inRange() ? t().accentSubtle : "#00000000",
      fg: selected ? t().accentForeground : t().foreground,
      hover: { bg: selected ? t().accentStrong : t().surfaceHover },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: { colors: true },
    };
  };
  return {
    style: (): StyleSpec => ({
      w: "fit",
      p: 12,
      gap: 8,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
    }),
    titleStyle: (): StyleSpec => ({
      fg: t().foreground,
      fontSize: 14,
      fontWeight: 600,
      noWrap: true,
    }),
    navButtonStyle: (): StyleSpec => ({
      fg: t().textSecondary,
      bg: "#00000000",
      radius: 7,
      borderWidth: 0,
      hover: { bg: t().surfaceHover, fg: t().foreground },
      animate: { colors: true },
    }),
    weekdayStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: 12,
      fontWeight: 500,
    }),
    dayStyle,
  };
}

export function triggerPreviewStyle(t: () => Tokens): () => StyleSpec {
  return () => ({
    h: 38,
    minH: 38,
    minW: 210,
    px: 11,
    radius: 10,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
    fg: t().foreground,
    fontSize: 14,
    cursor: "pointer",
    hover: { borderColor: t().borderStrong },
    animate: { colors: true },
  });
}

export function popupPreviewStyle(t: () => Tokens): () => StyleSpec {
  return () => ({
    p: 10,
    gap: 8,
    minW: 280,
    radius: 14,
    borderWidth: 1,
    borderColor: t().border,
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
      w: 264,
      p: 12,
      gap: 10,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
    }),
    previewStyle: (): StyleSpec => ({
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
    }),
    sliderStyle: (): StyleSpec => ({
      grow: 1,
      minW: 0,
      h: 30,
      minH: 30,
    }),
    channelStyle: (): StyleSpec => ({ gap: 8 }),
    labelStyle: (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: 12,
      fontWeight: 500,
      noWrap: true,
    }),
    valueStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: 12,
      noWrap: true,
    }),
    inputStyle: (): StyleSpec => ({
      h: 30,
      minH: 30,
      px: 8,
      radius: 8,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: 12,
    }),
    swatchGridStyle: (): StyleSpec => ({ gap: 5, wrap: true }),
    swatchStyle: (_swatch: string, selected: boolean): StyleSpec => ({
      radius: 6,
      borderWidth: selected ? 2 : 1,
      borderColor: selected ? t().accent : t().border,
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
