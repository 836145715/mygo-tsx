import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessOTPField,
  type HeadlessOTPFieldProps,
} from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcOTPFieldProps extends HeadlessOTPFieldProps {}

/** UIArc one-time-code input: native single-editor boxes, strong rest border, danger invalid. */
export function UIArcOTPField(props: UIArcOTPFieldProps = {}): unknown {
  const { t } = uiarcTheme();
  const field = useFieldContext();
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    if (props.error !== undefined && strOf(props.error) !== "") return true;
    return field.invalid();
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      gap: 6,
      direction: "vertical",
    }),
    props.style
  );
  const fieldStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const inv = invalid();
      return {
        gap: 8,
        radius: 12,
        fontSize: TypeScale.lg,
        fontWeight: TypeScale.labelWeight,
        fontFeatures: "tnum",
        borderColor: inv ? tk.danger : tk.borderStrong,
        hover: { borderColor: inv ? tk.danger : tk.foreground },
        invalid: { borderColor: tk.danger },
        focusRing: { color: "#00000000" },
      };
    },
    props.inputStyle ?? props.slotStyle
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
    <HeadlessOTPField
      {...props}
      invalid={invalid}
      style={style}
      inputStyle={fieldStyle}
      errorStyle={errorStyle}
    />
  );
}
