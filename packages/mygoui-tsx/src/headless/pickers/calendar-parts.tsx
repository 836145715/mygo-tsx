// Shared calendar model + grid view used by single and range calendars.
// Keeps month grid, min/max and disabled-date filtering, keyboard navigation
// (G25 consumable onKeyDown) and ref-based focus movement in one place.

import { Box, ButtonBase, Column, Draw, For, Icon, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type {
  AnimationSpec,
  DrawLayer,
  EventPayload,
  NodeHandle,
  Reactive,
  Ref,
  RefObject,
  StyleSpec,
} from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { boolOf, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  addDays,
  addMonthsToParts,
  currentMonthKey,
  dateParts,
  daysInMonth,
  formatDateLabel,
  isDateDisabled,
  isValidDateValue,
  makeDateValue,
  monthGrid,
  monthKey,
  monthTitle,
  normalizeMonthKey,
  parseMonthKey,
  todayDateValue,
  weekdayLabels,
  type CalendarDate,
  type DateParts,
} from "../../shared/date";

export type CalendarStyle = StyleSpec | (() => StyleSpec);

export interface CalendarDayState {
  selected: () => boolean;
  inRange: () => boolean;
  rangeStart: () => boolean;
  rangeEnd: () => boolean;
  today: () => boolean;
  disabled: () => boolean;
  focused: () => boolean;
  /** Range band rounding/edges (optional for custom consumers). */
  rangeLeft?: () => boolean;
  rangeRight?: () => boolean;
  inMonth?: () => boolean;
  hideOutside?: () => boolean;
  atCursor?: () => boolean;
}

export type CalendarDayStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((day: CalendarDate, state: CalendarDayState) => StyleSpec | (() => StyleSpec));

export interface CalendarDayInteraction {
  hovered: () => boolean;
  pressed: () => boolean;
}

export interface CalendarBaseProps {
  /** Controlled visible month as "YYYY-MM". */
  month?: Reactive<string>;
  defaultMonth?: string;
  onMonthChange?: (month: string) => void;
  /** Months displayed side by side (1..3). */
  months?: Reactive<number>;
  defaultMonths?: number;
  min?: Reactive<string>;
  max?: Reactive<string>;
  disabledDates?: Reactive<string[]>;
  disabledDate?: (value: string) => boolean;
  weekStartsOn?: 0 | 1;
  fixedWeeks?: boolean;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: CalendarStyle;
  headerStyle?: CalendarStyle;
  titleStyle?: CalendarStyle;
  navStyle?: CalendarStyle;
  navButtonStyle?: CalendarStyle;
  todayButtonStyle?: CalendarStyle;
  weekdayRowStyle?: CalendarStyle;
  weekdayStyle?: CalendarStyle;
  gridStyle?: CalendarStyle;
  weekRowStyle?: CalendarStyle;
  dayStyle?: CalendarDayStyle;
  dayTextStyle?: CalendarStyle;
  /** Defer selection until Enter/Space/click (date picker browse mode). */
  browse?: boolean;
  /** Show the header Today action (default true). */
  showToday?: boolean;
  /** Hide the header row entirely. */
  showHeader?: boolean;
  /** Root accessibility role (default "group"; UIArc calendar uses "table"). */
  role?: string;
  /** Header layout: "uiarc" title-left + [prev Today next] right; "centered" prev/title/next. */
  headerLayout?: "uiarc" | "centered";
  /** UIArc card framing hint: true adds card chrome, false renders bare width. */
  framed?: boolean;
  /** Native Draw layers for each day disc; when set day cells render as Draw. */
  dayLayers?: (day: CalendarDate, state: CalendarDayState, interaction: CalendarDayInteraction) => DrawLayer[];
  /** Native motion for Draw day layers. */
  dayMotion?: AnimationSpec;
  /** Footer slot rendered below the grid. */
  footer?: unknown;
  /** Today action override; defaults to selecting/moving to today. */
  onToday?: () => void;
  onEscape?: () => void;
  renderDay?: (day: CalendarDate, state: CalendarDayState) => unknown;
}

export interface CalendarSelection {
  selected: (value: string) => boolean;
  inRange: (value: string) => boolean;
  rangeStart: (value: string) => boolean;
  rangeEnd: (value: string) => boolean;
  rangeLeft?: (value: string, col: number) => boolean;
  rangeRight?: (value: string, col: number) => boolean;
  hideOutside?: () => boolean;
  atCursor?: (value: string) => boolean;
}

export interface CalendarModel {
  monthKey: () => string;
  monthParts: () => { year: number; month: number };
  monthPartsAt: (index: number) => { year: number; month: number };
  months: () => number;
  title: () => string;
  titleAt: (index: number) => string;
  weekdays: () => string[];
  weeks: () => CalendarDate[][];
  weeksAt: (index: number) => CalendarDate[][];
  focused: () => string;
  today: () => string;
  isDayDisabled: (value: string) => boolean;
  focusDate: (value: string) => void;
  setCursor: (value: string, adjustMonth?: boolean, moveFocus?: boolean) => void;
  goMonth: (delta: number) => void;
  refFor: (value: string) => (handle: NodeHandle | null) => void;
  handleDayKeyDown: (value: string, event: EventPayload) => boolean;
}

function resolveDayStyle(
  value: CalendarDayStyle | undefined,
  day: CalendarDate,
  state: CalendarDayState
): StyleSpec | undefined {
  if (!value) return undefined;
  let resolved: StyleSpec | (() => StyleSpec) | undefined;
  if (typeof value === "function") {
    if ((value as any).length >= 2) {
      resolved = (value as any)(day, state);
    } else {
      resolved = (value as () => StyleSpec)();
    }
  } else {
    resolved = value;
  }
  return typeof resolved === "function" ? resolved() : resolved;
}

function dateFromParts(parts: DateParts): string {
  return makeDateValue(parts.year, parts.month, parts.day);
}

function clampMonths(raw: unknown, fallback: number): number {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(3, n));
}

