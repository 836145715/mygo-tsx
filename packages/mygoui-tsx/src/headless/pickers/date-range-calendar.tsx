// Reference-faithful RangeCalendar view for the date-range picker popup.
// Mirrors mygoui v0.6.0 uiarc.renderRangeCalendar + headless.rangeCalendar:
// flat 6-week grids of focusable RoleButton circular day discs, week rows,
// pill range bands behind endpoints, hover preview from the pending anchor,
// keyboard cursor movement and Escape cancelling a pending endpoint first.

import { Box, ButtonBase, Column, For, Icon, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../../shared/style";
import {
  addDays,
  addMonthsToParts,
  dateParts,
  daysInMonth,
  isDateDisabled,
  isValidDateValue,
  makeDateValue,
  monthGrid,
  monthKey,
  monthTitle,
  MONTH_NAMES,
  normalizeDateRange,
  parseMonthKey,
  todayDateValue,
  weekdayLabels,
  type CalendarDate,
  type DateRangeValue,
} from "../../shared/date";
import type { CalendarDayState, CalendarStyle } from "./calendar-parts";

const CELL = 38;
const DISC = 36;
const GRID_W = 7 * CELL;
const MONTH_GAP = 20;
const CARD_PAD = 16;
const CARD_CHROME = 2 * CARD_PAD + 2;
const PILL = 9999;
const THIN_DASH = "\u2009\u2013\u2009";
const CHEVRON_LEFT_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
const CHEVRON_RIGHT_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;

export interface DateRangeCalendarViewProps {
  value: () => DateRangeValue;
  onComplete: (next: DateRangeValue) => void;
  onDismiss: () => void;
  defaultMonth?: string;
  months?: Reactive<number>;
  defaultMonths?: number;
  min?: Reactive<string>;
  max?: Reactive<string>;
  disabledDates?: Reactive<string[]>;
  disabledDate?: (value: string) => boolean;
  weekStartsOn?: 0 | 1;
  framed?: boolean;
  headerLayout?: "uiarc" | "centered";
  showHeader?: boolean;
  showToday?: boolean;
  calendarLabel?: Reactive<string>;
  autoFocus?: boolean;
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
  dayStyle?: (
    day: CalendarDate,
    state: CalendarDayState
  ) => StyleSpec | (() => StyleSpec);
  dayTextStyle?: CalendarStyle;
  subheadingStyle?: CalendarStyle;
  rangeBandStyle?: (day: CalendarDate, state: CalendarDayState) => StyleSpec;
  focusDate?: (value: string) => void;
}

export function formatDayLabel(value: string): string {
  if (!isValidDateValue(value)) return "";
  const p = dateParts(value);
  return MONTH_NAMES[p.month] + " " + p.day + ", " + p.year;
}

export function formatNumericDate(value: string): string {
  if (!isValidDateValue(value)) return "";
  const p = dateParts(value);
  return String(p.month + 1) + "/" + String(p.day) + "/" + String(p.year);
}

export function formatRangeSummary(range: DateRangeValue): string {
  const r = normalizeDateRange(range);
  if (!r.start && !r.end) return "Choose dates";
  const lo = r.start || r.end;
  const hi = r.end || r.start;
  if (!lo) return "Choose dates";
  if (!hi || lo === hi) return formatNumericDate(lo);
  return formatNumericDate(lo) + THIN_DASH + formatNumericDate(hi);
}

export function formatMonthRange(firstKey: string, lastKey: string): string {
  const a = parseMonthKey(firstKey);
  const b = parseMonthKey(lastKey);
  if (!a || !b) return monthTitle(a ? a.year : 0, a ? a.month : 0);
  if (a.year === b.year && a.month === b.month) {
    return monthTitle(a.year, a.month);
  }
  if (a.year === b.year) {
    const first = monthTitle(a.year, a.month).split(" ")[0];
    return first + THIN_DASH + monthTitle(b.year, b.month);
  }
  return monthTitle(a.year, a.month) + THIN_DASH + monthTitle(b.year, b.month);
}

export function rangeDaySpan(range: DateRangeValue): { lo: string; hi: string; ok: boolean } {
  const r = normalizeDateRange(range);
  if (!r.start && !r.end) return { lo: "", hi: "", ok: false };
  const s = r.start || r.end;
  const e = r.end || r.start;
  if (!s) return { lo: "", hi: "", ok: false };
  return s <= e ? { lo: s, hi: e, ok: true } : { lo: e, hi: s, ok: true };
}

function clampMonths(raw: unknown, fallback: number): number {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(3, n));
}

