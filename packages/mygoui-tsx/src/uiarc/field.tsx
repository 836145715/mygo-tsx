import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessField, type HeadlessFieldProps } from "../headless/inputs/index";
import { mergeStyle } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcFieldLabelStyle, uiarcInputFace, uiarcTheme } from "./styles";

export interface UIArcFieldProps extends HeadlessFieldProps {}

/** UIArc field: top label, helper text, input shell and danger error line. */
export function UIArcField(props: UIArcFieldProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6 }),
    props.style
  );
  const labelStyle = mergeStyle(() => uiarcFieldLabelStyle(t()), props.labelStyle);
  const descriptionStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      lineHeight: 1.45,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const controlStyle = mergeStyle(
    () => uiarcInputFace(t(), reduce()),
    props.controlStyle
  );
  const errorStyle = mergeStyle(
    () => ({
      fg: t().danger,
      fontSize: TypeScale.xs,
      lineHeight: 1.4,
      noWrap: false,
    }),
    props.errorStyle
  );
  return (
    <HeadlessField
      {...props}
      style={style}
      labelStyle={labelStyle}
      descriptionStyle={descriptionStyle}
      controlStyle={controlStyle}
      errorStyle={errorStyle}
    />
  );
}
