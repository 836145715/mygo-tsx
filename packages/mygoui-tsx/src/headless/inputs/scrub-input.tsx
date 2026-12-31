import { Box, Input, Row, Text, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import type { AriaProps } from "../../shared/aria";
import { useNumberControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessScrubInputProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  inputStyle?: StyleSpec | (() => StyleSpec);
  gripStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  unitStyle?: StyleSpec | (() => StyleSpec);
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

function stepDecimals(step: number): number {
  const s = String(step);
  const i = s.indexOf(".");
  return i >= 0 ? s.slice(i + 1).length : 0;
}

/**
 * Numeric scrub field matching mygoui v0.6.0 headless.ScrubInput:
 * the root is a plain unnamed group, the drag grip is a non-focusable
 * labelled group (native Scrub semantics, 2 DIPs per step, no focus ring),
 * and the text editor is the focusable role=textfield control carrying the
 * label, range and step; the editor's plain Up/Down keys step the value.
 */
export function HeadlessScrubInput(props: HeadlessScrubInputProps = {}): unknown {
  const minRaw = () => readReactive(props.min, -Infinity as number) as number;
  const maxRaw = () => readReactive(props.max, Infinity as number) as number;
  const step = () => {
    const s = readReactive(props.step, 1) as number;
    return Number.isFinite(s) && s > 0 ? s : 1;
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
    if (v !== clampTo(v, lo(), hi())) return null;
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
  effect(() => {
    const v = ctrl.read();
    if (v !== shown) display(v);
  });
  const isDisabled = (): boolean =>
    props.disabled === undefined ? false : Boolean(readReactive(props.disabled));
  const bump = (dir: 1 | -1) => {
    if (isDisabled()) return;
    const next = fit(ctrl.read() + dir * step());
    if (next !== ctrl.read()) ctrl.sync(next);
    display(next);
  };
  const onKeyDown = (e: EventPayload): boolean | void => {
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
      return false;
    }
    return false;
  };

  // Native Element.Scrub semantics: 2 DIPs per step (Alt x10 finer,
  // Shift x10 steps), press/release track scrubbing, cancel rolls back.
  let pressed = false;
  let lastX = 0;
  let from = 0;
  let steps = 0;
  const onScrubPointer = (e: EventPayload) => {
    if (isDisabled()) return;
    const kind = String((e as any).kind || "");
    if (kind === "press") {
      const button = (e as any).button;
      if (button !== undefined && Number(button) !== 0) return;
      pressed = true;
      steps = 0;
      lastX = Number((e as any).windowX) || 0;
      from = ctrl.read();
      if (props.onScrubbingChange) props.onScrubbingChange(true);
      return;
    }
    if (kind === "move") {
      if (!pressed) return;
      const x = Number((e as any).windowX) || 0;
      let d = x - lastX;
      lastX = x;
      const mods: string[] = Array.isArray((e as any).mods) ? (e as any).mods : [];
      if (mods.includes("alt")) d = d / 10;
      let by = step();
      if (mods.includes("shift")) by *= 10;
      steps += d / 2;
      const n = Math.trunc(steps);
      if (n === 0) return;
      steps -= n;
      const next = fit(ctrl.read() + n * by);
      if (next !== ctrl.read()) ctrl.sync(next);
      display(next);
      return;
    }
    if (kind === "release") {
      if (!pressed) return;
      pressed = false;
      if (props.onScrubbingChange) props.onScrubbingChange(false);
      return;
    }
    if (kind === "cancel") {
      if (!pressed) return;
      pressed = false;
      const next = fit(from);
      if (next !== ctrl.read()) ctrl.sync(next);
      display(next);
      if (props.onScrubbingChange) props.onScrubbingChange(false);
    }
  };
  const label = () => strOf(props.label);
  const gripLabel = () => strOf(props.gripLabel || (label() ? "Adjust " + label() : "Scrub value"));
  const hasRange = () =>
    Number.isFinite(minRaw()) && Number.isFinite(maxRaw()) && lo() <= hi();
  return (
    <Row
      role="group"
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
    >
      {props.overlay}
      <Box
        role="group"
        label={gripLabel}
        style={props.gripStyle}
        onPointer={onScrubPointer}
      >
        {props.handle !== undefined ? (
          props.handle
        ) : (
          <Text style={{ noWrap: true }}>↔</Text>
        )}
      </Box>
      <Input
        label={label()}
        value={() => draft.get()}
        step={step()}
        range={
          hasRange()
            ? (): { min: number; max: number; now: number } => ({
                min: lo(),
                max: hi(),
                now: ctrl.read(),
              })
            : undefined
        }
        style={props.inputStyle}
        onChange={(e: EventPayload) => onText(e.value === undefined ? "" : String(e.value))}
        onKeyDown={onKeyDown}
        onFocusChange={(e: EventPayload) => {
          if (e.value === false) settle();
        }}
      />
      {props.unit ? (
        <Text style={props.unitStyle || { noWrap: true, shrink: 0 }}>{props.unit}</Text>
      ) : null}
    </Row>
  );
}