function monthIndexOf(value: string): number {
  const p = dateParts(value);
  return p.year * 12 + p.month;
}

function keyOfMonthIndex(index: number): string {
  const year = Math.floor(index / 12);
  const month = ((index % 12) + 12) % 12;
  return monthKey(year, month);
}

function monthsAway(value: string, delta: number): string {
  return makeDateValue(
    addMonthsToParts(dateParts(value), delta).year,
    addMonthsToParts(dateParts(value), delta).month,
    addMonthsToParts(dateParts(value), delta).day
  );
}

export function DateRangeCalendarView(props: DateRangeCalendarViewProps): unknown {
  const today = todayDateValue();
  const currentRange = () => normalizeDateRange(props.value());
  const initialDate = (): string => {
    const r = currentRange();
    if (r.start) return r.start;
    if (r.end) return r.end;
    if (props.defaultMonth) {
      const pm = parseMonthKey(props.defaultMonth);
      if (pm) return makeDateValue(pm.year, pm.month, 1);
    }
    return today;
  };
  const cursor = signal(initialDate());
  const firstMonth = signal(monthIndexOf(initialDate()));
  const anchor = signal("");
  const rootRef = createRef<NodeHandle>();

  const months = (): number =>
    clampMonths(
      props.months !== undefined
        ? typeof props.months === "function"
          ? (props.months as any)()
          : (props.months as any)?.get?.() ?? props.months
        : props.defaultMonths,
      2
    );
  const isDayDisabled = (value: string): boolean =>
    isDateDisabled(value, {
      min: props.min !== undefined ? (typeof props.min === "function" ? (props.min as any)() : String((props.min as any)?.get?.() ?? props.min ?? "")) : "",
      max: props.max !== undefined ? (typeof props.max === "function" ? (props.max as any)() : String((props.max as any)?.get?.() ?? props.max ?? "")) : "",
      disabledDates:
        props.disabledDates !== undefined
          ? ((typeof props.disabledDates === "function"
              ? (props.disabledDates as any)()
              : (props.disabledDates as any)?.get?.() ?? props.disabledDates) as string[])
          : [],
      disabledDate: props.disabledDate,
    });

  const titleAt = (index: number): string => {
    const key = keyOfMonthIndex(firstMonth.get() + index);
    const p = parseMonthKey(key);
    return p ? monthTitle(p.year, p.month) : "";
  };
  const title = (): string => {
    const n = months();
    if (n <= 1) return titleAt(0);
    return formatMonthRange(
      keyOfMonthIndex(firstMonth.get()),
      keyOfMonthIndex(firstMonth.get() + n - 1)
    );
  };
  const weekdays = (): string[] => weekdayLabels(props.weekStartsOn === 1 ? 1 : 0);
  const weeksAt = (index: number): CalendarDate[][] => {
    const key = keyOfMonthIndex(firstMonth.get() + index);
    const p = parseMonthKey(key) || { year: 1970, month: 0 };
    return monthGrid(p.year, p.month, props.weekStartsOn === 1 ? 1 : 0, true);
  };

  const span = (): { lo: string; hi: string; ok: boolean } => {
    const pending = anchor.get();
    if (pending !== "") {
      const c = cursor.get();
      return pending <= c ? { lo: pending, hi: c, ok: true } : { lo: c, hi: pending, ok: true };
    }
    return rangeDaySpan(currentRange());
  };

  const moveCursor = (next: string): void => {
    if (!isValidDateValue(next)) return;
    cursor.set(next);
    const m = monthIndexOf(next);
    const n = months();
    const f = firstMonth.get();
    if (m < f) firstMonth.set(m - n + 1);
    else if (m >= f + n) firstMonth.set(m);
  };
  const pageBy = (delta: number): void => {
    const n = months();
    firstMonth.set(firstMonth.get() + delta * n);
    cursor.set(monthsAway(cursor.get(), delta * n));
  };
  const pick = (day: string): void => {
    if (isDayDisabled(day)) return;
    const a = anchor.get();
    if (a === "" || isDayDisabled(a)) {
      anchor.set(day);
      return;
    }
    const lo = a <= day ? a : day;
    const hi = a <= day ? day : a;
    anchor.set("");
    props.onComplete({ start: lo, end: hi });
  };
  const escape = (): boolean => {
    if (anchor.get() !== "") {
      anchor.set("");
      return true;
    }
    props.onDismiss();
    return true;
  };

  const stateFor = (day: CalendarDate, col: number, _monthIndex: number): CalendarDayState => {
    const snap = () => {
      const sp = span();
      const inRangeRaw = sp.ok && day.value >= sp.lo && day.value <= sp.hi;
      const endpoint = sp.ok && (day.value === sp.lo || day.value === sp.hi);
      const rangeLeft =
        inRangeRaw &&
        (day.value === sp.lo || col === 0 || dateParts(day.value).day === 1);
      const rangeRight =
        inRangeRaw &&
        (day.value === sp.hi || col === 6 || dateParts(addDays(day.value, 1)).day === 1);
      return { sp, inRangeRaw, endpoint, rangeLeft, rangeRight };
    };
    return {
      selected: () => snap().endpoint,
      inRange: () => snap().inRangeRaw && snap().sp.lo !== snap().sp.hi,
      rangeStart: () => snap().inRangeRaw && day.value === snap().sp.lo,
      rangeEnd: () =>
        snap().inRangeRaw &&
        snap().sp.lo !== snap().sp.hi &&
        day.value === snap().sp.hi,
      rangeLeft: () => snap().rangeLeft,
      rangeRight: () => snap().rangeRight,
      today: () => day.value === today,
      disabled: () => isDayDisabled(day.value),
      focused: () => day.value === cursor.get(),
      inMonth: () => day.inMonth,
      hideOutside: () => true,
      atCursor: () => day.value === cursor.get(),
    };
  };

  const rootKeyDown = (event: EventPayload): boolean => {
    const key = String(event.key || "").toLowerCase();
    if (!key) return false;
    const cur = cursor.get();
    const mods = Array.isArray((event as any).mods) ? ((event as any).mods as string[]) : [];
    const shift = mods.indexOf("shift") >= 0;
    if (key === "escape") return escape();
    if (key === "enter" || key === "space") {
      pick(cur);
      return true;
    }
    let next = "";
    if (key === "left") next = addDays(cur, -1);
    else if (key === "right") next = addDays(cur, 1);
    else if (key === "up") next = addDays(cur, -7);
    else if (key === "down") next = addDays(cur, 7);
    else if (key === "home") {
      const p = dateParts(cur);
      next = makeDateValue(p.year, p.month, 1);
    } else if (key === "end") {
      const p = dateParts(cur);
      next = makeDateValue(p.year, p.month, daysInMonth(p.year, p.month));
    } else if (key === "pageup") {
      next = monthsAway(cur, shift ? -12 : -1);
    } else if (key === "pagedown") {
      next = monthsAway(cur, shift ? 12 : 1);
    } else {
      return false;
    }
    moveCursor(next);
    return true;
  };

  const rootStyleBase = mergeStyle(
    () => ({
      shrink: 0,
      alignSelf: "start" as const,
      maxW: "fill" as const,
      gap: 10,
    }),
    props.style
  );
  const rootStyle = (): StyleSpec => {
    const n = months();
    const preferred = n * GRID_W + (n - 1) * MONTH_GAP + (props.framed ? CARD_CHROME : 0);
    return { ...rootStyleBase(), w: preferred };
  };
  const headerStyle = mergeStyle(
    () => ({
      direction: "horizontal" as const,
      align: "center" as const,
      justify: "spaceBetween" as const,
      w: "fill" as const,
      minW: 0,
      minH: 34,
      wrap: true,
      gap: 8,
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: undefined,
      fontSize: 14,
      fontWeight: 500,
      fontFeatures: "tnum",
      minW: 0,
      noWrap: true,
    }),
    props.titleStyle
  );
  const navStyle = mergeStyle(
    () => ({ direction: "horizontal" as const, align: "center" as const, gap: 2, shrink: 0 }),
    props.navStyle
  );
  const navButtonStyle = mergeStyle(
    () => ({
      w: 30,
      h: 30,
      minW: 30,
      minH: 30,
      p: 0,
      px: 0,
      py: 0,
      radius: PILL,
      borderWidth: 1,
    }),
    props.navButtonStyle
  );
  const todayButtonStyle = mergeStyle(
    () => ({
      h: 30,
      minH: 30,
      px: 10,
      py: 0,
      radius: PILL,
      borderWidth: 1,
      fontSize: 12,
      fontWeight: 500,
    }),
    props.todayButtonStyle
  );
  const weekdayRowStyle = mergeStyle(
    () => ({ direction: "horizontal" as const, align: "center" as const, gap: 0, w: "fill" as const, minW: 0 }),
    props.weekdayRowStyle
  );
  const weekdayStyle = mergeStyle(
    () => ({
      direction: "horizontal" as const,
      align: "center" as const,
      justify: "center" as const,
      grow: 1 as const,
      basis: CELL,
      shrink: 1 as const,
      minW: 0,
      maxW: CELL,
      h: 24,
      fontSize: 12,
      fontWeight: 500,
    }),
    props.weekdayStyle
  );
  const gridStyle = mergeStyle(
    () => ({ minW: 0, gap: 4 }),
    props.gridStyle
  );
  const weekRowStyle = mergeStyle(
    () => ({ direction: "horizontal" as const, align: "center" as const, gap: 0, w: "fill" as const, minW: 0 }),
    props.weekRowStyle
  );
  const dayTextStyle = mergeStyle(
    () => ({
      noWrap: true,
      fontSize: 14,
      fontFeatures: "tnum",
    }),
    props.dayTextStyle
  );
  const subheadingStyle = mergeStyle(
    () => ({
      fontSize: 14,
      fontWeight: 500,
      pb: 2,
      alignSelf: "center" as const,
    }),
    props.subheadingStyle
  );

  const dayBaseStyle = (day: CalendarDate, state: CalendarDayState): StyleSpec => {
    const base: StyleSpec = {
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fill",
      maxW: DISC,
      h: "auto",
      aspectRatio: 1,
      radius: PILL,
      borderWidth: 1,
      fontSize: 14,
      fontFeatures: "tnum",
      cursor: "pointer",
      pressed: { scale: 0.93 },
      animate: { spring: { duration: 260, bounce: 0 }, colors: true, pose: true, shadow: true },
    };
    const custom = props.dayStyle ? props.dayStyle(day, state) : undefined;
    const resolved = typeof custom === "function" ? custom() : custom;
    return resolved ? { ...base, ...resolved } : base;
  };
  const bandStyle = (day: CalendarDate, state: CalendarDayState): StyleSpec | null => {
    if (!state.inRange || !state.inRange()) return null;
    if (state.inMonth && !state.inMonth()) return null;
    const rangeLeft = state.rangeLeft ? state.rangeLeft() : false;
    const rangeRight = state.rangeRight ? state.rangeRight() : false;
    const endpoint = state.selected();
    const inset = (CELL - DISC) / 2 + 1;
    const radii: [number, number, number, number] = [
      rangeLeft ? PILL : 0,
      rangeRight ? PILL : 0,
      rangeRight ? PILL : 0,
      rangeLeft ? PILL : 0,
    ];
    const leftInset = rangeLeft && endpoint ? inset : 0;
    const rightInset = rangeRight && endpoint ? inset : 0;
    const base: StyleSpec = {
      position: "absolute",
      top: 1,
      left: leftInset,
      w: CELL - leftInset - rightInset,
      h: CELL - 2,
      radius: radii,
    };
    const custom = props.rangeBandStyle ? props.rangeBandStyle(day, state) : undefined;
    return custom ? { ...base, ...custom } : base;
  };
  const slotStyle: StyleSpec = {
    grow: 1,
    basis: CELL,
    shrink: 1,
    minW: 0,
    maxW: CELL,
    h: "auto",
    aspectRatio: 1,
    p: 1,
    align: "center",
    justify: "center",
  };

  const dayCell = (day: CalendarDate, col: number, monthIndex: number) => {
    const state = stateFor(day, col, monthIndex);
    const key = monthIndex + ":" + day.value;
    return (
      <Box key={key} style={slotStyle}>
        <Box
          hidden={() => !(state.inRange() && (state.inMonth ? state.inMonth() : true))}
          passThrough
          accessHidden
          style={() => bandStyle(day, state) || {}}
        />
        <ButtonBase
          label={formatDayLabel(day.value)}
          hidden={() => !day.inMonth}
          disabled={() => state.disabled()}
          checked={() => state.selected()}
          style={() => dayBaseStyle(day, state)}
          onClick={() => {
            if (isDayDisabled(day.value)) return;
            cursor.set(day.value);
            pick(day.value);
          }}
          onPointerEnter={() => {
            if (anchor.get() !== "" && !isDayDisabled(day.value)) cursor.set(day.value);
          }}
        >
          <Text style={dayTextStyle}>{String(day.day)}</Text>
        </ButtonBase>
      </Box>
    );
  };

  const monthBlock = (index: number) => (
    <Column
      key={"month-" + index}
      style={() => ({
        minW: 0,
        gap: 4,
        grow: 1,
        basis: GRID_W,
        shrink: 1,
        maxW: GRID_W,
      })}
    >
      <Show when={() => months() > 1}>
        <Text style={subheadingStyle}>{() => titleAt(index)}</Text>
      </Show>
      <Row style={weekdayRowStyle}>
        <For each={weekdays} key={(name: string) => name}>
          {(name: string) => (
            <Text role="columnheader" label={name} style={weekdayStyle}>
              {name}
            </Text>
          )}
        </For>
      </Row>
      <Column style={gridStyle}>
        <For
          each={() => weeksAt(index)}
          key={(week: CalendarDate[]) =>
            (week[0] ? week[0].value : "week") + ":" + (week[6] ? week[6].value : "")
          }
        >
          {(week: CalendarDate[]) => (
            <Row role="row" style={weekRowStyle}>
              {week.map((day: CalendarDate, col: number) => dayCell(day, col, index))}
            </Row>
          )}
        </For>
      </Column>
    </Column>
  );

  const chevron = (left: boolean) => (
    <Icon
      svg={left ? CHEVRON_LEFT_SVG : CHEVRON_RIGHT_SVG}
      accessHidden
      style={{ w: 15, h: 15, shrink: 0 }}
    />
  );

  return (
    <Column
      ref={(handle: NodeHandle | null) => {
        rootRef.current = handle;
        if (!handle || !props.autoFocus) return;
        // The popup children mount in the same batch that opens the overlay;
        // defer to a microtask so the native element exists and can take focus
        // after the overlay batch is applied.
        handle.focus({ preventScroll: true });
        Promise.resolve().then(() => {
          if (rootRef.current === handle) handle.focus({ preventScroll: true });
        });
      }}
      role="group"
      label={() => (props.calendarLabel !== undefined ? String((props.calendarLabel as any)?.get?.() ?? props.calendarLabel ?? title()) : title())}
      focusable
      style={rootStyle}
      onKeyDown={rootKeyDown}
    >
      <Show when={() => props.showHeader !== false}>
        <Show
          when={() => props.headerLayout === "centered"}
          fallback={
            <Row style={headerStyle}>
              <Text label={title} style={titleStyle}>
                {title}
              </Text>
              <Row style={navStyle}>
                <ButtonBase
                  label="Previous month"
                  style={navButtonStyle}
                  onClick={() => pageBy(-1)}
                >
                  {chevron(true)}
                </ButtonBase>
                <Show when={() => props.showToday !== false}>
                  <ButtonBase
                    label="Today"
                    style={todayButtonStyle}
                    onClick={() => moveCursor(today)}
                  >
                    <Text style={{ noWrap: true }}>Today</Text>
                  </ButtonBase>
                </Show>
                <ButtonBase
                  label="Next month"
                  style={navButtonStyle}
                  onClick={() => pageBy(1)}
                >
                  {chevron(false)}
                </ButtonBase>
              </Row>
            </Row>
          }
        >
          <Row style={headerStyle}>
            <ButtonBase
              label="Previous month"
              style={navButtonStyle}
              onClick={() => pageBy(-1)}
            >
              {chevron(true)}
            </ButtonBase>
            <Text label={title} style={titleStyle}>
              {title}
            </Text>
            <ButtonBase
              label="Next month"
              style={navButtonStyle}
              onClick={() => pageBy(1)}
            >
              {chevron(false)}
            </ButtonBase>
          </Row>
        </Show>
      </Show>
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
        <For
          each={() => Array.from({ length: months() }, (_, i) => i)}
          key={(i: number) => i}
        >
          {(i: number) => monthBlock(i)}
        </For>
      </Row>
    </Column>
  );
}
