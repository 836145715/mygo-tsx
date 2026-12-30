import { PopoverBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  formatDateShort,
  isRangeComplete,
  normalizeDateRange,
  type DateRangeValue,
} from "../../shared/date";
import { HeadlessRangeCalendar, type HeadlessRangeCalendarProps } from "./range-calendar";

export interface HeadlessDateRangePickerProps
  extends Omit<
    HeadlessRangeCalendarProps,
    | "value"
    | "defaultValue"
    | "onChange"
    | "month"
    | "defaultMonth"
    | "onMonthChange"
    | "style"
    | "label"
  > {
  value?: Reactive<DateRangeValue>;
  defaultValue?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: Reactive<string>;
  label?: Reactive<string>;
  /** Display formatter for the selected range. */
  formatRange?: (range: DateRangeValue) => string;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  /** Popup panel style. */
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Calendar root style inside the popup. */
  calendarStyle?: StyleSpec | (() => StyleSpec);
}

function defaultRangeLabel(range: DateRangeValue): string {
  if (range.start && range.end) {
    if (range.start === range.end) return formatDateShort(range.start);
    return formatDateShort(range.start) + " – " + formatDateShort(range.end);
  }
  if (range.start) return formatDateShort(range.start) + " – …";
  return "";
}

/**
 * Date range picker: PopoverBase trigger plus two-click range calendar. The
 * popup closes once a complete range is selected or on Escape/outside press.
 */
export function HeadlessDateRangePicker(props: HeadlessDateRangePickerProps = {}): unknown {
  const valueCtrl = useValueControl<DateRangeValue>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : { start: "", end: "" },
    onChange: props.onChange,
    normalize: (raw) => normalizeDateRange(raw),
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const {
    value: _value,
    defaultValue: _defaultValue,
    onChange: _onChange,
    open: _open,
    defaultOpen: _defaultOpen,
    onOpenChange: _onOpenChange,
    placeholder,
    label,
    formatRange,
    placement,
    align,
    offset,
    style,
    anchorStyle,
    calendarStyle,
    disabled,
    hidden,
    key,
    ...calendarRest
  } = props;
  const anchorText = (): string => {
    const range = valueCtrl.read();
    if (!range.start && !range.end) return strOf(placeholder) || "Select date range";
    try {
      return formatRange ? formatRange(range) : defaultRangeLabel(range);
    } catch (_) {
      return defaultRangeLabel(range);
    }
  };
  const panelStyle = mergeStyle(
    () => ({ p: 10, gap: 8, minW: 270 }),
    style
  );
  return (
    <PopoverBase
      anchor={anchorText}
      label={label !== undefined ? label : "Date range picker"}
      open={openCtrl.read}
      placement={placement || "bottom"}
      align={align || "start"}
      offset={offset}
      style={panelStyle}
      anchorStyle={anchorStyle}
      disabled={disabled}
      hidden={hidden}
      key={key}
      onChange={(event: EventPayload) => openCtrl.sync(Boolean(event.value))}
    >
      <HeadlessRangeCalendar
        {...(calendarRest as any)}
        label={label !== undefined ? label : undefined}
        style={calendarStyle}
        value={valueCtrl.read}
        onChange={(next: DateRangeValue) => {
          valueCtrl.sync(next);
          if (isRangeComplete(next)) openCtrl.sync(false);
        }}
        onEscape={() => openCtrl.sync(false)}
      />
    </PopoverBase>
  );
}
