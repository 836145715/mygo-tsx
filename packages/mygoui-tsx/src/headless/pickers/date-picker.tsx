import { PopoverBase } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { formatDateShort, isValidDateValue } from "../../shared/date";
import { HeadlessCalendar, type HeadlessCalendarProps } from "./calendar";

export interface HeadlessDatePickerProps
  extends Omit<
    HeadlessCalendarProps,
    | "value"
    | "defaultValue"
    | "onChange"
    | "month"
    | "defaultMonth"
    | "onMonthChange"
    | "style"
    | "label"
  > {
  /** Selected date "YYYY-MM-DD"; empty string means no selection. */
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: Reactive<string>;
  label?: Reactive<string>;
  /** Display formatter for the selected date; defaults to "Mon D, YYYY". */
  format?: (value: string) => string;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  /** Popup panel style. */
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Calendar root style inside the popup. */
  calendarStyle?: StyleSpec | (() => StyleSpec);
}

/**
 * Date picker: input-like PopoverBase trigger plus calendar popup. Controlled or
 * uncontrolled value/open; selecting a day commits and closes, Escape closes.
 * Native PopoverBase supplies outside-press dismissal; the trigger is limited
 * to text + anchorStyle (G31) rather than an arbitrary custom trigger node.
 */
export function HeadlessDatePicker(props: HeadlessDatePickerProps = {}): unknown {
  const valueCtrl = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "",
    onChange: props.onChange,
    normalize: (raw) => {
      const s = raw === undefined || raw === null ? "" : String(raw);
      return isValidDateValue(s) ? s : "";
    },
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
    format,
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
    const current = valueCtrl.read();
    if (!current) return strOf(placeholder) || "Select date";
    try {
      return format ? format(current) : formatDateShort(current);
    } catch (_) {
      return current;
    }
  };
  const panelStyle = mergeStyle(
    () => ({ p: 10, gap: 8, minW: 270 }),
    style
  );
  return (
    <PopoverBase
      anchor={anchorText}
      label={label !== undefined ? label : "Date picker"}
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
      <HeadlessCalendar
        {...(calendarRest as any)}
        label={label !== undefined ? label : undefined}
        style={calendarStyle}
        value={valueCtrl.read}
        onChange={(next: string) => {
          valueCtrl.sync(next);
          openCtrl.sync(false);
        }}
        onEscape={() => openCtrl.sync(false)}
      />
    </PopoverBase>
  );
}
