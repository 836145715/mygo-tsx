// Shared UIArc token skins for the picker family (calendar, date/range
// pickers, time picker, color picker/well). Kept out of the public barrel.

import type { AnimationSpec, DrawLayer, StyleSpec } from "@mygo-tsx/core";
import type {
  CalendarDayInteraction,
  CalendarDayState,
  CalendarDayStyle,
} from "../headless/pickers/calendar-parts";
import type { CalendarDate } from "../shared/date";
import { MotionTokens, TypeScale, alpha, mix, type Tokens } from "../theme";
import { uiarcMotion, uiarcSpring } from "./styles";

export type ThemeGetter = () => Tokens;
export type ReduceGetter = () => boolean;

// Reference calendar.go constants.
export const CALENDAR_CELL = 38;
export const CALENDAR_DISC = 36;
export const CALENDAR_TODAY_DOT = 3.5;
export const CALENDAR_GRID_W = 7 * CALENDAR_CELL;
export const CALENDAR_MONTH_GAP = 20;
export const CALENDAR_CARD_PAD = 16;
export const CALENDAR_CARD_CHROME = 2 * CALENDAR_CARD_PAD + 2;
export const CALENDAR_CARD_W = CALENDAR_GRID_W + CALENDAR_CARD_CHROME;

const PILL = 9999;

function pickerTriggerMotion(reduce: boolean): AnimationSpec {
  return reduce
    ? { duration: -1, colors: true, shadow: true }
    : { spring: uiarcSpring("snappy"), colors: true, shadow: true };
}

function inputMotion(reduce: boolean): AnimationSpec {
  return reduce
    ? { duration: -1, colors: true }
    : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true };
}

function choiceMotion(reduce: boolean): AnimationSpec {
  return reduce
    ? { duration: -1, colors: true, pose: true, shadow: true }
    : { spring: uiarcSpring("snappy"), colors: true, pose: true, shadow: true };
}

function ghostColors(t: Tokens): StyleSpec {
  return {
    bg: "#00000000",
    fg: t.textSecondary,
    borderColor: "#00000000",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground },
    disabled: { opacity: 1, fg: t.textMuted, cursor: "default" },
  };
}

// ---------------------------------------------------------------------------
// Calendar

export function uiarcCalendarPanelStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    p: CALENDAR_CARD_PAD,
    gap: 10,
    radius: 26,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    shadow: t.shadows.resting,
    shrink: 0,
    alignSelf: "start",
    animate: uiarcMotion(reduce),
  };
}

export function uiarcCalendarBareStyle(_t: Tokens, _reduce: boolean): StyleSpec {
  return {
    gap: 10,
    shrink: 0,
    alignSelf: "start",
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
    fontSize: TypeScale.base,
    fontWeight: TypeScale.headingWeight,
    fontFeatures: "tnum",
    noWrap: true,
    minW: 0,
  };
}

export function uiarcCalendarNavButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    w: 30,
    h: 30,
    minW: 30,
    minH: 30,
    p: 0,
    radius: PILL,
    borderWidth: 1,
    ...ghostColors(t),
    fg: t.textSecondary,
    animate: choiceMotion(reduce),
  };
}

export function uiarcCalendarTodayButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    h: 30,
    minH: 30,
    px: 10,
    radius: PILL,
    borderWidth: 1,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
    ...ghostColors(t),
    animate: choiceMotion(reduce),
  };
}

export function uiarcCalendarWeekdayStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
    noWrap: true,
  };
}

function isEndpoint(state: CalendarDayState): boolean {
  return state.selected() || state.rangeStart() || state.rangeEnd();
}

