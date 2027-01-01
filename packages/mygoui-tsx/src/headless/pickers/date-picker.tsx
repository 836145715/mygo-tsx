import { Box, ButtonBase, Column, Overlay, Row, Show, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type {
  EventPayload,
  NodeHandle,
  OverlayMotionSpec,
  Reactive,
  RefObject,
  StyleSpec,
} from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../hooks";
import { boolOf, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { formatDateUs, isValidDateValue, todayDateValue } from "../../shared/date";
import { CalendarView, useCalendarModel, type CalendarBaseProps } from "./calendar-parts";

// Reference picker popup motion: 160ms EaseOut enter from opacity 0 / y -5 /
// scale .98 (flip aware), delayed one frame so the JS bridge open round-trip
// lands on the same frame as the native popup. The panel's picker motion overrides
// the exit with 120ms EaseOut to opacity 0 / y -3 / scale .99 without delay.
export const PICKER_POPUP_MOTION: OverlayMotionSpec = {
  duration: 160,
  easing: "easeOut",
  delay: 16,
  exitDuration: 120,
  exitEasing: "easeOut",
  exitDelay: -1,
  scale: 0.98,
  y: -5,
  opacity: 0,
  exitScale: 0.99,
  exitY: -3,
  exitOpacity: 0,
  flip: true,
};

export interface PickerTriggerContext {
  summary: () => string;
  open: () => boolean;
  empty: () => boolean;
  label: () => string;
  onKeyDown: (event: EventPayload) => boolean;
  openPopup: () => void;
  /** Trigger activation handler for manual-anchor overlays. */
  onClick?: () => void;
  /** Attach to the rendered trigger so close restores focus to it. */
  triggerRef?: RefObject<NodeHandle>;
  /** Resolved field invalid state. */
  invalid?: () => boolean;
  /** Resolved field error text. */
  error?: () => string;
  /** Resolved field description text. */
  description?: () => string;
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
  /** Display formatter for the selected date; defaults to "M/D/YYYY". */
  format?: (value: string) => string;
  invalid?: Reactive<boolean>;
  error?: Reactive<string>;
  description?: Reactive<string>;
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
  /** Panel accessibility label (omitted by default like the reference dialog). */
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
  const triggerRef = createRef<NodeHandle>();
  // Split content visibility from the native overlay open flag so a close
  // removes the panel children in the same batch *before* starting the exit
  // motion, matching the reference popup (empty exiting surface).
  const contentVisible = signal(openCtrl.read());
  const overlayOpen = signal(openCtrl.read());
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
    invalid,
    error,
    description,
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

  const invalidState = (): boolean => {
    if (invalid !== undefined) return boolOf(invalid);
    if (error !== undefined && strOf(error) !== "") return true;
    return false;
  };
  const errorText = (): string => (error !== undefined ? strOf(error) : "");
  const descriptionText = (): string => (description !== undefined ? strOf(description) : "");

  const syncOpen = (next: boolean): void => {
    if (next) {
      contentVisible.set(true);
      openCtrl.sync(true);
      overlayOpen.set(true);
    } else {
      triggerRef.current?.focus({ preventScroll: true });
      contentVisible.set(false);
      openCtrl.sync(false);
      // Close the native layer one microtask later so the content hide/unmount
      // ops apply before the layer starts exiting; MyGo keeps ordinary children
      // attached during exit, so hiding first matches the reference's empty
      // exiting panel surface.
      queueMicrotask(() => {
        overlayOpen.set(false);
      });
    }
  };
  effect(() => {
    const next = openCtrl.read();
    if (contentVisible.peek() !== next) {
      contentVisible.set(next);
      overlayOpen.set(next);
    }
  });
  const close = () => syncOpen(false);
  const summary = (): string => {
    const current = valueCtrl.read();
    if (!current) return strOf(placeholder) || "Pick a date";
    try {
      return format ? format(current) : formatDateUs(current);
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

  const toggleOpen = (): void => {
    if (boolOf(disabled)) return;
    if (openCtrl.read()) close();
    else syncOpen(true);
  };

  const triggerKeyDown = (event: EventPayload): boolean => {
    if (boolOf(disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (!openCtrl.read()) {
      if (key === "down" || key === "enter" || key === "space") {
        syncOpen(true);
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
    return model.handleDayKeyDown(model.focused(), event);
  };

  const triggerCtx: PickerTriggerContext = {
    summary,
    open: () => openCtrl.read(),
    empty: isEmpty,
    label: labelText,
    onKeyDown: triggerKeyDown,
    openPopup: () => syncOpen(true),
    onClick: toggleOpen,
    triggerRef,
    invalid: invalidState,
    error: errorText,
    description: descriptionText,
  };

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
      invalid={invalidState}
      error={errorText}
      description={descriptionText}
      style={anchorStyle}
      onKeyDown={triggerKeyDown}
      onClick={toggleOpen}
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

  // The reference calendar root takes focus when its popup mounts; the
  // trigger regains focus on close. Defer one microtask so the node exists
  // after the bridge batch created it.
  const focusCalendarRoot = (handle: NodeHandle | null): void => {
    if (!handle) return;
    Promise.resolve().then(() => {
      if (openCtrl.read()) handle.focus({ preventScroll: true });
    });
  };

  return (
    <Column
      style={{ w: "fit", minW: 0, gap: 0, align: "start", shrink: 0 }}
      hidden={hidden}
      key={key}
    >
      {trigger}
      <Overlay
        {...(panelLabel !== undefined ? { label: panelLabel } : {})}
        open={() => overlayOpen.get()}
        onChange={(event: EventPayload) => {
          const next = Boolean(event.value);
          if (next) syncOpen(true);
          else close();
        }}
        anchor={triggerRef}
        triggerMode="manual"
        placement={placement || "bottom"}
        align={align || "start"}
        offset={offset === undefined ? 6 : offset}
        matchWidth={matchWidth}
        motion={PICKER_POPUP_MOTION}
        style={panelStyle}
        disabled={disabled}
      >
        {/*
          Hide the panel content immediately on close (the reference popup exits
          as an empty surface); keeping it mounted under a hidden wrapper also
          avoids stale exiting children painting through the exit motion.
        */}
        <Column
          hidden={() => !contentVisible.get()}
          style={{ w: "fill", minW: 0, gap: 8 }}
        >
          <Show when={() => contentVisible.get()}>
            <CalendarView
              model={model}
              props={calendarProps}
              rootRef={focusCalendarRoot}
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
        </Column>
      </Overlay>
    </Column>
  );
}
