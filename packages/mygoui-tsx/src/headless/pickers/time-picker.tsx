import { Box, ButtonBase, Column, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { boolOf, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import {
  adjustTimeValue,
  displayHour,
  formatTimeValue,
  padTime,
  parseTimeValue,
  setTimeSegment,
  timePeriodLabel,
  toggleTimePeriod,
  type HourCycle,
  type TimeSegment,
} from "../../shared/time";

export interface HeadlessTimePickerProps {
  /** Value "HH:MM" or "HH:MM:SS" (24-hour). */
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  showSeconds?: Reactive<boolean>;
  /** "12h" or "24h" (display/formatting only; returned values stay 24-hour). */
  format?: Reactive<string>;
  /** Optional numeric hour cycle alias (12 or 24). */
  hourCycle?: Reactive<number>;
  /** Minute/second increment step for keyboard and buttons (default 1). */
  minuteStep?: number;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  segmentStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  periodStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  separatorStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  valueTextStyle?: StyleSpec | (() => StyleSpec);
  onEscape?: () => void;
}

type SegmentKey = TimeSegment | "period";

/**
 * Headless segmented time picker (hours/minutes + optional seconds and 12h
 * period). Arrow/PageUp/PageDown/Home/End adjust the focused segment, Left/
 * Right move focus between segments via refs, Enter/Space/click steps and
 * Escape calls onEscape; keys are consumed through G25 onKeyDown.
 */
export function HeadlessTimePicker(props: HeadlessTimePickerProps = {}): unknown {
  const valueCtrl = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "09:00",
    onChange: props.onChange,
    normalize: (raw) => {
      const parts = parseTimeValue(raw === undefined || raw === null ? "" : String(raw));
      return formatTimeValue(parts, Boolean(readReactive(props.showSeconds, false)));
    },
  });
  const refs = {
    hours: createRef(),
    minutes: createRef(),
    seconds: createRef(),
    period: createRef(),
  };
  const showSec = (): boolean => boolOf(props.showSeconds);
  const cycle = (): HourCycle => {
    const raw =
      props.format !== undefined
        ? strOf(props.format).toLowerCase()
        : props.hourCycle !== undefined
          ? String(readReactive(props.hourCycle, 24))
          : "24h";
    return raw === "12" || raw === "12h" ? 12 : 24;
  };
  const parts = () => parseTimeValue(valueCtrl.read());
  const minuteStep = () => (props.minuteStep !== undefined && props.minuteStep > 0 ? Math.trunc(props.minuteStep) : 1);
  const focusOrder = (): SegmentKey[] => {
    const order: SegmentKey[] = ["hours", "minutes"];
    if (showSec()) order.push("seconds");
    if (cycle() === 12) order.push("period");
    return order;
  };
  const moveFocus = (current: SegmentKey, direction: number): boolean => {
    const order = focusOrder();
    const index = order.indexOf(current);
    const nextIndex = Math.max(0, Math.min(order.length - 1, index + direction));
    if (nextIndex === index) return false;
    const target = refs[order[nextIndex]];
    if (target.current) target.current.focus({ preventScroll: true });
    return true;
  };
  const commit = (next: string) => {
    if (boolOf(props.disabled)) return;
    valueCtrl.sync(next);
  };
  const adjust = (segment: SegmentKey, delta: number): void => {
    if (boolOf(props.disabled) || delta === 0) return;
    const raw = valueCtrl.read();
    if (segment === "period") {
      commit(toggleTimePeriod(raw, showSec()));
    } else {
      commit(adjustTimeValue(raw, segment, delta, minuteStep(), showSec()));
    }
  };
  const setSegment = (segment: SegmentKey, edge: "min" | "max"): void => {
    if (boolOf(props.disabled)) return;
    const raw = valueCtrl.read();
    if (segment === "period") {
      const current = parseTimeValue(raw);
      const wantPm = edge === "max";
      const isPmNow = current.hours >= 12;
      if (wantPm !== isPmNow) commit(toggleTimePeriod(raw, showSec()));
      return;
    }
    const amount =
      segment === "hours" ? (edge === "min" ? 0 : 23) : edge === "min" ? 0 : 59;
    commit(setTimeSegment(raw, segment, amount, showSec()));
  };
  const handleKey = (segment: SegmentKey, event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (!key) return false;
    if (key === "escape") {
      if (props.onEscape) props.onEscape();
      return true;
    }
    if (key === "left" || key === "right") {
      moveFocus(segment, key === "left" ? -1 : 1);
      return true;
    }
    if (key === "up") {
      adjust(segment, 1);
      return true;
    }
    if (key === "down") {
      adjust(segment, -1);
      return true;
    }
    if (key === "pageup") {
      adjust(segment, 5);
      return true;
    }
    if (key === "pagedown") {
      adjust(segment, -5);
      return true;
    }
    if (key === "home") {
      setSegment(segment, "min");
      return true;
    }
    if (key === "end") {
      setSegment(segment, "max");
      return true;
    }
    if (key === "enter" || key === "space") {
      if (segment === "period") togglePeriod();
      else adjust(segment, 1);
      return true;
    }
    return false;
  };
  const togglePeriod = () => {
    if (boolOf(props.disabled)) return;
    commit(toggleTimePeriod(valueCtrl.read(), showSec()));
  };

  const rootStyle = mergeStyle(
    () => ({ w: "fit", gap: 6, align: "start" }),
    props.style
  );
  const rowStyle = mergeStyle(
    () => ({
      direction: "horizontal" as const,
      align: "center" as const,
      gap: 4,
    }),
    props.rowStyle
  );
  const segmentStyle = mergeStyle(
    () => ({ direction: "vertical", align: "center", gap: 2, w: 44, shrink: 0 }),
    props.segmentStyle
  );
  const valueBase = () => ({
    w: 36,
    h: 30,
    minW: 36,
    minH: 30,
    direction: "horizontal" as const,
    align: "center" as const,
    justify: "center" as const,
    px: 0,
    py: 0,
    borderWidth: 0,
  });
  const valueStyle = mergeStyle(valueBase, props.valueStyle);
  const periodValueStyle = mergeStyle(
    mergeStyle(valueBase, props.valueStyle),
    props.periodStyle
  );
  const buttonStyle = mergeStyle(
    () => ({
      w: 24,
      h: 20,
      minW: 24,
      minH: 20,
      px: 0,
      py: 0,
      borderWidth: 0,
      direction: "horizontal" as const,
      align: "center" as const,
      justify: "center" as const,
      cursor: "pointer",
      fontSize: 10,
      noWrap: true,
    }),
    props.buttonStyle
  );
  const separatorStyle = mergeStyle(
    () => ({ noWrap: true, fontSize: 16, align: "center" }),
    props.separatorStyle
  );

  const segmentBlock = (
    key: SegmentKey,
    label: string,
    text: () => string,
    isPeriod = false
  ) => (
    <Column key={key} style={segmentStyle}>
      <ButtonBase
        label={"Increase " + label.toLowerCase()}
        disabled={props.disabled}
        style={buttonStyle}
        onClick={() => adjust(key, 1)}
      >
        <Text style={separatorStyle}>▲</Text>
      </ButtonBase>
      <Box
        ref={refs[key]}
        focusable
        role="group"
        label={label}
        disabled={props.disabled}
        style={isPeriod ? periodValueStyle : valueStyle}
        onClick={isPeriod ? () => togglePeriod() : undefined}
        onKeyDown={(event: EventPayload) => handleKey(key, event)}
      >
        <Text style={mergeStyle(() => ({ noWrap: true, fontSize: 15 }), props.valueTextStyle)}>{text}</Text>
      </Box>
      <ButtonBase
        label={"Decrease " + label.toLowerCase()}
        disabled={props.disabled}
        style={buttonStyle}
        onClick={() => adjust(key, -1)}
      >
        <Text style={separatorStyle}>▼</Text>
      </ButtonBase>
    </Column>
  );

  const hoursText = (): string => {
    const p = parts();
    return cycle() === 12 ? String(displayHour(p, 12)) : padTime(p.hours);
  };
  const minutesText = (): string => padTime(parts().minutes);
  const secondsText = (): string => padTime(parts().seconds);

  return (
    <Column
      role="group"
      label={() => (props.label !== undefined ? strOf(props.label) : "Time")}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={rowStyle}>
        {segmentBlock("hours", "Hours", hoursText)}
        <Text style={separatorStyle}>:</Text>
        {segmentBlock("minutes", "Minutes", minutesText)}
        <Show when={() => showSec()}>
          <Text style={separatorStyle}>:</Text>
          {segmentBlock("seconds", "Seconds", secondsText)}
        </Show>
        <Show when={() => cycle() === 12}>
          {segmentBlock("period", "Period", () => timePeriodLabel(parts()), true)}
        </Show>
      </Row>
    </Column>
  );
}
