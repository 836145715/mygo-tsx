import { RangeSlider, batch, memo, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, SliderAppearance, SliderInterval, StyleSpec } from "@mygo-tsx/core";
import { boolOf, isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { sliderLook, SLIDER_TOUCH_HEIGHT } from "./slider-look";
import { uiarcTheme } from "./styles";

export interface UIArcRangeSliderProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  low?: Reactive<number>;
  high?: Reactive<number>;
  defaultLow?: number;
  defaultHigh?: number;
  min?: number;
  max?: number;
  step?: number;
  sliderAppearance?: Reactive<SliderAppearance | undefined>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  format?: (value: number) => string;
  onLowChange?: (value: number) => void;
  onHighChange?: (value: number) => void;
  onChange?: (low: number, high: number) => void;
}

function bounded(n: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

/** UIArc range slider with native dragging and a tab stop for each endpoint. */
export function UIArcRangeSlider(props: UIArcRangeSliderProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const min = props.min !== undefined && Number.isFinite(props.min) ? props.min : 0;
  const max = Math.max(min, props.max !== undefined && Number.isFinite(props.max) ? props.max : 100);
  const step = props.step !== undefined && Number.isFinite(props.step) ? Math.max(0, props.step) : 0;
  const local = signal<SliderInterval>([props.defaultLow ?? min, props.defaultHigh ?? max]);
  const value = memo<SliderInterval>(() => {
    const [a, b] = local.get();
    const lo = bounded(readReactive(props.low, a), min, max, min);
    const hi = bounded(readReactive(props.high, b), min, max, max);
    return [Math.min(lo, hi), Math.max(lo, hi)];
  });
  const change = (event: EventPayload<SliderInterval>): void => {
    if (!event.value || boolOf(props.disabled)) return;
    const [low, high] = event.value;
    batch(() => {
      local.set([low, high]);
      if (isSignalLike<number>(props.low)) props.low.set(low);
      if (isSignalLike<number>(props.high)) props.high.set(high);
      props.onLowChange?.(low);
      props.onHighChange?.(high);
      props.onChange?.(low, high);
    });
  };
  const format = (v: number): string => {
    try { return props.format?.(v) ?? String(v); } catch (_) { return String(v); }
  };
  return (
    <RangeSlider
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      min={min}
      max={max}
      step={step}
      value={value}
      valueText={props.format ? () => value().map(format).join(" – ") : undefined}
      style={mergeStyle(() => ({
        w: "fill", h: SLIDER_TOUCH_HEIGHT, minH: SLIDER_TOUCH_HEIGHT, minW: 100, shrink: 0,
        cursor: "pointer", disabled: { opacity: 0.5, cursor: "default" },
      }), props.style)}
      sliderAppearance={sliderLook(t, reduce, props.sliderAppearance)}
      onChange={change}
    />
  );
}
