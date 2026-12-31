import { effect, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useNumberControl } from "../hooks";
import { readReactive } from "../../shared/reactive";
import { NumberShellView } from "./numeric-shell";

export interface HeadlessNumberFieldProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  buttonStyle?: StyleSpec | (() => StyleSpec);
  prefixStyle?: StyleSpec | (() => StyleSpec);
  suffixStyle?: StyleSpec | (() => StyleSpec);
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
  prefix?: Reactive<string>;
  suffix?: Reactive<string>;
  decrementContent?: unknown;
  incrementContent?: unknown;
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

function stepDecimals(step: number): number {
  const s = String(step);
  const i = s.indexOf(".");
  return i >= 0 ? s.slice(i + 1).length : 0;
}

/**
 * Bounded numeric editor matching headless.NumberField in NumberInputMode:
 * fixed step precision, draft text owned by the mounted editor, plain Up/Down
 * stepping (arrow keys otherwise move the caret), rejected drafts reverted on
 * blur, and keep-focus stepper buttons that clamp to [min, max].
 */
export function HeadlessNumberField(props: HeadlessNumberFieldProps = {}): unknown {
  const minRaw = () => readReactive(props.min, -Infinity as number) as number;
  const maxRaw = () => readReactive(props.max, Infinity as number) as number;
  const step = () => {
    const s = readReactive(props.step, 1) as number;
    return s > 0 && Number.isFinite(s) ? s : 1;
  };
  const decimals = () => {
    if (props.precision !== undefined) return Math.max(0, Math.min(8, props.precision));
    return Math.min(8, stepDecimals(step()));
  };
  const lo = () => {
    const v = minRaw();
    if (!Number.isFinite(v)) return v;
    const p = Math.pow(10, decimals());
    const r = Math.round(v * p) / p;
    return r < v ? Math.ceil(v * p) / p : r;
  };
  const hi = () => {
    const v = maxRaw();
    if (!Number.isFinite(v)) return v;
    const p = Math.pow(10, decimals());
    const r = Math.round(v * p) / p;
    return r > v ? Math.floor(v * p) / p : r;
  };
  const format = (v: number): string => {
    if (props.format) return props.format(v);
    const d = decimals();
    if (d >= 0) return (Number.isFinite(v) ? v : 0).toFixed(d);
    return String(v);
  };
  const ctrl = useNumberControl({
    value: props.value,
    defaultValue: props.defaultValue ?? 0,
    onChange: props.onChange,
  });
  const initial = roundTo(clampTo(ctrl.read(), lo(), hi()), decimals());
  let shown = initial;
  const draft = signal(format(initial));
  let dirty = false;

  const display = (v: number) => {
    shown = v;
    dirty = false;
    draft.set(format(v));
  };
  const fit = (v: number): number => roundTo(clampTo(v, lo(), hi()), decimals());
  const parseText = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const v = Number(trimmed);
    if (!Number.isFinite(v)) return null;
    if (v < lo() || v > hi()) return null;
    return fit(v);
  };
  const onText = (raw: string) => {
    draft.set(raw);
    dirty = true;
    const v = parseText(raw);
    if (v !== null) {
      shown = v;
      if (v !== ctrl.read()) ctrl.sync(v);
    }
  };
  const settle = () => {
    if (!dirty) return;
    if (shown !== ctrl.read()) {
      display(ctrl.read());
      return;
    }
    const current = ctrl.read();
    const parsed = parseText(draft.peek());
    const next = parsed === null ? current : parsed;
    if (next !== current) ctrl.sync(next);
    display(next);
  };
  const bump = (dir: 1 | -1) => {
    if (disabled()) return;
    const next = fit(ctrl.read() + dir * step());
    if (next !== ctrl.read()) ctrl.sync(next);
    display(next);
  };
  effect(() => {
    const v = ctrl.read();
    if (v !== shown) display(v);
  });
  const atMin = (): boolean => {
    const bound = lo();
    return Number.isFinite(bound) && ctrl.read() <= bound;
  };
  const atMax = (): boolean => {
    const bound = hi();
    return Number.isFinite(bound) && ctrl.read() >= bound;
  };
  const disabled = (): boolean =>
    props.disabled === undefined ? false : Boolean(readReactive(props.disabled));
  const hasRange = () => Number.isFinite(lo()) && Number.isFinite(hi());
  const onKeyDown = (e: EventPayload): boolean => {
    const mods = (e as any).mods;
    if (Array.isArray(mods) && mods.length > 0) return false;
    const key = String((e as any).key || "").toLowerCase();
    if (key === "up" || key === "arrowup") {
      bump(1);
      return true;
    }
    if (key === "down" || key === "arrowdown") {
      bump(-1);
      return true;
    }
    if (key === "enter") {
      settle();
    }
    return false;
  };
  const aria = ariaProps(props as Record<string, unknown>);
  const inputProps: Record<string, unknown> = {
    ...aria,
    label: props.label,
    value: () => draft.get(),
    step: step(),
    range: hasRange()
      ? (): { min: number; max: number; now: number } => ({
          min: lo(),
          max: hi(),
          now: ctrl.read(),
        })
      : undefined,
    onChange: (e: EventPayload) => onText(e.value === undefined ? "" : String(e.value)),
    onKeyDown,
    onFocusChange: (e: EventPayload) => {
      if (e.value === false) settle();
    },
  };
  return (
    <NumberShellView
      style={props.style}
      prefix={props.prefix}
      suffix={props.suffix}
      prefixStyle={props.prefixStyle}
      suffixStyle={props.suffixStyle}
      inputProps={inputProps}
      inputStyle={props.inputStyle}
      draft={() => draft.get()}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      decrement={{
        disabled: () => disabled() || atMin(),
        onClick: () => {
          if (!disabled() && !atMin()) bump(-1);
        },
        style: props.buttonStyle,
        content: props.decrementContent,
      }}
      increment={{
        disabled: () => disabled() || atMax(),
        onClick: () => {
          if (!disabled() && !atMax()) bump(1);
        },
        style: props.buttonStyle,
        content: props.incrementContent,
      }}
    />
  );
}

