import { ButtonBase, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useNumberControl } from "../hooks";
import { readReactive, strOf } from "../utils";

export interface HeadlessNumberFieldProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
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
 * Bounded numeric editor with keyboard-focusable minus/plus stepper actions
 * and direct text entry. Native TextInput owns typing; steppers clamp to
 * [min, max] and round to the step precision.
 */
export function HeadlessNumberField(props: HeadlessNumberFieldProps = {}): unknown {
  const ctrl = useNumberControl({
    value: props.value,
    defaultValue: props.defaultValue ?? 0,
    onChange: props.onChange,
  });
  const min = () => readReactive(props.min, -Infinity as number) as number;
  const max = () => readReactive(props.max, Infinity as number) as number;
  const step = () => {
    const s = readReactive(props.step, 1) as number;
    return s > 0 ? s : 1;
  };
  const decimals = () => {
    if (props.precision !== undefined) return Math.max(0, Math.min(8, props.precision));
    const s = step();
    const m = String(s).match(/\.(\d+)/);
    return m ? m[1].length : 0;
  };
  const format = (v: number): string => {
    if (props.format) return props.format(v);
    return String(roundTo(v, decimals()));
  };
  const bump = (dir: 1 | -1) => {
    const next = clampTo(roundTo(ctrl.read() + dir * step(), decimals()), min(), max());
    ctrl.sync(next);
  };
  const onText = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "-" || trimmed === ".") return;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;
    ctrl.sync(clampTo(roundTo(parsed, 8), min(), max()));
  };
  const disabled = () => (props.disabled === undefined ? false : Boolean(readReactive(props.disabled)));
  const atMin = () => ctrl.read() <= min();
  const atMax = () => ctrl.read() >= max();
  return (
    <Row
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <ButtonBase
        label="Decrease"
        disabled={props.disabled}
        style={props.buttonStyle}
        onClick={() => {
          if (!disabled()) bump(-1);
        }}
      >
        <Text style={{ noWrap: true }}>-</Text>
      </ButtonBase>
      <Input
        label={props.label}
        value={() => format(ctrl.read())}
        disabled={props.disabled}
        style={props.inputStyle}
        onChange={(e: EventPayload) => onText(e.value === undefined ? "" : String(e.value))}
      />
      <ButtonBase
        label="Increase"
        disabled={props.disabled}
        style={props.buttonStyle}
        onClick={() => {
          if (!disabled()) bump(1);
        }}
      >
        <Text style={{ noWrap: true }}>+</Text>
      </ButtonBase>
    </Row>
  );
}
