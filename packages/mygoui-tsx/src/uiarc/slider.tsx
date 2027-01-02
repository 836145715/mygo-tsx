import type { StyleSpec } from "@mygo-tsx/core";
import { renderHeadlessSlider, type HeadlessSliderProps } from "../headless/controls/slider";
import { mergeStyle, resolveStyleSpec } from "../shared/style";
import { TypeScale } from "../theme";
import { sliderLook, SLIDER_TOUCH_HEIGHT } from "./slider-look";
import { uiarcTheme } from "./styles";

export { UIArcRangeSlider } from "./range-slider";
export type { UIArcRangeSliderProps } from "./range-slider";

export interface UIArcSliderProps extends HeadlessSliderProps {}

function decimals(n: number): number {
  const [digits, exponent = "0"] = String(n).split("e");
  return Math.max(0, (digits.split(".")[1]?.length ?? 0) - Number(exponent));
}

function snapTo(n: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(n)) return min;
  // Preserve externally supplied out-of-range values (reference slider exposes
  // the controlled reading as-is, e.g. indeterminate progress -1).
  if (n < min || n > max) return n;
  const clamped = n;
  if (!(step > 0)) return clamped;
  const index = (clamped - min) / step;
  if (!Number.isFinite(index)) return clamped;
  let value = min + Math.round(index) * step;
  if (value > max + step * 1e-9) value -= step;
  const precision = Math.max(decimals(min), decimals(step));
  if (precision < 15 && Number.isFinite(value)) value = Number(value.toFixed(precision));
  return Math.max(min, Math.min(max, value));
}

/** UIArc slider with native input, themed thumb lift, and optional label/value. */
export function UIArcSlider(props: UIArcSliderProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const vertical = props.orientation === "vertical";
  const appearance = sliderLook(t, reduce, props.sliderAppearance);
  const showLabel = props.showLabel === true;
  const showValue = props.showValue === true;
  const size = SLIDER_TOUCH_HEIGHT;
  const controlStyle = mergeStyle((): StyleSpec => ({
    ...(vertical ? { w: size, minW: size, minH: 80 } : { h: size, minH: size, minW: 80 }),
    shrink: 0,
    cursor: "pointer",
    disabled: { opacity: 0.5, cursor: "default" },
  }), showLabel || showValue ? props.controlStyle : mergeStyle(() => resolveStyleSpec(props.style), props.controlStyle));
  return renderHeadlessSlider({
    ...props,
    style: showLabel || showValue ? props.style : undefined,
    showLabel,
    showValue,
    sliderAppearance: appearance,
    controlStyle,
    labelStyle: mergeStyle(() => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: 500 }), props.labelStyle),
    valueStyle: mergeStyle(() => ({ fg: t().textMuted, fontSize: TypeScale.sm }), props.valueStyle),
  }, { changePolicy: "local", normalize: snapTo });
}