const CHEVRON_LEFT_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
const CHEVRON_RIGHT_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;

export function useCalendarModel(
  props: CalendarBaseProps,
  initialDate?: string
): CalendarModel {
  const today = todayDateValue();
  const initial = isValidDateValue(initialDate) ? String(initialDate) : today;
  const initialParts = dateParts(initial);
  const propMonth = props.month !== undefined ? readReactive<string>(props.month, "") : "";
  const initialVisible = normalizeMonthKey(
    propMonth,
    normalizeMonthKey(props.defaultMonth, monthKey(initialParts.year, initialParts.month))
  );
  const monthCtrl = useValueControl<string>({
    value: props.month,
    defaultValue: initialVisible,
    onChange: props.onMonthChange,
    normalize: (raw) => normalizeMonthKey(raw === undefined || raw === null ? "" : String(raw), initialVisible),
  });
  const fallbackMonths = clampMonths(props.defaultMonths, 1);
  const monthsCtrl = useValueControl<number>({
    value: props.months,
    defaultValue: fallbackMonths,
    normalize: (raw) => clampMonths(raw, fallbackMonths),
  });
  const initialFocusedParts = parseMonthKey(initialVisible);
  const initialFocused =
    initialFocusedParts &&
    initialParts.year === initialFocusedParts.year &&
    initialParts.month === initialFocusedParts.month
      ? initial
      : makeDateValue(
          initialFocusedParts ? initialFocusedParts.year : initialParts.year,
          initialFocusedParts ? initialFocusedParts.month : initialParts.month,
          1
        );
  const focused = signal<string>(initialFocused);
  const pendingFocus = signal<string>("");

  const refs = new Map<string, RefObject<NodeHandle>>();
  const refCallbacks = new Map<string, (handle: NodeHandle | null) => void>();
  const refFor = (value: string): ((handle: NodeHandle | null) => void) => {
    let cb = refCallbacks.get(value);
    if (!cb) {
      const obj = createRef();
      refs.set(value, obj);
      cb = (handle: NodeHandle | null) => {
        obj.current = handle;
        if (handle && pendingFocus.peek() === value) {
          handle.focus({ preventScroll: true });
          pendingFocus.set("");
        }
      };
      refCallbacks.set(value, cb);
    }
    return cb;
  };

  const months = (): number => monthsCtrl.read();

  const monthParts = (): { year: number; month: number } => {
    const parsed = parseMonthKey(monthCtrl.read());
    if (parsed) return parsed;
    const fallback = parseMonthKey(initialVisible) || parseMonthKey(currentMonthKey());
    return fallback || { year: initialParts.year, month: initialParts.month };
  };

  const monthPartsAt = (index: number): { year: number; month: number } => {
    const p = monthParts();
    const next = addMonthsToParts({ year: p.year, month: p.month, day: 1 }, index);
    return { year: next.year, month: next.month };
  };

  const monthKeyText = (): string => {
    const p = monthParts();
    return monthKey(p.year, p.month);
  };

  const titleAt = (index: number): string => {
    const p = monthPartsAt(index);
    return monthTitle(p.year, p.month);
  };

  const title = (): string => {
    const n = months();
    if (n > 1) return titleAt(0) + " – " + titleAt(n - 1);
    return titleAt(0);
  };

  const weekStartsOn = (): 0 | 1 => (props.weekStartsOn === 1 ? 1 : 0);

  const weekdays = (): string[] => weekdayLabels(weekStartsOn());

  const weeksAt = (index: number): CalendarDate[][] => {
    const p = monthPartsAt(index);
    return monthGrid(p.year, p.month, weekStartsOn(), props.fixedWeeks !== false);
  };

  const weeks = (): CalendarDate[][] => weeksAt(0);

  const isDayDisabled = (value: string): boolean =>
    isDateDisabled(value, {
      min: strOf(props.min),
      max: strOf(props.max),
      disabledDates: readReactive<string[]>(props.disabledDates, []),
      disabledDate: props.disabledDate,
    });

  const firstEnabled = (year: number, month: number): string => {
    const count = daysInMonth(year, month);
    for (let day = 1; day <= count; day++) {
      const value = makeDateValue(year, month, day);
      if (!isDayDisabled(value)) return value;
    }
    return makeDateValue(year, month, 1);
  };

  const focusedValue = (): string => {
    const current = focused.get();
    const p = monthParts();
    const n = months();
    if (isValidDateValue(current)) {
      const cp = dateParts(current);
      const curIndex = cp.year * 12 + cp.month;
      const firstIndex = p.year * 12 + p.month;
      if (curIndex >= firstIndex && curIndex < firstIndex + n) return current;
    }
    return firstEnabled(p.year, p.month);
  };

  const queueFocus = (value: string): void => {
    pendingFocus.set(value);
    const existing = refs.get(value);
    if (existing && existing.current) {
      existing.current.focus({ preventScroll: true });
      pendingFocus.set("");
    }
  };

  const setCursor = (value: string, adjustMonth = true, moveFocus = false): void => {
    if (!isValidDateValue(value)) return;
    focused.set(value);
    if (adjustMonth) {
      const p = dateParts(value);
      const n = months();
      const first = monthParts();
      const valueIndex = p.year * 12 + p.month;
      const firstIndex = first.year * 12 + first.month;
      if (valueIndex < firstIndex) {
        monthCtrl.sync(monthKey(p.year, p.month));
      } else if (valueIndex >= firstIndex + n) {
        const next = addMonthsToParts({ year: p.year, month: p.month, day: 1 }, -(n - 1));
        monthCtrl.sync(monthKey(next.year, next.month));
      }
    }
    if (moveFocus) queueFocus(value);
  };

  const focusDate = (value: string): void => {
    if (!isValidDateValue(value)) return;
    setCursor(value, true, true);
  };

  const goMonth = (delta: number): void => {
    const n = months();
    const cur = dateParts(focusedValue());
    const next = addMonthsToParts(cur, delta * n);
    monthCtrl.sync(monthKey(next.year, next.month));
    const target = firstEnabled(next.year, next.month);
    // Keep the cursor day when possible; fall back to the first enabled day.
    const preferred = makeDateValue(next.year, next.month, Math.min(next.day, daysInMonth(next.year, next.month)));
    const chosen = isDayDisabled(preferred) ? target : preferred;
    focused.set(chosen);
  };

  const nearestEnabled = (value: string, stepDirection: number): string => {
    if (!isDayDisabled(value)) return value;
    let cursor = value;
    for (let i = 0; i < 366; i++) {
      cursor = addDays(cursor, stepDirection);
      if (!isDayDisabled(cursor)) return cursor;
    }
    return value;
  };

  const handleDayKeyDown = (_value: string, event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (!key) return false;
    const mods = Array.isArray((event as any).mods) ? ((event as any).mods as string[]) : [];
    const shift = mods.indexOf("shift") >= 0;
    if (key === "escape") {
      if (props.onEscape) props.onEscape();
      return true;
    }
    if (key === "enter" || key === "space") {
      return true;
    }
    // Navigation always steps from the calendar cursor, matching the reference
    // grid key handler.
    const current = focusedValue();
    let next = "";
    if (key === "left") {
      next = nearestEnabled(addDays(current, -1), -1);
    } else if (key === "right") {
      next = nearestEnabled(addDays(current, 1), 1);
    } else if (key === "up") {
      next = nearestEnabled(addDays(current, -7), -7);
    } else if (key === "down") {
      next = nearestEnabled(addDays(current, 7), 7);
    } else if (key === "home") {
      const p = dateParts(current);
      next = nearestEnabled(makeDateValue(p.year, p.month, 1), 1);
    } else if (key === "end") {
      const p = dateParts(current);
      next = nearestEnabled(makeDateValue(p.year, p.month, daysInMonth(p.year, p.month)), -1);
    } else if (key === "pageup") {
      next = nearestEnabled(dateFromParts(addMonthsToParts(dateParts(current), shift ? -12 : -1)), -1);
    } else if (key === "pagedown") {
      next = nearestEnabled(dateFromParts(addMonthsToParts(dateParts(current), shift ? 12 : 1)), 1);
    } else {
      return false;
    }
    setCursor(next, true, false);
    return true;
  };

  return {
    monthKey: monthKeyText,
    monthParts,
    monthPartsAt,
    months,
    title,
    titleAt,
    weekdays,
    weeks,
    weeksAt,
    focused: focusedValue,
    today: () => today,
    isDayDisabled,
    focusDate,
    setCursor,
    goMonth,
    refFor,
    handleDayKeyDown,
  };
}

