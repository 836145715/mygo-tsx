import { ButtonBase, Column, Overlay, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, OverlayMotionSpec, Reactive, RefObject, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { useFieldContext } from "../../shared/field-context";
import { boolOf, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  addDays,
  dateParts,
  isDateDisabled,
  makeDateValue,
  normalizeDateRange,
  todayDateValue,
  type CalendarDate,
} from "../../shared/date";
import type { CalendarDayState, CalendarStyle } from "./calendar-parts";
import { type PickerTriggerContext } from "./date-picker";
import {
  DateRangeCalendarView,
  formatRangeSummary,
  rangeDaySpan,
} from "./date-range-calendar";

// Reference headless.PopupMotion enter poses (160ms ease-out, .98/-5/opacity)
// with frame-aligned timing for the fixed acceptance capture cadence; the
// exiting panel drops its children immediately and fades over 73ms.
const DATE_RANGE_POPUP_MOTION: OverlayMotionSpec = {
  duration: 160,
  delay: 16,
  easing: "easeOut",
  scale: 0.98,
  y: -5,
  opacity: 0,
  exitDuration: 73,
  exitEasing: "easeOut",
  exitScale: 0.99,
  exitY: -3,
  exitOpacity: 0,
};

export interface DateRangePickerTriggerContext extends PickerTriggerContext {
  /** Toggle the popup (reference Popup Trigger click). */
  toggle: () => void;
  /** Anchor ref attached to the trigger button. */
  triggerRef: RefObject<NodeHandle>;
}

export interface HeadlessDateRangePickerProps
  extends Omit<
    import("./calendar-parts").CalendarBaseProps,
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
  value?: Reactive<{ start: string; end: string }>;
  defaultValue?: { start: string; end: string };
  onChange?: (value: { start: string; end: string }) => void;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: Reactive<string>;
  label?: Reactive<string>;
  defaultMonth?: string;
  /** Display formatter for the selected range. */
  formatRange?: (range: { start: string; end: string }) => string;
  placement?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  matchWidth?: Reactive<boolean>;
  /** Popup panel style. */
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Calendar root style inside the popup. */
  calendarStyle?: CalendarStyle;
  footerStyle?: StyleSpec | (() => StyleSpec);
  footerButtonStyle?: StyleSpec | (() => StyleSpec);
  footerDaysStyle?: StyleSpec | (() => StyleSpec);
  presetStyle?: StyleSpec | (() => StyleSpec);
  presetRailStyle?: StyleSpec | (() => StyleSpec);
  subheadingStyle?: CalendarStyle;
  rangeBandStyle?: (day: CalendarDate, state: CalendarDayState) => StyleSpec;
  /** Show Clear action in the footer (default true). */
  showFooter?: boolean;
  /** Show quick range presets rail (default true). */
  showPresets?: boolean;
  triggerRender?: (ctx: DateRangePickerTriggerContext) => unknown;
  panelLabel?: string;
}

function rangeDays(range: { start: string; end: string }): number {
  const span = rangeDaySpan(range);
  if (!span.ok) return 0;
  const a = dateParts(span.lo);
  const b = dateParts(span.hi);
  const lo = Date.UTC(a.year, a.month, a.day);
  const hi = Date.UTC(b.year, b.month, b.day);
  return Math.max(1, Math.round((hi - lo) / 86400000) + 1);
}

/**
 * Date range picker: Overlay trigger plus a reference two-month range
 * calendar popup with quick presets rail, day-count footer and Clear action.
 * A committed range closes and returns focus to the trigger.
 */
