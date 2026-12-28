import type { StyleSpec } from "@mygo-tsx/core";
import { MotionTokens, TypeScale } from "../theme";
import { HeadlessSlider, type HeadlessSliderProps } from "../headless/index";
import { mergeStyle, tokensOf } from "../headless/utils";

export interface UIArcSliderProps extends HeadlessSliderProps {}

/** UIArc Slider: 36px focusable control surface, track painted natively by SliderBase. */
export function UIArcSlider(props: UIArcSliderProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const orientation = props.orientation || "horizontal";
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      maxW: 360,
      px: 10,
      gap: 8,
      animate: { colors: true },
    }),
    props.style
  );
  const controlStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = reduce();
      return {
        w: "fill",
        h: orientation === "vertical" ? 180 : 36,
        radius: 8,
        direction: "horizontal",
        align: "center",
        justify: "center",
        px: 0,
        py: 0,
        focused: { bg: tk.surfaceHover },
        animate: red
          ? { duration: 0, colors: true }
          : {
            duration: MotionTokens.duration.fast,
            easing: MotionTokens.ease.standard,
            colors: true,
          },
      };
    },
    props.controlStyle
  );
  const labelStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontWeight: 600,
      noWrap: true,
    }),
    props.labelStyle
  );
  const valueStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.base,
      noWrap: true,
    }),
    props.valueStyle
  );
  return (
    <HeadlessSlider
      {...props}
      style={rootStyle}
      controlStyle={controlStyle}
      labelStyle={labelStyle}
      valueStyle={valueStyle}
    />
  );
}
