import { Box, Row, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessRatingInfo {
  value: number;
  hover: number;
}

export interface HeadlessRatingProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  starStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  value?: Reactive<number>;
  defaultValue?: number;
  max?: Reactive<number>;
  allowClear?: boolean;
  readOnly?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: number) => void;
  renderStar?: (
    index: number,
    active: () => boolean,
    info?: () => HeadlessRatingInfo
  ) => unknown;
}

function clampRating(n: number, max: number): number {
  if (!Number.isFinite(n)) return 0;
  const r = Math.round(n);
  if (r < 0) return 0;
  if (r > max) return max;
  return r;
}

/**
 * Slider-semantics star rating: the whole row is one focusable role=slider
 * with a range, and the star cells are plain interactive boxes (matching
 * mygoui v0.6.0 uiarc.Rating, whose stars have no button/checkbox roles).
 */
export function HeadlessRating(props: HeadlessRatingProps = {}): unknown {
  const hover = signal(-1);
  const max = () => {
    const raw = Number(readReactive(props.max, 5));
    return Number.isFinite(raw) ? Math.max(1, Math.min(10, Math.floor(raw))) : 5;
  };
  const ctrl = useValueControl<number>({
    value: props.value,
    defaultValue: clampRating(Number(props.defaultValue ?? 0), max()),
    onChange: props.onChange,
    normalize: (raw) => clampRating(Number(raw), max()),
  });
  const current = () => ctrl.read();
  const isDisabled = () => Boolean(readReactive(props.disabled, false));
  const blocked = () => isDisabled() || Boolean(props.readOnly);
  const choose = (index: number) => {
    if (blocked()) return;
    const next = props.allowClear && current() === index ? 0 : index;
    ctrl.sync(next);
  };
  const stars: number[] = [];
  for (let i = 1; i <= max(); i++) stars.push(i);
  const labelText = () => strOf(props.label || "Rating");
  const setValue = (v: number) => {
    if (blocked()) return;
    ctrl.sync(clampRating(v, max()));
  };
  const onKeyDown = (e: EventPayload): boolean | void => {
    const mods = (e as any).mods;
    if (Array.isArray(mods) && mods.length > 0) return false;
    if (blocked()) return false;
    const key = String((e as any).key || "").toLowerCase();
    if (key === "arrowright" || key === "right" || key === "arrowup" || key === "up") {
      setValue(current() + 1);
      return true;
    }
    if (key === "arrowleft" || key === "left" || key === "arrowdown" || key === "down") {
      setValue(current() - 1);
      return true;
    }
    if (key === "home") {
      setValue(0);
      return true;
    }
    if (key === "end") {
      setValue(max());
      return true;
    }
    return false;
  };
  return (
    <Row
      {...ariaProps(props as Record<string, unknown>)}
      role="slider"
      focusable
      orientation="horizontal"
      range={() => ({ min: 0, max: max(), now: current() })}
      step={1}
      onKeyDown={onKeyDown}
      label={labelText}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
    >
      {stars.map((index) => {
        const active = () => current() >= index;
        const info = () => ({ value: current(), hover: hover.get() });
        return (
          <Box
            key={index}
            style={props.starStyle}
            onPointerEnter={() => {
              if (!isDisabled()) hover.set(index);
            }}
            onPointerLeave={() => {
              if (hover.peek() === index) hover.set(-1);
            }}
            onClick={() => choose(index)}
          >
            {props.renderStar ? (
              props.renderStar(index, active, info)
            ) : (
              <Text style={props.valueStyle}>{() => (active() ? "★" : "☆")}</Text>
            )}
          </Box>
        );
      })}
    </Row>
  );
}