export function uiarcCalendarDayStyle(t: Tokens, reduce: boolean) {
  return (day: CalendarDate, state: CalendarDayState): StyleSpec => {
    const endpoint = isEndpoint(state);
    const disabled = state.disabled();
    const inMonth = state.inMonth ? state.inMonth() : day.inMonth;
    const atCursor = state.atCursor ? state.atCursor() : false;
    const ink = disabled
      ? t.textMuted
      : endpoint
        ? t.control.glyph
        : !inMonth
          ? t.textMuted
          : state.today() || atCursor
            ? t.foreground
            : t.foreground;
    return {
      radius: PILL,
      borderWidth: 0,
      fg: ink,
      fontSize: TypeScale.sm,
      fontWeight: endpoint || state.today() ? TypeScale.labelWeight : TypeScale.bodyWeight,
      fontFeatures: "tnum",
      noWrap: true,
      cursor: disabled ? "default" : "pointer",
      hover: { fg: disabled ? t.textMuted : endpoint ? t.control.glyph : t.foreground },
      pressed: { scale: reduce ? 1 : 0.93 },
      animate: reduce
        ? { duration: -1, colors: true, pose: true }
        : { spring: uiarcSpring("snappy"), colors: true, pose: true },
    };
  };
}

export function uiarcCalendarDayLayers(t: ThemeGetter) {
  return (
    _day: CalendarDate,
    state: CalendarDayState,
    interaction: CalendarDayInteraction
  ): DrawLayer[] => {
    const tk = t();
    const endpoint = isEndpoint(state);
    const inRange = state.inRange();
    const inMonth = state.inMonth ? state.inMonth() : true;
    const hideOutside = state.hideOutside ? state.hideOutside() : false;
    const disabled = state.disabled();
    const today = state.today();
    const hovered = interaction.hovered() && !disabled;
    const pressed = interaction.pressed() && !disabled;
    const atCursor = state.atCursor ? state.atCursor() : false;
    const rangeLeft = state.rangeLeft ? state.rangeLeft() : false;
    const rangeRight = state.rangeRight ? state.rangeRight() : false;
    const outsideHidden = hideOutside && !inMonth;
    const showBand = inRange && !outsideHidden;
    // The Draw node is the 36px disc; the 38px slot centers it with 1px padding.
    const endInset = (CALENDAR_CELL - CALENDAR_DISC) / 2 + 1;
    const insetL = rangeLeft && endpoint ? endInset : 0;
    const insetR = rangeRight && endpoint ? endInset : 0;
    const bandFill = showBand ? tk.accentSubtle : "#00000000";
    const radii: [number, number, number, number] = [
      rangeLeft ? PILL : 0,
      rangeRight ? PILL : 0,
      rangeRight ? PILL : 0,
      rangeLeft ? PILL : 0,
    ];
    let discFill = "#00000000";
    let discStroke = "#00000000";
    if (endpoint) {
      discFill = hovered ? mix(tk.control.on, tk.control.glyph, 0.1) : tk.control.on;
      discStroke = tk.control.on;
    } else if (atCursor) {
      discFill = hovered ? tk.surfaceMuted : tk.surfaceMuted;
      discStroke = tk.borderStrong;
    } else if (hovered) {
      discFill = tk.surfaceMuted;
      discStroke = "#00000000";
    }
    const dotVisible = today && !outsideHidden;
    const dotColor = endpoint ? tk.control.glyph : tk.control.on;
    const pad = (CALENDAR_CELL - CALENDAR_DISC) / 2;
    const dotCy = (CALENDAR_DISC - CALENDAR_TODAY_DOT - 2 + CALENDAR_TODAY_DOT / 2) / CALENDAR_DISC;
    return [
      {
        shape: "rect",
        x: (insetL - pad) / CALENDAR_DISC,
        y: 0,
        w: (CALENDAR_CELL - insetL - insetR) / CALENDAR_DISC,
        h: 1,
        radii,
        fill: bandFill,
      },
      {
        shape: "circle",
        cx: 0.5,
        cy: 0.5,
        r: 0.5,
        fill: discFill,
        stroke: discStroke,
        strokeWidth: 1,
        opacity: pressed ? 0.96 : 1,
      },
      {
        shape: "circle",
        cx: 0.5,
        cy: dotCy,
        r: CALENDAR_TODAY_DOT / CALENDAR_DISC / 2,
        fill: dotVisible ? dotColor : "#00000000",
      },
    ];
  };
}

