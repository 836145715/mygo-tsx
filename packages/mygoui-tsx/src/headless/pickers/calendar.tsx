import type { Reactive } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { isValidDateValue } from "../../shared/date";
import {
  CalendarView,
  useCalendarModel,
  type CalendarBaseProps,
} from "./calendar-parts";

export type {
  CalendarBaseProps,
  CalendarDayInteraction,
  CalendarDayState,
  CalendarDayStyle,
  CalendarStyle,
} from "./calendar-parts";
export type { CalendarDate, DateParts } from "../../shared/date";

export interface HeadlessCalendarProps extends CalendarBaseProps {
  /** Selected date "YYYY-MM-DD"; empty string means no selection. */
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

/**
 * Single-date calendar grid: pure month math, min/max and disabled dates,
 * month/year navigation and full keyboard grid navigation using G25 consumable
 * keys plus ref-based focus movement. Uncontrolled unless `value` is supplied.
 */
export function HeadlessCalendar(props: HeadlessCalendarProps = {}): unknown {
  const valueCtrl = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "",
    onChange: props.onChange,
    normalize: (raw) => {
      const s = raw === undefined || raw === null ? "" : String(raw);
      return isValidDateValue(s) ? s : "";
    },
  });
  const model = useCalendarModel(props, valueCtrl.read() || undefined);
  const hasDisabledRule =
    props.disabledDate !== undefined ||
    props.disabledDates !== undefined ||
    props.min !== undefined ||
    props.max !== undefined;
  const selection = {
    selected: (value: string) => valueCtrl.read() === value,
    inRange: () => false,
    rangeStart: (value: string) => valueCtrl.read() === value,
    rangeEnd: (value: string) => valueCtrl.read() === value,
    atCursor: (value: string) =>
      (props.browse === true || hasDisabledRule) && model.focused() === value,
  };
  return (
    <CalendarView
      model={model}
      props={props}
      selection={selection}
      onSelect={(value: string) => valueCtrl.sync(value)}
    />
  );
}
