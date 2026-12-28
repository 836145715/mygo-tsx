import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessNumberField,
  type HeadlessNumberFieldProps,
} from "../headless/inputs/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion } from "./styles";

export interface UIArcNumberFieldProps extends HeadlessNumberFieldProps {}

/** UIArc bounded number field: capsule shell with concentric steppers. */
export function UIArcNumberField(props: UIArcNumberFieldProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fill",
      maxW: 220,
      h: 38,
      minH: 38,
      px: 4,
      gap: 4,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      hover: { borderColor: t().borderStrong },
    }),
    props.style
  );
  const buttonStyle = mergeStyle(
    (): StyleSpec => ({
      w: 28,
      h: 28,
      minW: 28,
      minH: 28,
      px: 0,
      py: 0,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed, scale: reduce() ? 1 : 0.94 },
      disabled: { opacity: 0.4, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.buttonStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      h: 32,
      minH: 32,
      px: 4,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      fontSize: TypeScale.base,
      fontFeatures: "tnum",
      cursor: "text",
    }),
    props.inputStyle
  );
  return (
    <HeadlessNumberField
      {...props}
      style={style}
      buttonStyle={buttonStyle}
      inputStyle={inputStyle}
    />
  );
}
