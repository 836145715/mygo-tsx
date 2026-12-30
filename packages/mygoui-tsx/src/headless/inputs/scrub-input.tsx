import { Box, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useNumberControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessScrubInputProps extends AriaProps {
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
  handle?: unknown;
  unit?: string;
  /** Optional absolute overlay painted behind the grip/editor (progress fill). */
  overlay?: unknown;
  onScrubbingChange?: (scrubbing: boolean) => void;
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
  let scrubbing = false;
  const setScrubbing = (next: boolean) => {
    if (scrubbing === next) return;
    scrubbing = next;
    if (props.onScrubbingChange) props.onScrubbingChange(next);
  };
  const onPointer = (e: EventPayload) => {
    const kind = String(e.kind || "");
    if (kind === "press") {
      dragStartX = Number(e.windowX);
      dragStartValue = ctrl.read();
      setScrubbing(true);
    } else if (kind === "move" && dragStartX !== null) {
      const delta = Number(e.windowX) - dragStartX;
      const steps = Math.round(delta / 6);
      setValue(dragStartValue + steps * step());
    } else if (kind === "release" || kind === "cancel") {
      dragStartX = null;
      setScrubbing(false);
    }
  };
  const onKeyDown = (e: EventPayload) => {
    const mods = e.mods;
    if (Array.isArray(mods) && mods.length > 0) return;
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
      {...ariaProps(props as Record<string, unknown>)}
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
    >
      {props.overlay}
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
        {props.handle !== undefined ? (
          props.handle
        ) : (
          <Text style={{ noWrap: true }}>↔</Text>
        )}
      </Box>
      <Input
        {...ariaProps(props as Record<string, unknown>)}
        label={label() || "Value"}
        value={() => format(ctrl.read())}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => onText(e.value === undefined ? "" : String(e.value))}
      />
      {props.unit ? (
        <Text style={{ noWrap: true, shrink: 0 }}>{props.unit}</Text>
      ) : null}
    </Row>
  );
}
