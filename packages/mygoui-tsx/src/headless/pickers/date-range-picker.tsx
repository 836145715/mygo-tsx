import { ButtonBase, Column, Overlay, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { boolOf, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  addDays,
  dateParts,
  formatDateShort,
  isRangeComplete,
  makeDateValue,
  normalizeDateRange,
  todayDateValue,
  type DateRangeValue,
} from "../../shared/date";
import { CalendarView, type CalendarBaseProps } from "./calendar-parts";
import { PICKER_POPUP_MOTION, type PickerTriggerContext } from "./date-picker";
import { useRangeCalendar } from "./range-calendar";

export interface HeadlessDateRangePickerProps
  extends Omit<
    CalendarBaseProps,
    | "value"
    | "defaultValue"
    | "onChange"
    | "month"
    | "defaultMonth"
    | "onMonthChange"
    | "style"
    | "label"
    | "footer"
    | "onToday"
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
  matchWidth?: Reactive<boolean>;
  /** Popup panel style. */
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Calendar root style inside the popup. */
  calendarStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  footerButtonStyle?: StyleSpec | (() => StyleSpec);
  footerDaysStyle?: StyleSpec | (() => StyleSpec);
  presetStyle?: StyleSpec | (() => StyleSpec);
  presetRailStyle?: StyleSpec | (() => StyleSpec);
  /** Show Clear action in the footer (default true). */
  showFooter?: boolean;
  /** Show quick range presets rail (default true). */
  showPresets?: boolean;
  triggerRender?: (ctx: PickerTriggerContext) => unknown;
  panelLabel?: string;
}

function defaultRangeLabel(range: DateRangeValue): string {
  if (range.start && range.end) {
    if (range.start === range.end) return formatDateShort(range.start);
    return formatDateShort(range.start) + " – " + formatDateShort(range.end);
  }
  if (range.start) return formatDateShort(range.start) + " – …";
  return "";
}

function rangeDays(range: DateRangeValue): number {
  if (!range.start || !range.end) return 0;
  const a = dateParts(range.start);
  const b = dateParts(range.end);
  const lo = Date.UTC(a.year, a.month, a.day);
  const hi = Date.UTC(b.year, b.month, b.day);
  return Math.max(1, Math.round((hi - lo) / 86400000) + 1);
}

