import { Box, ButtonBase, Overlay, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, OverlayMotionSpec, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { formatDateShort, isValidDateValue, todayDateValue } from "../../shared/date";
import { CalendarView, useCalendarModel, type CalendarBaseProps } from "./calendar-parts";

export const PICKER_POPUP_MOTION: OverlayMotionSpec = {
  spring: "snappy",
  scale: 0.97,
  y: -6,
  opacity: 0,
  exitScale: 0.98,
  exitY: -3,
  exitOpacity: 0,
  exitDuration: 120,
};

export interface PickerTriggerContext {
  summary: () => string;
  open: () => boolean;
  empty: () => boolean;
  label: () => string;
  onKeyDown: (event: EventPayload) => boolean;
  openPopup: () => void;
}

export interface HeadlessDatePickerProps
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
  matchWidth?: Reactive<boolean>;
  /** Popup panel style. */
  style?: StyleSpec | (() => StyleSpec);
  anchorStyle?: StyleSpec | (() => StyleSpec);
  /** Calendar root style inside the popup. */
  calendarStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  footerButtonStyle?: StyleSpec | (() => StyleSpec);
  /** Show Clear/Today footer actions (default true). */
  showFooter?: boolean;
  /** Custom trigger renderer (UIArc supplies icon + rotating chevron). */
  triggerRender?: (ctx: PickerTriggerContext) => unknown;
  /** Panel accessibility label (defaults to picker label). */
  panelLabel?: string;
}

/**
 * Date picker: Overlay trigger plus a calendar popup. Controlled or
 * uncontrolled value/open; selecting a day commits and closes, Escape closes,
 * and the footer offers Clear / Today.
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
    matchWidth,
    style,
    anchorStyle,
    calendarStyle,
    footerStyle,
    footerButtonStyle,
    showFooter,
    triggerRender,
    panelLabel,
    disabled,
    hidden,
    key,
    ...calendarRest
  } = props;

  const close = () => openCtrl.sync(false);
  const summary = (): string => {
    const current = valueCtrl.read();
    if (!current) return strOf(placeholder) || "Pick a date";
    try {
      return format ? format(current) : formatDateShort(current);
    } catch (_) {
      return current;
    }
  };
  const isEmpty = (): boolean => valueCtrl.read() === "";
  const labelText = (): string => (label !== undefined ? strOf(label) : "Date picker");

  const calendarProps: CalendarBaseProps = {
    ...(calendarRest as any),
    browse: true,
    showToday: false,
    role: "table",
    style: calendarStyle,
    onEscape: close,
  };
  const model = useCalendarModel(calendarProps, valueCtrl.read() || undefined);

  const commit = (next: string): void => {
    valueCtrl.sync(next);
    close();
  };
  const todayAction = (): void => {
    const now = todayDateValue();
    if (!model.isDayDisabled(now)) commit(now);
  };
  const clearAction = (): void => {
    valueCtrl.sync("");
    close();
  };

  const triggerKeyDown = (event: EventPayload): boolean => {
    if (disabled !== undefined && Boolean(typeof disabled === "function" ? (disabled as any)() : disabled)) {
      return false;
    }
    const key = String(event.key || "").toLowerCase();
    if (!openCtrl.read()) {
      if (key === "down" || key === "enter" || key === "space") {
        openCtrl.sync(true);
        return true;
      }
      return false;
    }
    if (key === "escape") {
      close();
      return true;
    }
    if (key === "enter" || key === "space") {
      const current = model.focused();
      if (!model.isDayDisabled(current)) commit(current);
      return true;
    }
    const before = model.focused();
    const handled = model.handleDayKeyDown(model.focused(), event);
    if (handled && model.focused() !== before) {
      // browse mode: moving cursor never commits until Enter/Space/click
    }
    return handled;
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
      gap: 8,
      radius: 20,
      borderWidth: 1,
      borderColor: "#d8d8dc",
      bg: "#ffffff",
      shadow: [],
    }),
    style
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
        <CalendarView
          model={model}
          props={calendarProps}
          selection={{
            selected: (value: string) => valueCtrl.read() === value,
            inRange: () => false,
            rangeStart: (value: string) => valueCtrl.read() === value,
            rangeEnd: (value: string) => valueCtrl.read() === value,
            atCursor: (value: string) => model.focused() === value,
          }}
          onSelect={commit}
        />
        <Show when={() => showFooter !== false}>
          <Row style={footerBaseStyle}>
            <Box style={{ grow: 1 }} />
            <Row style={{ direction: "horizontal", align: "center", gap: 4, shrink: 0 }}>
              <ButtonBase
                label="Clear"
                disabled={isEmpty}
                style={footerBtnStyle}
                onClick={() => {
                  if (!isEmpty()) clearAction();
                }}
              >
                <Text style={{ noWrap: true }}>Clear</Text>
              </ButtonBase>
              <ButtonBase label="Today" style={footerBtnStyle} onClick={todayAction}>
                <Text style={{ noWrap: true }}>Today</Text>
              </ButtonBase>
            </Row>
          </Row>
        </Show>
      </Show>
    </Overlay>
  );
}
