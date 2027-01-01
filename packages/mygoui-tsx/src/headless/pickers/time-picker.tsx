import { Box, Column, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { useFieldContext } from "../../shared/field-context";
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

const TYPE_PAUSE_MS = 1000;

/**
 * Headless segmented time picker matching MyGo's regional TimeInput:
 * hours/minutes (+ optional seconds) and 12-hour AM/PM are focusable
 * RoleStepper segments with range/step, arrow stepping, digit typing and
 * Left/Right focus movement. The root group carries the field label.
 */
export function HeadlessTimePicker(props: HeadlessTimePickerProps = {}): unknown {
  const field = useFieldContext();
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
    hours: createRef<NodeHandle>(),
    minutes: createRef<NodeHandle>(),
    seconds: createRef<NodeHandle>(),
    period: createRef<NodeHandle>(),
  };
  const labelRefs = {
    hours: createRef<NodeHandle>(),
    minutes: createRef<NodeHandle>(),
    seconds: createRef<NodeHandle>(),
    period: createRef<NodeHandle>(),
  };
  const typed: Record<SegmentKey, string> = { hours: "", minutes: "", seconds: "", period: "" };
  const typedAt: Record<SegmentKey, number> = { hours: 0, minutes: 0, seconds: 0, period: 0 };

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
  const minuteStep = () =>
    props.minuteStep !== undefined && props.minuteStep > 0 ? Math.trunc(props.minuteStep) : 1;
  const focusOrder = (): SegmentKey[] => {
    const order: SegmentKey[] = ["hours", "minutes"];
    if (showSec()) order.push("seconds");
    if (cycle() === 12) order.push("period");
    return order;
  };
  const rootLabel = (): string => (props.label !== undefined ? strOf(props.label) : "Time");
  const segmentLabels = (): Record<SegmentKey, string> => ({
    hours: "hours",
    minutes: "minutes",
    seconds: "seconds",
    period: "AM/PM",
  });
  const labels = segmentLabels();

  const commitParts = (h: number, m: number, s: number): void => {
    if (boolOf(props.disabled)) return;
    valueCtrl.sync(
      formatTimeValue(
        {
          hours: ((Math.trunc(h) % 24) + 24) % 24,
          minutes: ((Math.trunc(m) % 60) + 60) % 60,
          seconds: ((Math.trunc(s) % 60) + 60) % 60,
        },
        showSec()
      )
    );
  };
  const adjust = (segment: SegmentKey, delta: number): void => {
    if (boolOf(props.disabled) || delta === 0) return;
    const raw = valueCtrl.read();
    const p = parseTimeValue(raw);
    if (segment === "period") {
      commitParts(p.hours + 12, p.minutes, p.seconds);
      return;
    }
    if (segment === "hours") {
      let h = p.hours;
      if (cycle() === 12) {
        const half = Math.trunc(h / 12) * 12;
        h = half + (((h % 12) + delta) % 12 + 12) % 12;
      } else {
        h = (((h + delta) % 24) + 24) % 24;
      }
      commitParts(h, p.minutes, p.seconds);
      return;
    }
    if (segment === "minutes") {
      commitParts(p.hours, p.minutes + delta * minuteStep(), p.seconds);
      return;
    }
    commitParts(p.hours, p.minutes, p.seconds + delta * minuteStep());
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
  const focusSegment = (segment: SegmentKey): void => {
    const target = refs[segment];
    if (target.current) target.current.focus({ preventScroll: true });
  };
  const typeDigit = (segment: SegmentKey, digit: string): boolean => {
    const p = parseTimeValue(valueCtrl.read());
    const now = Date.now();
    if (now - (typedAt[segment] || 0) > TYPE_PAUSE_MS) typed[segment] = "";
    typedAt[segment] = now;
    if (segment === "period") {
      const wantPm = digit === "p";
      if (digit !== "a" && digit !== "p") return false;
      if ((p.hours >= 12) !== wantPm) commitParts(p.hours + 12, p.minutes, p.seconds);
      return true;
    }
    const top = segment === "hours" ? (cycle() === 12 ? 13 : 24) : 60;
    let text = typed[segment] + digit;
    let n = Number.parseInt(text, 10);
    if (!Number.isFinite(n) || text.length > 2 || n >= top) {
      text = digit;
      n = Number.parseInt(digit, 10);
    }
    typed[segment] = text;
    if (segment === "hours") {
      if (cycle() === 12 && n === 0) {
        // First digit of 01..09 in 12-hour mode; wait for the second digit.
      } else if (cycle() === 12) {
        commitParts(Math.trunc(p.hours / 12) * 12 + (n % 12), p.minutes, p.seconds);
      } else {
        commitParts(n, p.minutes, p.seconds);
      }
    } else if (segment === "minutes") {
      commitParts(p.hours, n, p.seconds);
    } else if (segment === "seconds") {
      commitParts(p.hours, p.minutes, n);
    }
    if ((text.length === 2 || n * 10 >= top) && segment === "hours") {
      typed[segment] = "";
      const order = focusOrder();
      const next = order[order.indexOf("hours") + 1];
      if (next === "minutes") focusSegment("minutes");
    }
    return true;
  };
  const setSegment = (segment: SegmentKey, edge: "min" | "max"): void => {
    if (boolOf(props.disabled)) return;
    const raw = valueCtrl.read();
    const p = parseTimeValue(raw);
    if (segment === "period") {
      const wantPm = edge === "max";
      if ((p.hours >= 12) !== wantPm) commitParts(p.hours + 12, p.minutes, p.seconds);
      return;
    }
    if (segment === "hours") {
      const next = parseTimeValue(setTimeSegment(raw, segment, edge === "min" ? 0 : 23, showSec()));
      commitParts(next.hours, next.minutes, next.seconds);
      return;
    }
    const nextParts = parseTimeValue(
      setTimeSegment(raw, segment, edge === "min" ? 0 : 59, showSec())
    );
    commitParts(nextParts.hours, nextParts.minutes, nextParts.seconds);
  };
  const handleKey = (segment: SegmentKey, event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const rawKey = String(event.key || "");
    const key = rawKey.toLowerCase();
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
      if (segment === "period") adjust(segment, 1);
      else if (segment === "hours") commitParts(parseTimeValue(adjustTimeValue(valueCtrl.read(), "hours", 5, 1, showSec())).hours, parts().minutes, parts().seconds);
      else adjust(segment, 5 / Math.max(1, minuteStep()));
      return true;
    }
    if (key === "pagedown") {
      if (segment === "period") adjust(segment, -1);
      else if (segment === "hours") commitParts(parseTimeValue(adjustTimeValue(valueCtrl.read(), "hours", -5, 1, showSec())).hours, parts().minutes, parts().seconds);
      else adjust(segment, -5 / Math.max(1, minuteStep()));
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
      if (segment === "period") adjust(segment, 1);
      else adjust(segment, 1);
      return true;
    }
    if (key === "a" || key === "p") {
      return typeDigit("period", key);
    }
    if (/^[0-9]$/.test(rawKey)) {
      return typeDigit(segment, rawKey);
    }
    return false;
  };

  const rootStyle = mergeStyle(
    () => ({
      direction: "horizontal" as const,
      align: "center" as const,
      alignSelf: "start" as const,
      w: "fit" as const,
      gap: 0,
      shrink: 0,
    }),
    props.style
  );
  const segmentBase = mergeStyle(
    () => ({
      px: 2,
      py: 0,
      radius: 4,
    }),
    props.segmentStyle
  );
  const hoursStyle = mergeStyle(segmentBase, props.valueStyle);
  const minutesStyle = mergeStyle(segmentBase, props.valueStyle);
  const secondsStyle = mergeStyle(segmentBase, props.valueStyle);
  const periodStyle = mergeStyle(mergeStyle(segmentBase, props.valueStyle), props.periodStyle);
  const separatorStyle = mergeStyle(
    () => ({
      fg: undefined,
      px: 1,
      py: 0,
    }),
    props.separatorStyle
  );
  const valueTextStyle = mergeStyle(
    () => ({
      noWrap: true,
    }),
    props.valueTextStyle
  );
  const hiddenLabelStyle: StyleSpec = {};

  const hoursText = (): string => {
    const p = parts();
    return cycle() === 12 ? String(displayHour(p, 12)) : padTime(p.hours);
  };
  const minutesText = (): string => padTime(parts().minutes);
  const secondsText = (): string => padTime(parts().seconds);

  const hiddenLabel = (key: SegmentKey, local: string) => (
    <Text
      key={"label-" + key}
      ref={labelRefs[key]}
      hidden
      label={() => rootLabel() + " " + local}
      text=""
      style={hiddenLabelStyle}
    />
  );
  const segment = (
    key: SegmentKey,
    local: string,
    style: () => StyleSpec,
    text: () => string,
    extra: Record<string, unknown>
  ) => (
    <Box
      key={key}
      ref={refs[key]}
      focusable
      role="stepper"
      label={local}
      labelledBy={labelRefs[key]}
      style={style}
      onKeyDown={(event: EventPayload) => handleKey(key, event)}
      onClick={() => {
        if (key === "period") adjust("period", 1);
        else focusSegment(key);
      }}
      {...extra}
    >
      <Text style={valueTextStyle}>{text}</Text>
    </Box>
  );

  const fieldInvalid = (): boolean => field.invalid();
  const fieldError = (): string => field.error();
  const fieldDescription = (): string => field.description();

  return (
    <Column
      role="group"
      label={() => rootLabel()}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      description={() => fieldDescription()}
      error={() => fieldError()}
      invalid={() => fieldInvalid()}
    >
      {hiddenLabel("hours", labels.hours)}
      {hiddenLabel("minutes", labels.minutes)}
      <Show when={() => showSec()}>{hiddenLabel("seconds", labels.seconds)}</Show>
      <Show when={() => cycle() === 12}>{hiddenLabel("period", labels.period)}</Show>
      {segment("hours", labels.hours, hoursStyle, hoursText, {
        range: () => {
          const p = parts();
          return cycle() === 12
            ? { min: 1, max: 12, now: displayHour(p, 12) }
            : { min: 0, max: 23, now: p.hours };
        },
        step: 1,
      })}
      <Text style={separatorStyle}>:</Text>
      {segment("minutes", labels.minutes, minutesStyle, minutesText, {
        range: () => ({ min: 0, max: 59, now: parts().minutes }),
        step: 1,
      })}
      <Show when={() => showSec()}>
        <Text style={separatorStyle}>:</Text>
        {segment("seconds", labels.seconds, secondsStyle, secondsText, {
          range: () => ({ min: 0, max: 59, now: parts().seconds }),
          step: 1,
        })}
      </Show>
      <Show when={() => cycle() === 12}>
        <Box style={{ w: 4 }} />
        {segment("period", labels.period, periodStyle, () => timePeriodLabel(parts()), {
          valueText: () => timePeriodLabel(parts()),
        })}
      </Show>
    </Column>
  );
}
