import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessOTPField,
  type HeadlessOTPFieldProps,
} from "../headless/inputs/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion } from "./styles";

export interface UIArcOTPFieldProps extends HeadlessOTPFieldProps {}

/** UIArc one-time-code input: bounded square slots with tabular glyphs. */
export function UIArcOTPField(props: UIArcOTPFieldProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8, align: "start" }),
    props.style
  );
  const labelStyle = (): StyleSpec => ({
    fg: t().foreground,
    fontSize: 13,
    fontWeight: TypeScale.labelWeight,
    noWrap: true,
  });
  const slotStyle = mergeStyle(
    (): StyleSpec => ({
      w: 42,
      minW: 42,
      h: 46,
      minH: 46,
      px: 0,
      py: 0,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: 18,
      fontWeight: TypeScale.labelWeight,
      fontFeatures: "tnum",
      cursor: "text",
      hover: { borderColor: t().borderStrong },
      focused: { borderColor: t().foreground },
      disabled: { opacity: 0.5 },
      animate: uiarcMotion(reduce()),
    }),
    props.slotStyle
  );
  return (
    <HeadlessOTPField
      {...props}
      style={style}
      labelStyle={labelStyle}
      slotStyle={slotStyle}
    />
  );
}
