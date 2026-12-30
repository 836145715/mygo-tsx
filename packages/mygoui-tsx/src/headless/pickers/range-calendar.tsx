import type { Reactive } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import {
  isInDateRange,
  isRangeEnd,
  isRangeStart,
  normalizeDateRange,
  type DateRangeValue,
} from "../../shared/date";
import {
  CalendarView,
  useCalendarModel,
  type CalendarBaseProps,
} from "./calendar-parts";

export type { DateRangeValue } from "../../shared/date";

export interface HeadlessRangeCalendarProps extends CalendarBaseProps {
  /** Range endpoints "YYYY-MM-DD" or "" while pending. */
  value?: Reactive<DateRangeValue>;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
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
  const initial = () => {
    const current = valueCtrl.read();
    return current.start || current.end || undefined;
  };
  const model = useCalendarModel(props, initial());
  const select = (value: string): void => {
    const current = normalizeDateRange(valueCtrl.read());
    if (!current.start || (current.start && current.end)) {
      valueCtrl.sync({ start: value, end: "" });
    } else {
      valueCtrl.sync(normalizeDateRange({ start: current.start, end: value }));
    }
  };
  const selection = {
    selected: (value: string) => isRangeStart(valueCtrl.read(), value) || isRangeEnd(valueCtrl.read(), value),
    inRange: (value: string) => isInDateRange(valueCtrl.read(), value),
    rangeStart: (value: string) => isRangeStart(valueCtrl.read(), value),
    rangeEnd: (value: string) => isRangeEnd(valueCtrl.read(), value),
  };
  return (
    <CalendarView
      model={model}
      props={props}
      selection={selection}
      onSelect={(value: string) => select(value)}
    />
  );
}