export function uiarcCalendarSkin(t: ThemeGetter, reduce: ReduceGetter) {
  const dayStyle = (day: CalendarDate, state: CalendarDayState): StyleSpec =>
    uiarcCalendarDayStyle(t(), reduce())(day, state);
  return {
    style: (): StyleSpec => uiarcCalendarPanelStyle(t(), reduce()),
    bareStyle: (): StyleSpec => uiarcCalendarBareStyle(t(), reduce()),
    titleStyle: (): StyleSpec => uiarcCalendarTitleStyle(t()),
    navButtonStyle: (): StyleSpec => uiarcCalendarNavButtonStyle(t(), reduce()),
    todayButtonStyle: (): StyleSpec => uiarcCalendarTodayButtonStyle(t(), reduce()),
    weekdayStyle: (): StyleSpec => uiarcCalendarWeekdayStyle(t()),
    dayStyle,
    dayLayers: uiarcCalendarDayLayers(t),
    dayMotion: (): AnimationSpec =>
      reduce()
        ? { duration: -1, colors: true }
        : { spring: uiarcSpring("snappy"), colors: true },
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

// ---------------------------------------------------------------------------
// Date / range picker triggers and popovers

export function uiarcDateTriggerStyle(t: Tokens, reduce: boolean, open = false): StyleSpec {
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    alignSelf: "start",
    h: 44,
    minH: 44,
    minW: 140,
    px: 12,
    py: 0,
    gap: 9,
    radius: 18,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    pressed: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    focused: { borderColor: t.borderStrong },
    invalid: { borderColor: t.danger },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: pickerTriggerMotion(reduce),
  };
  if (!open) return base;
  return { ...base, bg: t.surfaceMuted, borderColor: t.borderStrong };
}

export function uiarcPickerPopupStyle(
  t: Tokens,
  reduce: boolean,
  padding = 16,
  gap = 8
): StyleSpec {
  return {
    p: padding,
    gap,
    radius: 20,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surfaceRaised,
    fg: t.foreground,
    shadow: t.shadows.floating,
    shrink: 0,
    animate: uiarcMotion(reduce),
  };
}

export function uiarcPickerFooterStyle(t: Tokens): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    gap: 8,
    w: "fill",
    pt: 10,
    pr: 2,
    pb: 0,
    pl: 2,
    mt: 4,
    borderTopWidth: 1,
    borderColor: t.borderSubtle,
  };
}

export function uiarcPickerFooterButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    minH: 28,
    h: 28,
    px: 10,
    py: 0,
    radius: PILL,
    borderWidth: 1,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    ...ghostColors(t),
    animate: choiceMotion(reduce),
  };
}

export function uiarcPresetRailStyle(t: Tokens): StyleSpec {
  return {
    direction: "vertical",
    gap: 2,
    pr: 12,
    borderRightWidth: 1,
    borderColor: t.borderSubtle,
    shrink: 0,
  };
}

export function uiarcPresetButtonStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    h: 32,
    minH: 32,
    px: 10,
    py: 0,
    radius: 10,
    borderWidth: 1,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.bodyWeight,
    cursor: "pointer",
    noWrap: true,
    ...ghostColors(t),
    animate: inputMotion(reduce),
  };
}

export function uiarcFooterDaysStyle(t: Tokens): StyleSpec {
  return {
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    fontFeatures: "tnum",
    noWrap: true,
  };
}

// ---------------------------------------------------------------------------
// Time picker (reference MyGo TimeInput shell)

