// Shared calendar model + grid view used by single and range calendars.
// Keeps month grid, min/max and disabled-date filtering, keyboard navigation
// (G25 consumable onKeyDown) and ref-based focus movement in one place.

import { Box, ButtonBase, Column, For, Row, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { boolOf, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  addDays,
  addMonthsToParts,
  currentMonthKey,
  dateParts,
  daysInMonth,
  endOfWeek,
  formatDateLong,
  isDateDisabled,
  isValidDateValue,
  makeDateValue,
  monthGrid,
  monthKey,
  monthTitle,
  normalizeMonthKey,
  parseMonthKey,
  startOfWeek,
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
}

export type CalendarDayStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((day: CalendarDate, state: CalendarDayState) => StyleSpec | (() => StyleSpec));

export interface CalendarBaseProps {
  /** Controlled visible month as "YYYY-MM". */
  month?: Reactive<string>;
  defaultMonth?: string;
  onMonthChange?: (month: string) => void;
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
  weekdayRowStyle?: CalendarStyle;
  weekdayStyle?: CalendarStyle;
  gridStyle?: CalendarStyle;
  weekRowStyle?: CalendarStyle;
  dayStyle?: CalendarDayStyle;
  dayTextStyle?: CalendarStyle;
  onEscape?: () => void;
  renderDay?: (day: CalendarDate, state: CalendarDayState) => unknown;
}

export interface CalendarSelection {
  selected: (value: string) => boolean;
  inRange: (value: string) => boolean;
  rangeStart: (value: string) => boolean;
  rangeEnd: (value: string) => boolean;
}

export interface CalendarModel {
  monthKey: () => string;
  monthParts: () => { year: number; month: number };
  title: () => string;
  weekdays: () => string[];
  weeks: () => CalendarDate[][];
  focused: () => string;
  isDayDisabled: (value: string) => boolean;
  focusDate: (value: string) => void;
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

  const monthParts = (): { year: number; month: number } => {
    const parsed = parseMonthKey(monthCtrl.read());
    if (parsed) return parsed;
    const fallback = parseMonthKey(initialVisible) || parseMonthKey(currentMonthKey());
    return fallback || { year: initialParts.year, month: initialParts.month };
  };

  const monthKeyText = (): string => {
    const p = monthParts();
    return monthKey(p.year, p.month);
  };

  const title = (): string => {
    const p = monthParts();
    return monthTitle(p.year, p.month);
  };

  const weekStartsOn = (): 0 | 1 => (props.weekStartsOn === 1 ? 1 : 0);

  const weekdays = (): string[] => weekdayLabels(weekStartsOn());

  const weeks = (): CalendarDate[][] => {
    const p = monthParts();
    return monthGrid(p.year, p.month, weekStartsOn(), props.fixedWeeks !== false);
  };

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
    if (isValidDateValue(current)) {
      const cp = dateParts(current);
      if (cp.year === p.year && cp.month === p.month) return current;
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

  const focusDate = (value: string): void => {
    if (!isValidDateValue(value)) return;
    focused.set(value);
    const p = dateParts(value);
    const nextMonth = monthKey(p.year, p.month);
    if (nextMonth !== monthKeyText()) {
      monthCtrl.sync(nextMonth);
    }
    queueFocus(value);
  };

  const goMonth = (delta: number): void => {
    const p = monthParts();
    const next = addMonthsToParts({ year: p.year, month: p.month, day: 1 }, delta);
    const target = firstEnabled(next.year, next.month);
    monthCtrl.sync(monthKey(next.year, next.month));
    focused.set(target);
    queueFocus(target);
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

  const handleDayKeyDown = (value: string, event: EventPayload): boolean => {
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
    let next = "";
    if (key === "left") {
      next = nearestEnabled(addDays(value, -1), -1);
    } else if (key === "right") {
      next = nearestEnabled(addDays(value, 1), 1);
    } else if (key === "up") {
      next = nearestEnabled(addDays(value, -7), -7);
    } else if (key === "down") {
      next = nearestEnabled(addDays(value, 7), 7);
    } else if (key === "home") {
      next = nearestEnabled(startOfWeek(value, weekStartsOn()), 1);
    } else if (key === "end") {
      next = nearestEnabled(endOfWeek(value, weekStartsOn()), -1);
    } else if (key === "pageup") {
      next = nearestEnabled(dateFromParts(addMonthsToParts(dateParts(value), shift ? -12 : -1)), -1);
    } else if (key === "pagedown") {
      next = nearestEnabled(dateFromParts(addMonthsToParts(dateParts(value), shift ? 12 : 1)), 1);
    } else {
      return false;
    }
    focusDate(next);
    return true;
  };

  return {
    monthKey: monthKeyText,
    monthParts,
    title,
    weekdays,
    weeks,
    focused: focusedValue,
    isDayDisabled,
    focusDate,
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
}

/** Renders the shared calendar shell (header, weekdays, 6x7 day grid). */
export function CalendarView(view: CalendarViewProps): unknown {
  const { model, props, selection, onSelect } = view;
  const label = () => (props.label !== undefined ? strOf(props.label) : "Calendar");
  const rootStyle = mergeStyle(() => ({ w: "fit", gap: 6, align: "start" }), props.style);
  const headerStyle = mergeStyle(
    () => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 8,
      w: "fill",
      minW: 0,
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fontSize: 13,
      fontWeight: 600,
      noWrap: true,
      grow: 1,
      align: "center",
    }),
    props.titleStyle
  );
  const navStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 2, shrink: 0 }),
    props.navStyle
  );
  const navButtonStyle = mergeStyle(
    () => ({
      w: 26,
      h: 26,
      minW: 26,
      minH: 26,
      px: 0,
      py: 0,
      borderWidth: 0,
      direction: "horizontal",
      align: "center",
      justify: "center",
      cursor: "pointer",
      fontSize: 14,
      noWrap: true,
    }),
    props.navButtonStyle
  );
  const weekdayRowStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 0, w: "fill" }),
    props.weekdayRowStyle
  );
  const weekdayStyle = mergeStyle(
    () => ({
      w: 34,
      h: 24,
      minW: 34,
      fontSize: 12,
      align: "center",
      justify: "center",
      noWrap: true,
    }),
    props.weekdayStyle
  );
  const gridStyle = mergeStyle(
    () => ({ w: "fill", gap: 0, direction: "vertical", align: "start" }),
    props.gridStyle
  );
  const weekRowStyle = mergeStyle(
    () => ({ direction: "horizontal", align: "center", gap: 0, w: "fill" }),
    props.weekRowStyle
  );
  const dayTextStyle = mergeStyle(
    () => ({ noWrap: true, fontSize: 13, align: "center", justify: "center" }),
    props.dayTextStyle
  );
  const padCellStyle: StyleSpec = {
    w: 34,
    h: 34,
    minW: 34,
    minH: 34,
  };

  const dayStyleFor = (day: CalendarDate, state: CalendarDayState) => (): StyleSpec => {
    const base: StyleSpec = {
      w: 34,
      h: 34,
      minW: 34,
      minH: 34,
      px: 0,
      py: 0,
      borderWidth: 0,
      direction: "horizontal",
      align: "center",
      justify: "center",
      cursor: "pointer",
    };
    const custom = resolveDayStyle(props.dayStyle, day, state);
    return custom ? { ...base, ...custom } : base;
  };

  const activate = (value: string): void => {
    if (boolOf(props.disabled)) return;
    if (model.isDayDisabled(value)) return;
    model.focusDate(value);
    onSelect(value);
  };

  const dayCell = (day: CalendarDate) => {
    const state: CalendarDayState = {
      selected: () => selection.selected(day.value),
      inRange: () => selection.inRange(day.value),
      rangeStart: () => selection.rangeStart(day.value),
      rangeEnd: () => selection.rangeEnd(day.value),
      today: () => day.value === todayDateValue(),
      disabled: () => model.isDayDisabled(day.value),
      focused: () => model.focused() === day.value,
    };
    return (
      <Box
        key={day.value}
        ref={model.refFor(day.value)}
        role="cell"
        label={formatDateLong(day.value)}
        focusable
        disabled={state.disabled}
        accessSelected={state.selected}
        style={dayStyleFor(day, state)}
        onClick={() => activate(day.value)}
        onKeyDown={(event: EventPayload) => {
          const key = String(event.key || "").toLowerCase();
          if (key === "enter" || key === "space") {
            activate(day.value);
            return true;
          }
          return model.handleDayKeyDown(day.value, event);
        }}
      >
        {props.renderDay ? (
          props.renderDay(day, state)
        ) : (
          <Text style={dayTextStyle}>{String(day.day)}</Text>
        )}
      </Box>
    );
  };

  return (
    <Column
      role="group"
      label={label}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={headerStyle}>
        <Row style={navStyle}>
          <ButtonBase
            label="Previous year"
            style={navButtonStyle}
            onClick={() => {
              if (!boolOf(props.disabled)) model.goMonth(-12);
            }}
          >
            <Text style={{ noWrap: true }}>«</Text>
          </ButtonBase>
          <ButtonBase
            label="Previous month"
            style={navButtonStyle}
            onClick={() => {
              if (!boolOf(props.disabled)) model.goMonth(-1);
            }}
          >
            <Text style={{ noWrap: true }}>‹</Text>
          </ButtonBase>
        </Row>
        <Text label={model.title} style={titleStyle}>
          {model.title}
        </Text>
        <Row style={navStyle}>
          <ButtonBase
            label="Next month"
            style={navButtonStyle}
            onClick={() => {
              if (!boolOf(props.disabled)) model.goMonth(1);
            }}
          >
            <Text style={{ noWrap: true }}>›</Text>
          </ButtonBase>
          <ButtonBase
            label="Next year"
            style={navButtonStyle}
            onClick={() => {
              if (!boolOf(props.disabled)) model.goMonth(12);
            }}
          >
            <Text style={{ noWrap: true }}>»</Text>
          </ButtonBase>
        </Row>
      </Row>
      <Row role="row" style={weekdayRowStyle}>
        <For each={model.weekdays} key={(name: string) => name}>
          {(name: string) => (
            <Text role="columnheader" label={name} style={weekdayStyle}>
              {name}
            </Text>
          )}
        </For>
      </Row>
      <Column role="grid" label={label} style={gridStyle}>
        <For
          each={model.weeks}
          key={(week: CalendarDate[]) =>
            (week[0] ? week[0].value : "week") + ":" + (week[6] ? week[6].value : "")
          }
        >
          {(week: CalendarDate[]) => (
            <Row role="row" style={weekRowStyle}>
              {week.map((day: CalendarDate) =>
                day.inMonth ? (
                  dayCell(day)
                ) : (
                  <Box key={day.value + "-pad"} role="cell" accessHidden style={padCellStyle} />
                )
              )}
            </Row>
          )}
        </For>
      </Column>
    </Column>
  );
}
