import { signal } from "@mygo-tsx/core";
import type { Reactive } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import {
  addDays,
  dateParts,
  isInDateRange,
  isRangeComplete,
  isRangeEnd,
  isRangeStart,
  normalizeDateRange,
  type DateRangeValue,
} from "../../shared/date";
import {
  CalendarView,
  useCalendarModel,
  type CalendarBaseProps,
  type CalendarModel,
  type CalendarSelection,
} from "./calendar-parts";

export type { DateRangeValue } from "../../shared/date";

export interface HeadlessRangeCalendarProps extends CalendarBaseProps {
  /** Range endpoints "YYYY-MM-DD" or "" while pending. */
  value?: Reactive<DateRangeValue>;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
}

export interface RangeCalendarController {
  model: CalendarModel;
  selection: CalendarSelection;
  onSelect: (value: string) => void;
  onHover: (value: string) => void;
  escape: () => boolean;
  viewProps: CalendarBaseProps;
}

/**
 * Shared range calendar state: two-click range with hover preview, draft
 * Escape dismissal, endpoint ordering and multi-month paging.
 */
export function useRangeCalendar(
  props: HeadlessRangeCalendarProps,
  valueCtrl: ReturnType<typeof useValueControl<DateRangeValue>>
): RangeCalendarController {
  const initial = () => {
    const current = normalizeDateRange(valueCtrl.read());
    return current.start || current.end || undefined;
  };
  const anchor = signal("");
  const hover = signal("");
  const baseRange = signal<DateRangeValue>({ start: "", end: "" });

  const escape = (): boolean => {
    if (anchor.peek() !== "") {
      anchor.set("");
      hover.set("");
      valueCtrl.sync(baseRange.peek());
      return true;
    }
    if (props.onEscape) props.onEscape();
    return true;
  };

  const modelProps: HeadlessRangeCalendarProps = {
    ...props,
    browse: true,
    onEscape: escape,
  };
  const model = useCalendarModel(modelProps, initial());

  const span = (): { lo: string; hi: string } => {
    const pending = anchor.get();
    if (pending !== "") {
      const other = hover.get() || pending;
      return pending <= other ? { lo: pending, hi: other } : { lo: other, hi: pending };
    }
    const range = normalizeDateRange(valueCtrl.read());
    if (range.start && range.end) {
      return { lo: range.start, hi: range.end };
    }
    if (range.start) return { lo: range.start, hi: range.start };
    if (range.end) return { lo: range.end, hi: range.end };
    return { lo: "", hi: "" };
  };

  const select = (value: string): void => {
    if (model.isDayDisabled(value)) return;
    if (anchor.peek() === "") {
      baseRange.set(normalizeDateRange(valueCtrl.read()));
      anchor.set(value);
      hover.set(value);
      model.setCursor(value, false, false);
      valueCtrl.sync({ start: value, end: "" });
      return;
    }
    const pending = anchor.peek();
    const next = normalizeDateRange({ start: pending, end: value });
    anchor.set("");
    hover.set("");
    model.setCursor(next.start, true, false);
    valueCtrl.sync(next);
  };

  const onHover = (value: string): void => {
    if (anchor.peek() === "") return;
    hover.set(value);
    model.setCursor(value, false, false);
  };

  const selection: CalendarSelection = {
    selected: (value: string) => {
      const s = span();
      return s.lo !== "" && (value === s.lo || value === s.hi);
    },
    inRange: (value: string) => {
      const s = span();
      if (s.lo === "" || s.lo === s.hi) return false;
      return isInDateRange({ start: s.lo, end: s.hi }, value);
    },
    rangeStart: (value: string) => {
      const s = span();
      return s.lo !== "" && value === s.lo;
    },
    rangeEnd: (value: string) => {
      const s = span();
      return s.hi !== "" && s.lo !== s.hi && value === s.hi;
    },
    rangeLeft: (value: string, col: number) => {
      const s = span();
      if (s.lo === "" || s.lo === s.hi) return false;
      const inRange = isInDateRange({ start: s.lo, end: s.hi }, value);
      if (!inRange) return false;
      return value === s.lo || col === 0 || dateParts(value).day === 1;
    },
    rangeRight: (value: string, col: number) => {
      const s = span();
      if (s.lo === "" || s.lo === s.hi) return false;
      const inRange = isInDateRange({ start: s.lo, end: s.hi }, value);
      if (!inRange) return false;
      if (value === s.hi || col === 6) return true;
      return dateParts(addDays(value, 1)).day === 1;
    },
    hideOutside: () => true,
    atCursor: (value: string) => model.focused() === value,
  };

  const viewProps: CalendarBaseProps = {
    ...modelProps,
    footer: props.footer,
  };

  return { model, selection, onSelect: select, onHover, escape, viewProps };
}

/**
 * Two-click date range calendar. First activation sets start, second completes
 * (and orders) the range; a third starts a new range. Uses the shared calendar
 * grid keyboard/ref navigation.
 */
export function HeadlessRangeCalendar(props: HeadlessRangeCalendarProps = {}): unknown {
  const valueCtrl = useValueControl<DateRangeValue>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : { start: "", end: "" },
    onChange: props.onChange,
    normalize: (raw) => normalizeDateRange(raw),
  });
  const ctrl = useRangeCalendar(props, valueCtrl);
  return (
    <CalendarView
      model={ctrl.model}
      props={ctrl.viewProps}
      selection={ctrl.selection}
      onSelect={ctrl.onSelect}
      onHover={ctrl.onHover}
    />
  );
}

export function isCompleteRange(range: DateRangeValue): boolean {
  return isRangeComplete(range);
}

export function isRangeEndpoint(range: DateRangeValue, value: string): boolean {
  return isRangeStart(range, value) || isRangeEnd(range, value);
}
