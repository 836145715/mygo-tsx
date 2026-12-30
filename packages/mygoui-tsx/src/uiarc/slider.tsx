import type { StyleSpec } from "@mygo-tsx/core";
import { MotionTokens, TypeScale } from "../theme";
import { HeadlessSlider, type HeadlessSliderProps } from "../headless/index";
import { mergeStyle } from "../shared/style";
import { uiarcTheme } from "./styles";

export interface UIArcSliderProps extends HeadlessSliderProps {}

/** UIArc Slider: 36px focusable control surface, track painted natively by SliderBase. */
export function UIArcSlider(props: UIArcSliderProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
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
        h: orientation === "vertical" ? 180 : 28,
        minH: orientation === "vertical" ? 180 : 28,
        radius: 8,
        direction: "horizontal",
        align: "center",
        justify: "center",
        px: 0,
        py: 0,
        cursor: "pointer",
        focused: { bg: tk.surfaceHover },
        disabled: { opacity: 0.5, cursor: "default" },
        animate: red
          ? { duration: -1, colors: true }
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
      grow: 1,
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