export interface CalendarViewProps {
  model: CalendarModel;
  props: CalendarBaseProps;
  selection: CalendarSelection;
  onSelect: (value: string) => void;
  onHover?: (value: string) => void;
  /** Root focus handle (used by popups to focus the calendar while open). */
  rootRef?: Ref<NodeHandle>;
}

const CELL = 38;
const DISC = 36;
const DAY_DOT = 3.5;
const GRID_W = 7 * CELL;
const MONTH_GAP = 20;

/** Renders the shared calendar shell (header, weekdays, month grids). */
export function CalendarView(view: CalendarViewProps): unknown {
  const { model, props, selection, onSelect, onHover, rootRef } = view;
  const label = () => (props.label !== undefined ? strOf(props.label) : model.title());
  const months = () => model.months();
  const rootWidth = (): number | "fit" => {
    if (props.framed === undefined) return "fit";
    const n = months();
    const grid = n * GRID_W + (n - 1) * MONTH_GAP;
    return props.framed ? grid + 34 : grid;
  };
  const rootStyle = mergeStyle(
    () => ({
      w: rootWidth(),
      maxW: "fill",
      gap: 10,
      align: "start",
      shrink: 0,
      alignSelf: "start",
    }),
    props.style
  );
  const headerStyle = mergeStyle(
    () => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 8,
      w: "fill",
      minW: 0,
      minH: 34,
      wrap: true,
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: props.titleStyle ? undefined : undefined,
      fontSize: 16,
      fontWeight: 500,
      fontFeatures: "tnum",
      noWrap: true,
      minW: 0,
    }),
    props.titleStyle
  );
  const navStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 2, shrink: 0 }),
    props.navStyle
  );
  const navButtonStyle = mergeStyle(
    () => ({
      w: 30,
      h: 30,
      minW: 30,
      minH: 30,
      px: 0,
      py: 0,
      radius: 9999,
      borderWidth: 1,
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      cursor: "pointer",
      pressed: { scale: 0.97 },
      animate: { spring: "snappy", colors: true, pose: true, shadow: true },
    }),
    props.navButtonStyle
  );
  const todayButtonStyle = mergeStyle(
    () => ({
      h: 30,
      minH: 30,
      px: 10,
      py: 0,
      radius: 9999,
      borderWidth: 1,
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      fontSize: 12,
      fontWeight: 500,
      cursor: "pointer",
      pressed: { scale: 0.97 },
      animate: { spring: "snappy", colors: true, pose: true, shadow: true },
    }),
    props.todayButtonStyle
  );
  const weekdayRowStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 0, w: "fill", minW: 0 }),
    props.weekdayRowStyle
  );
  const weekdayStyle = mergeStyle(
    () => ({
      minW: 0,
      maxW: CELL,
      grow: 1,
      basis: CELL,
      shrink: 1,
      h: 24,
      fontSize: 12,
      fontWeight: 500,
      align: "center",
      justify: "center",
      noWrap: true,
    }),
    props.weekdayStyle
  );
  const gridStyle = mergeStyle(
    () => ({ w: "fill", gap: 4, direction: "vertical", align: "start", minW: 0 }),
    props.gridStyle
  );
  const weekRowStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 0, w: "fill", minW: 0 }),
    props.weekRowStyle
  );
  const dayTextStyle = mergeStyle(
    () => ({
      noWrap: true,
      fontSize: 14,
      fontFeatures: "tnum",
      align: "center",
      justify: "center",
    }),
    props.dayTextStyle
  );
  const padCellStyle: StyleSpec = {
    w: CELL,
    h: CELL,
    minW: CELL,
    minH: CELL,
    grow: 1,
    basis: CELL,
    shrink: 1,
    maxW: CELL,
  };
  const monthColStyle = (): StyleSpec => ({
    minW: 0,
    gap: 4,
    direction: "vertical",
    align: "start",
    ...(months() > 1
      ? { grow: 1, basis: GRID_W, shrink: 1, maxW: GRID_W }
      : { w: "fill", maxW: "fill" }),
  });
  const monthTitleStyle: StyleSpec = {
    fontSize: 14,
    fontWeight: 500,
    pb: 2,
    alignSelf: "center",
    noWrap: true,
  };

  const dayStateFor = (day: CalendarDate, col: number): CalendarDayState => ({
    selected: () => selection.selected(day.value),
    inRange: () => selection.inRange(day.value),
    rangeStart: () => selection.rangeStart(day.value),
    rangeEnd: () => selection.rangeEnd(day.value),
    today: () => day.value === model.today(),
    disabled: () => model.isDayDisabled(day.value),
    focused: () => model.focused() === day.value,
    rangeLeft: () => (selection.rangeLeft ? selection.rangeLeft(day.value, col) : false),
    rangeRight: () => (selection.rangeRight ? selection.rangeRight(day.value, col) : false),
    inMonth: () => day.inMonth,
    hideOutside: () => (selection.hideOutside ? selection.hideOutside() : false),
    atCursor: () =>
      selection.atCursor ? selection.atCursor(day.value) : model.focused() === day.value,
  });

  const baseDayStyle = (day: CalendarDate, state: CalendarDayState, disc = false): StyleSpec => {
    const size = disc ? DISC : CELL;
    const base: StyleSpec = {
      ...(disc
        ? { w: "fill", h: "fill", minW: 0, maxW: size, aspectRatio: 1, shrink: 1 }
        : { w: size, h: size, minW: size, minH: size, grow: 1, basis: CELL, shrink: 1, maxW: size }),
      px: 0,
      py: 0,
      borderWidth: 0,
      direction: "horizontal",
      align: "center",
      justify: "center",
      cursor: state.disabled() ? "default" : "pointer",
    };
    const custom = resolveDayStyle(props.dayStyle, day, state);
    return custom ? { ...base, ...custom } : base;
  };
  const slotStyle: StyleSpec = {
    grow: 1,
    basis: CELL,
    shrink: 1,
    minW: 0,
    maxW: CELL,
    aspectRatio: 1,
    p: 1,
    align: "center",
    justify: "center",
  };

  const activate = (value: string): void => {
    if (boolOf(props.disabled)) return;
    if (model.isDayDisabled(value)) return;
    model.focusDate(value);
    onSelect(value);
  };

  const handleCellKeyDown = (value: string, event: EventPayload): boolean => {
    const key = String(event.key || "").toLowerCase();
    if (key === "enter" || key === "space") {
      const current = model.focused();
      if (!model.isDayDisabled(current)) onSelect(current);
      return true;
    }
    const before = model.focused();
    const handled = model.handleDayKeyDown(value, event);
    if (handled && !props.browse && key !== "escape") {
      const after = model.focused();
      if (after !== before && !model.isDayDisabled(after)) {
        onSelect(after);
      }
    }
    return handled;
  };

  const dayCell = (day: CalendarDate, col: number, monthIndex: number) => {
    const state = dayStateFor(day, col);
    if ((state.hideOutside ? state.hideOutside() : false) && !day.inMonth) {
      return <Box key={day.value + "-hidden-" + monthIndex} accessHidden style={padCellStyle} />;
    }
    const styleFor = () => baseDayStyle(day, state);
    const key = monthIndex + ":" + day.value;
    if (props.dayLayers) {
      const hovered = signal(false);
      const pressed = signal(false);
      const layers = (): DrawLayer[] =>
        props.dayLayers
          ? props.dayLayers(day, state, {
              hovered: () => hovered.get(),
              pressed: () => pressed.get(),
            })
          : [];
      const discStyle = () => baseDayStyle(day, state, true);
      return (
        <Box key={key} style={slotStyle}>
          <Draw
            ref={model.refFor(day.value)}
            role="button"
            label={formatDateLabel(day.value)}
            focusable
            disabled={state.disabled}
            checked={state.selected}
            style={discStyle}
            layers={layers}
            motion={props.dayMotion}
            onPointerEnter={() => {
              hovered.set(true);
              if (onHover) onHover(day.value);
            }}
            onPointerLeave={() => {
              hovered.set(false);
              pressed.set(false);
            }}
            onPointer={(event: EventPayload) => {
              const kind = String((event as any).kind || "");
              if (kind === "press") pressed.set(true);
              else if (kind === "release" || kind === "cancel") pressed.set(false);
            }}
            onClick={() => activate(day.value)}
            onKeyDown={(event: EventPayload) => handleCellKeyDown(day.value, event)}
          >
            {props.renderDay ? (
              props.renderDay(day, state)
            ) : (
              <Text style={dayTextStyle}>{String(day.day)}</Text>
            )}
          </Draw>
        </Box>
      );
    }
    return (
      <Box
        key={key}
        ref={model.refFor(day.value)}
        role="button"
        label={formatDateLabel(day.value)}
        focusable
        disabled={state.disabled}
        checked={state.selected}
        style={styleFor}
        onPointerEnter={onHover ? () => onHover(day.value) : undefined}
        onClick={() => activate(day.value)}
        onKeyDown={(event: EventPayload) => handleCellKeyDown(day.value, event)}
      >
        {props.renderDay ? (
          props.renderDay(day, state)
        ) : (
          <Text style={dayTextStyle}>{String(day.day)}</Text>
        )}
      </Box>
    );
  };

  const monthBlock = (monthIndex: number) => (
    <Column key={"month-" + monthIndex} style={monthColStyle}>
      <Show when={() => months() > 1}>
        <Text style={monthTitleStyle}>{() => model.titleAt(monthIndex)}</Text>
      </Show>
      <Row style={weekdayRowStyle}>
        <For each={model.weekdays} key={(name: string) => name}>
          {(name: string) => (
            <Text role="columnheader" label={name} style={weekdayStyle}>
              {name}
            </Text>
          )}
        </For>
      </Row>
      <Column style={gridStyle}>
        <For
          each={() => model.weeksAt(monthIndex)}
          key={(week: CalendarDate[]) =>
            (week[0] ? week[0].value : "week") + ":" + (week[6] ? week[6].value : "")
          }
        >
          {(week: CalendarDate[]) => (
            <Row role="row" style={weekRowStyle}>
              {week.map((day: CalendarDate, col: number) => dayCell(day, col, monthIndex))}
            </Row>
          )}
        </For>
      </Column>
    </Column>
  );

  const todayAction = () => {
    if (props.onToday) {
      props.onToday();
      return;
    }
    const now = model.today();
    if (!model.isDayDisabled(now)) {
      model.setCursor(now, true, false);
      if (!props.browse) onSelect(now);
    }
  };

  const navMonth = (delta: number) => {
    if (boolOf(props.disabled)) return;
    const before = model.focused();
    model.goMonth(delta);
    const after = model.focused();
    if (!props.browse && after !== before && !model.isDayDisabled(after)) {
      onSelect(after);
    }
  };

  const rootKeyDown = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    const current = model.focused();
    if (key === "enter" || key === "space") {
      if (!model.isDayDisabled(current)) onSelect(current);
      return true;
    }
    const before = model.focused();
    const handled = model.handleDayKeyDown(current, event);
    if (handled && !props.browse && key !== "escape") {
      const after = model.focused();
      if (after !== before && !model.isDayDisabled(after)) {
        onSelect(after);
      }
    }
    return handled;
  };

  return (
    <Column
      ref={rootRef as any}
      role={props.role || "group"}
      label={label}
      focusable
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onKeyDown={rootKeyDown}
    >
      <Show when={() => props.showHeader !== false}>
        <Show
          when={() => props.headerLayout === "centered"}
          fallback={
            <Row style={headerStyle}>
              <Text label={model.title} style={titleStyle}>
                {model.title}
              </Text>
              <Row style={navStyle}>
                <ButtonBase
                  label="Previous month"
                  style={navButtonStyle}
                  onClick={() => navMonth(-1)}
                >
                  <Icon svg={CHEVRON_LEFT_SVG} accessHidden style={{ w: 15, h: 15, shrink: 0 }} />
                </ButtonBase>
                <Show when={() => props.showToday !== false}>
                  <ButtonBase
                    label="Today"
                    style={todayButtonStyle}
                    onClick={() => {
                      if (!boolOf(props.disabled)) todayAction();
                    }}
                  >
                    <Text style={{ noWrap: true }}>Today</Text>
                  </ButtonBase>
                </Show>
                <ButtonBase
                  label="Next month"
                  style={navButtonStyle}
                  onClick={() => navMonth(1)}
                >
                  <Icon svg={CHEVRON_RIGHT_SVG} accessHidden style={{ w: 15, h: 15, shrink: 0 }} />
                </ButtonBase>
              </Row>
            </Row>
          }
        >
          <Row style={headerStyle}>
            <ButtonBase
              label="Previous month"
              style={navButtonStyle}
              onClick={() => navMonth(-1)}
            >
              <Icon svg={CHEVRON_LEFT_SVG} accessHidden style={{ w: 19, h: 19, shrink: 0 }} />
            </ButtonBase>
            <Text
              label={model.title}
              style={() => ({
                ...titleStyle(),
                grow: 1,
                textAlign: "center",
                fontSize: 14,
                fontWeight: 600,
              })}
            >
              {model.title}
            </Text>
            <ButtonBase
              label="Next month"
              style={navButtonStyle}
              onClick={() => navMonth(1)}
            >
              <Icon svg={CHEVRON_RIGHT_SVG} accessHidden style={{ w: 19, h: 19, shrink: 0 }} />
            </ButtonBase>
          </Row>
        </Show>
      </Show>
      <Show
        when={() => months() > 1}
        fallback={monthBlock(0)}
      >
        <Row
          style={{
            direction: "horizontal",
            w: "fill",
            minW: 0,
            wrap: true,
            gap: MONTH_GAP,
            align: "start",
          }}
        >
          <For each={() => Array.from({ length: months() }, (_, i) => i)} key={(i: number) => i}>
            {(i: number) => monthBlock(i)}
          </For>
        </Row>
      </Show>
      {props.footer}
    </Column>
  );
}

// Re-export geometry constants for UIArc skins/tests.
export const CALENDAR_METRICS = {
  cell: CELL,
  disc: DISC,
  todayDot: DAY_DOT,
  gridWidth: GRID_W,
  monthGap: MONTH_GAP,
  cardPad: 16,
  cardChrome: 34,
  cardWidth: GRID_W + 34,
} as const;