/**
 * Date range picker: Overlay trigger plus a two-month range calendar popup
 * with quick presets rail, day-count footer and Clear action.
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
    matchWidth,
    style,
    anchorStyle,
    calendarStyle,
    footerStyle,
    footerButtonStyle,
    footerDaysStyle,
    presetStyle,
    presetRailStyle,
    showFooter,
    showPresets,
    triggerRender,
    panelLabel,
    disabled,
    hidden,
    key,
    months,
    defaultMonths: _defaultMonths,
    ...calendarRest
  } = props;

  const close = () => openCtrl.sync(false);
  const summary = (): string => {
    const range = normalizeDateRange(valueCtrl.read());
    if (!range.start && !range.end) return strOf(placeholder) || "Choose dates";
    try {
      return formatRange ? formatRange(range) : defaultRangeLabel(range);
    } catch (_) {
      return defaultRangeLabel(range);
    }
  };
  const isEmpty = (): boolean => {
    const range = normalizeDateRange(valueCtrl.read());
    return !range.start && !range.end;
  };
  const labelText = (): string => (label !== undefined ? strOf(label) : "Date range picker");

  const calendarProps: CalendarBaseProps = {
    ...(calendarRest as any),
    months: months !== undefined ? months : 2,
    defaultMonths: months !== undefined ? 1 : 2,
    browse: true,
    showToday: true,
    style: calendarStyle,
    onEscape: close,
  };
  const valueCtrlForRange = {
    ...valueCtrl,
    read: () => normalizeDateRange(valueCtrl.read()),
    sync: (next: DateRangeValue) => {
      valueCtrl.sync(next);
      if (isRangeComplete(next)) close();
    },
  } as ReturnType<typeof useValueControl<DateRangeValue>>;
  const ctrl = useRangeCalendar(calendarProps as any, valueCtrlForRange);
  const { model, selection } = ctrl;

  const choosePreset = (range: DateRangeValue): void => {
    if (model.isDayDisabled(range.start) || model.isDayDisabled(range.end)) return;
    valueCtrl.sync(range);
    if (range.start) model.setCursor(range.start, true, false);
    close();
  };

  const triggerKeyDown = (event: EventPayload): boolean => {
    if (boolOf(disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (!openCtrl.read()) {
      if (key === "down" || key === "enter" || key === "space") {
        openCtrl.sync(true);
        return true;
      }
      return false;
    }
    if (key === "escape") {
      return ctrl.escape();
    }
    if (key === "enter" || key === "space") {
      const current = model.focused();
      if (!model.isDayDisabled(current)) ctrl.onSelect(current);
      return true;
    }
    return model.handleDayKeyDown(model.focused(), event);
  };

  const triggerCtx: PickerTriggerContext = {
    summary,
    open: () => openCtrl.read(),
    empty: isEmpty,
    label: labelText,
    onKeyDown: triggerKeyDown,
    openPopup: () => openCtrl.sync(true),
  };

  const trigger = triggerRender ? (
    triggerRender(triggerCtx)
  ) : (
    <ButtonBase
      label={labelText}
      valueText={summary}
      role="popupbutton"
      accessExpanded={openCtrl.read}
      style={anchorStyle}
      onKeyDown={triggerKeyDown}
    >
      <Text style={{ noWrap: true, singleLine: true }}>{() => summary()}</Text>
    </ButtonBase>
  );

  const panelStyle = mergeStyle(
    () => ({
      p: 16,
      gap: 10,
      radius: 20,
      borderWidth: 1,
      borderColor: "#d8d8dc",
      bg: "#ffffff",
      shadow: [],
    }),
    style
  );
  const railStyle = mergeStyle(
    () => ({
      direction: "vertical",
      gap: 2,
      pr: 12,
      borderRightWidth: 1,
      borderColor: "#eeeeef",
      shrink: 0,
    }),
    presetRailStyle
  );
  const presetBtnStyle = mergeStyle(
    () => ({
      direction: "horizontal",
      align: "center",
      h: 32,
      minH: 32,
      px: 10,
      py: 0,
      radius: 10,
      borderWidth: 1,
      borderColor: "#00000000",
      bg: "#00000000",
      fontSize: 12,
      fontWeight: 400,
      cursor: "pointer",
      noWrap: true,
      animate: { duration: 160, easing: [0.22, 1, 0.36, 1], colors: true },
    }),
    presetStyle
  );
  const footerBaseStyle = mergeStyle(
    () => ({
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
    }),
    footerStyle
  );
  const footerBtnStyle = mergeStyle(
    () => ({
      minH: 28,
      h: 28,
      px: 10,
      py: 0,
      radius: 9999,
      borderWidth: 1,
      borderColor: "#00000000",
      bg: "#00000000",
      fontSize: 12,
      fontWeight: 500,
      cursor: "pointer",
      disabled: { opacity: 1, cursor: "default" },
    }),
    footerButtonStyle
  );

  const today = todayDateValue();
  const todayParts = dateParts(today);
  const presets: Array<{ name: string; range: DateRangeValue }> = [
    { name: "Last 7 days", range: { start: addDays(today, -6), end: today } },
    { name: "Last 30 days", range: { start: addDays(today, -29), end: today } },
    {
      name: "This month",
      range: { start: makeDateValue(todayParts.year, todayParts.month, 1), end: today },
    },
  ];

  const daysText = (): string => {
    const range = normalizeDateRange(valueCtrl.read());
    const days = rangeDays(range);
    if (days === 0) return "Select start and end";
    if (days === 1) return "1 day";
    return days + " days";
  };

  return (
    <Overlay
      label={panelLabel || labelText()}
      open={openCtrl.read}
      onChange={(event: EventPayload) => openCtrl.sync(Boolean(event.value))}
      placement={placement || "bottom"}
      align={align || "start"}
      offset={offset === undefined ? 6 : offset}
      matchWidth={matchWidth}
      triggerMode="click"
      motion={PICKER_POPUP_MOTION}
      style={panelStyle}
      disabled={disabled}
      hidden={hidden}
      key={key}
      trigger={trigger}
    >
      <Show when={openCtrl.read}>
        <Row style={{ direction: "horizontal", gap: 14, align: "start", minW: 0 }}>
          <Show when={() => showPresets !== false}>
            <Column style={railStyle}>
              {presets.map((preset) => (
                <ButtonBase
                  key={preset.name}
                  label={preset.name}
                  style={presetBtnStyle}
                  onClick={() => choosePreset(preset.range)}
                >
                  <Text style={{ noWrap: true }}>{preset.name}</Text>
                </ButtonBase>
              ))}
            </Column>
          </Show>
          <CalendarView
            model={model}
            props={ctrl.viewProps}
            selection={selection}
            onSelect={ctrl.onSelect}
            onHover={ctrl.onHover}
          />
        </Row>
        <Show when={() => showFooter !== false}>
          <Row style={footerBaseStyle}>
            <Text style={mergeStyle(() => ({ fontSize: 12, fontFeatures: "tnum", noWrap: true }), footerDaysStyle)}>{() => daysText()}</Text>
            <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
              <ButtonBase
                label="Clear"
                disabled={isEmpty}
                style={footerBtnStyle}
                onClick={() => {
                  if (!isEmpty()) choosePreset({ start: "", end: "" });
                }}
              >
                <Text style={{ noWrap: true }}>Clear</Text>
              </ButtonBase>
            </Row>
          </Row>
        </Show>
      </Show>
    </Overlay>
  );
}