export function uiarcTimePickerSkin(t: ThemeGetter, reduce: ReduceGetter) {
  const motion = () => inputMotion(reduce());
  return {
    style: (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      alignSelf: "start",
      h: 44,
      minH: 44,
      px: 12,
      py: 0,
      gap: 0,
      radius: 18,
      borderWidth: 1,
      borderColor: t().borderStrong,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontFeatures: "tnum",
      cursor: "text",
      hover: { borderColor: t().foreground },
      focused: { borderColor: t().foreground },
      invalid: { borderColor: t().danger },
      disabled: { opacity: 0.5, bg: t().surfaceMuted, cursor: "default" },
      animate: motion(),
    }),
    rowStyle: (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 0,
    }),
    segmentStyle: (): StyleSpec => ({
      direction: "vertical",
      align: "center",
      gap: 0,
      w: "fit",
      shrink: 0,
    }),
    valueStyle: (): StyleSpec => ({
      w: "fit",
      h: 28,
      minH: 28,
      px: 2,
      py: 0,
      radius: 4,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontFeatures: "tnum",
      cursor: "default",
      focused: { bg: t().foreground, fg: t().background },
      animate: motion(),
    }),
    periodStyle: (): StyleSpec => ({
      w: "fit",
      h: 28,
      minH: 28,
      px: 2,
      py: 0,
      radius: 4,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontFeatures: "tnum",
      cursor: "pointer",
      focused: { bg: t().foreground, fg: t().background },
      animate: motion(),
    }),
    buttonStyle: (): StyleSpec => ({
      w: 0,
      h: 0,
      minW: 0,
      minH: 0,
      px: 0,
      py: 0,
      opacity: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textMuted,
      shrink: 0,
      overflow: "clip",
      disabled: { opacity: 0, cursor: "default" },
    }),
    separatorStyle: (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      px: 1,
      noWrap: true,
    }),
    valueTextStyle: (): StyleSpec => ({
      noWrap: true,
      fontSize: TypeScale.sm,
    }),
  };
}

// ---------------------------------------------------------------------------
// Color picker legacy skin helpers (kept for API compatibility; UIArcColorPicker
// uses color-picker-panel.tsx directly).

export function uiarcColorInputStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    h: 38,
    minH: 38,
    px: 10,
    py: 0,
    radius: 14,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surfaceMuted,
    fg: t.foreground,
    placeholderColor: t.textMuted,
    fontSize: TypeScale.xs,
    cursor: "text",
    hover: { borderColor: t.borderStrong },
    focused: { borderColor: t.foreground },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: inputMotion(reduce),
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
      ? { w: "fill", minW: 0, gap: 12, p: 0, borderWidth: 0, bg: "#00000000", shadow: [] }
      : {
          w: 284,
          p: 14,
          gap: 12,
          radius: 26,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          shadow: t().shadows.resting,
          shrink: 0,
          alignSelf: "start",
        };
  return {
    style: panelStyle,
    previewStyle: (): StyleSpec => ({ radius: 10, borderWidth: 1, borderColor: t().border }),
    sliderStyle: (): StyleSpec => ({ h: 20, minH: 20 }),
    channelStyle: (): StyleSpec => ({ gap: 8, w: "fill", minW: 0 }),
    labelStyle: (): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.xs, fontWeight: 500, noWrap: true }),
    valueStyle: (): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: true, align: "end" }),
    inputStyle: (): StyleSpec => uiarcColorInputStyle(t(), reduce()),
    swatchGridStyle: (): StyleSpec => ({ gap: 6, w: "fill", minW: 0 }),
    swatchStyle: (_swatch: string, selected: boolean): StyleSpec => {
      const tk = t();
      return {
        radius: PILL,
        borderWidth: 2,
        borderColor: selected ? tk.foreground : "#00000000",
        bg: selected ? tk.surface : "#00000000",
        hover: { borderColor: selected ? tk.foreground : tk.borderStrong },
        animate: choiceMotion(reduce()),
      };
    },
  };
}

export function uiarcColorWellAnchorStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    alignSelf: "start",
    h: 44,
    minH: 44,
    py: 6,
    pl: 6,
    pr: 16,
    gap: 10,
    radius: PILL,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    shadow: t.shadows.resting,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    hover: { borderColor: t.borderStrong, bg: t.surfaceMuted },
    pressed: { borderColor: t.borderStrong, bg: t.surfaceMuted },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: pickerTriggerMotion(reduce),
  };
}

export function uiarcColorWellPanelStyle(t: Tokens, reduce: boolean): StyleSpec {
  return {
    p: 14,
    gap: 2,
    radius: 20,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surfaceRaised,
    fg: t.foreground,
    shadow: t.shadows.floating,
    shrink: 0,
    animate: uiarcMotion(reduce),
  };
}

// Keeps a subtle accent tint helper available for skins without importing
// alpha at every call site.
export function uiarcAccentTint(t: Tokens, amount = 0.18): string {
  return alpha(t.accent, amount);
}
