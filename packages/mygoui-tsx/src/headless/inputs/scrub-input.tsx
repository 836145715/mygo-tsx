import { Box, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useNumberControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessScrubInputProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  gripStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  gripLabel?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  min?: Reactive<number>;
  max?: Reactive<number>;
  step?: Reactive<number>;
  precision?: number;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  onChange?: (value: number) => void;
}

function clampTo(n: number, min: number, max: number): number {
  if (Number.isFinite(min) && n < min) return min;
  if (Number.isFinite(max) && n > max) return max;
  return n;
}

function roundTo(n: number, digits: number): number {
  if (!Number.isFinite(n)) return 0;
  const p = Math.pow(10, Math.max(0, digits));
  return Math.round(n * p) / p;
}

/**
 * Numeric editor with both direct text entry and a focusable scrub grip.
 * Dragging the grip horizontally adjusts the value by scrub step increments
 * (observed through native pointer events); Arrow/Home/End keys on the grip
 * step the value as well. Native TextInput owns typing and caret movement.
 */
export function HeadlessScrubInput(props: HeadlessScrubInputProps = {}): unknown {
  const ctrl = useNumberControl({
    value: props.value,
    defaultValue: props.defaultValue ?? 0,
    onChange: props.onChange,
  });
  const min = () => readReactive(props.min, -Infinity as number) as number;
  const max = () => readReactive(props.max, Infinity as number) as number;
  const step = () => {
    const s = readReactive(props.step, 1) as number;
    return Number.isFinite(s) && s > 0 ? s : 1;
  };
  const decimals = () => {
    if (props.precision !== undefined) return Math.max(0, Math.min(8, props.precision));
    const m = String(step()).match(/\.(\d+)/);
    return m ? m[1].length : 0;
  };
  const format = (v: number): string => {
    if (props.format) return props.format(v);
    return String(roundTo(v, decimals()));
  };
  const setValue = (next: number) => {
    const bounded = clampTo(roundTo(next, decimals()), min(), max());
    if (bounded !== ctrl.read()) ctrl.sync(bounded);
  };
  const bump = (steps: number) => setValue(ctrl.read() + steps * step());
  let dragStartX: number | null = null;
  let dragStartValue = 0;
  const onPointer = (e: EventPayload) => {
    const kind = String(e.kind || "");
    if (kind === "press") {
      dragStartX = Number(e.windowX);
      dragStartValue = ctrl.read();
    } else if (kind === "move" && dragStartX !== null) {
      const delta = Number(e.windowX) - dragStartX;
      const steps = Math.round(delta / 6);
      setValue(dragStartValue + steps * step());
    } else if (kind === "release" || kind === "cancel") {
      dragStartX = null;
    }
  };
  const onKeyDown = (e: EventPayload) => {
    const key = String(e.key || "").toLowerCase();
    if (key === "right" || key === "up") bump(1);
    else if (key === "left" || key === "down") bump(-1);
    else if (key === "home") setValue(min());
    else if (key === "end") setValue(max());
  };
  const onText = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "-" || trimmed === ".") return;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;
    setValue(parsed);
  };
  const label = () => strOf(props.label);
  const gripLabel = () => strOf(props.gripLabel || "Scrub value");
  return (
    <Row
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      {props.label !== undefined ? (
        <Text style={props.labelStyle}>{label}</Text>
      ) : null}
      <Input
        label={label() || "Value"}
        value={() => format(ctrl.read())}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => onText(e.value === undefined ? "" : String(e.value))}
      />
      <Box
        role="slider"
        label={gripLabel}
        orientation="horizontal"
        focusable
        disabled={props.disabled}
        style={props.gripStyle}
        onKeyDown={onKeyDown}
        onPointer={onPointer}
      >
        <Text style={{ noWrap: true }}>⟷</Text>
      </Box>
    </Row>
  );
}