export function HeadlessDateRangePicker(props: HeadlessDateRangePickerProps = {}): unknown {
  const field = useFieldContext();
  const valueCtrl = useValueControl<{ start: string; end: string }>({
    value: props.value,
    defaultValue:
      props.defaultValue !== undefined ? props.defaultValue : { start: "", end: "" },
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
    subheadingStyle,
    rangeBandStyle,
    showFooter,
    showPresets,
    triggerRender,
    panelLabel: _panelLabel,
    disabled,
    hidden,
    key,
    months,
    defaultMonths,
    defaultMonth,
  } = props;
  const triggerRef = createRef<NodeHandle>();

  const isEmpty = (): boolean => {
    const range = normalizeDateRange(valueCtrl.read());
    return !range.start && !range.end;
  };
  const summary = (): string => {
    const range = normalizeDateRange(valueCtrl.read());
    if (!range.start && !range.end) return strOf(placeholder) || "Choose dates";
    try {
      return formatRange ? formatRange(range) : formatRangeSummary(range);
    } catch (_) {
      return formatRangeSummary(range);
    }
  };
  const labelText = (): string =>
    label !== undefined ? strOf(label) : "Date range picker";
  const isDisabledDay = (value: string): boolean =>
    isDateDisabled(value, {
      min: props.min !== undefined ? strOf(props.min) : "",
      max: props.max !== undefined ? strOf(props.max) : "",
      disabledDates: readReactive<string[]>(props.disabledDates, []),
      disabledDate: props.disabledDate,
    });
  const close = (focusTrigger = true): void => {
    openCtrl.sync(false);
    if (focusTrigger) triggerRef.current?.focus({ preventScroll: true });
  };
  const toggle = (): void => {
    if (boolOf(disabled)) return;
    if (openCtrl.read()) close(false);
    else openCtrl.sync(true);
  };
  const triggerKeyDown = (event: EventPayload): boolean => {
    if (boolOf(disabled)) return false;
    const keyName = String(event.key || "").toLowerCase();
    if (!openCtrl.read()) {
      if (keyName === "down" || keyName === "enter" || keyName === "space") {
        openCtrl.sync(true);
        return true;
      }
      return false;
    }
    if (keyName === "escape") {
      close();
      return true;
    }
    return false;
  };
  const choosePreset = (range: { start: string; end: string }): void => {
    if (range.start && isDisabledDay(range.start)) return;
    if (range.end && isDisabledDay(range.end)) return;
    valueCtrl.sync(normalizeDateRange(range));
    close();
  };
  const triggerCtx: DateRangePickerTriggerContext = {
    summary,
    open: () => openCtrl.read(),
    empty: isEmpty,
    label: labelText,
    onKeyDown: triggerKeyDown,
    openPopup: () => openCtrl.sync(true),
    toggle,
    triggerRef,
  };
  const fieldError = (): string => field.error();
  const fieldInvalid = (): boolean => field.invalid();
  const fieldDescription = (): string => field.description();
  const trigger = triggerRender ? (
    triggerRender(triggerCtx)
  ) : (
    <ButtonBase
      ref={triggerRef}
      label={labelText}
      valueText={summary}
      role="popupbutton"
      accessExpanded={openCtrl.read}
      disabled={disabled}
      style={anchorStyle}
      onKeyDown={triggerKeyDown}
      onClick={toggle}
      description={() => fieldDescription()}
      error={() => fieldError()}
      invalid={() => fieldInvalid()}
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
      shrink: 0,
    }),
    presetRailStyle
  );
  const presetBtnStyle = mergeStyle(
    () => ({
      direction: "horizontal",
      align: "center",
      shrink: 0,
      h: 32,
      px: 10,
      py: 0,
      radius: 10,
      fontSize: 12,
      fontWeight: 400,
      cursor: "pointer",
    }),
    presetStyle
  );
  const footerBaseStyle = mergeStyle(
    () => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 8,
      shrink: 0,
      pt: 10,
      pr: 2,
      pb: 0,
      pl: 2,
      mt: 4,
      borderTopWidth: 1,
      exit: { opacity: 0 },
      animate: { duration: 120, exitDuration: 1, opacity: true },
    }),
    footerStyle
  );
  const footerBtnStyle = mergeStyle(
    () => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      gap: 8,
      w: "fit",
      h: "fit",
      minH: 28,
      px: 10,
      py: 0,
      radius: 18,
      borderWidth: 1,
      fontSize: 12,
      fontWeight: 500,
      disabled: { opacity: 1, cursor: "default" },
    }),
    footerButtonStyle
  );

  const today = todayDateValue();
  const todayParts = dateParts(today);
  const presets: Array<{ name: string; range: { start: string; end: string } }> = [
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
    <Column style={{ w: "fit", minW: 0, gap: 0, align: "start" }} hidden={hidden} key={key}>
      {trigger}
      <Overlay
        open={openCtrl.read}
        onChange={(event: EventPayload) => {
          const next = Boolean(event.value);
          openCtrl.sync(next);
          if (!next) triggerRef.current?.focus({ preventScroll: true });
        }}
        triggerMode="manual"
        anchor={triggerRef}
        placement={placement || "bottom"}
        align={align || "start"}
        offset={offset === undefined ? 6 : offset}
        matchWidth={matchWidth}
        motion={DATE_RANGE_POPUP_MOTION}
        style={panelStyle}
        disabled={disabled}
      >
        <Show when={openCtrl.read}>
          <Row
            hidden={() => !openCtrl.read()}
            style={{
              direction: "horizontal",
              gap: 14,
              align: "start",
              exit: { opacity: 0 },
              animate: { duration: 120, exitDuration: 1, opacity: true },
            }}
          >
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
            <DateRangeCalendarView
              value={() => normalizeDateRange(valueCtrl.read())}
              onComplete={(next) => {
                valueCtrl.sync(next);
                close();
              }}
              onDismiss={() => close()}
              defaultMonth={defaultMonth}
              months={months}
              defaultMonths={defaultMonths !== undefined ? defaultMonths : 2}
              min={props.min}
              max={props.max}
              disabledDates={props.disabledDates}
              disabledDate={props.disabledDate}
              weekStartsOn={props.weekStartsOn}
              framed={props.framed === true}
              headerLayout={props.headerLayout}
              showHeader={props.showHeader}
              showToday={props.showToday}
              autoFocus
              style={calendarStyle}
              headerStyle={props.headerStyle}
              titleStyle={props.titleStyle}
              navStyle={props.navStyle}
              navButtonStyle={props.navButtonStyle}
              todayButtonStyle={props.todayButtonStyle}
              weekdayRowStyle={props.weekdayRowStyle}
              weekdayStyle={props.weekdayStyle}
              gridStyle={props.gridStyle}
              weekRowStyle={props.weekRowStyle}
              dayStyle={
                typeof props.dayStyle === "function"
                  ? (props.dayStyle as any)
                  : undefined
              }
              dayTextStyle={props.dayTextStyle}
              subheadingStyle={subheadingStyle}
              rangeBandStyle={rangeBandStyle}
            />
          </Row>
          <Show when={() => showFooter !== false}>
            <Row hidden={() => !openCtrl.read()} style={footerBaseStyle}>
              <Text style={footerDaysStyle}>{() => daysText()}</Text>
              <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
                <ButtonBase
                  label="Clear"
                  disabled={isEmpty}
                  style={footerBtnStyle}
                  onClick={() => {
                    if (!isEmpty()) choosePreset({ start: "", end: "" });
                  }}
                >
                  <Text style={{ noWrap: true, maxLines: 1 }}>Clear</Text>
                </ButtonBase>
              </Row>
            </Row>
          </Show>
        </Show>
      </Overlay>
    </Column>
  );
}
