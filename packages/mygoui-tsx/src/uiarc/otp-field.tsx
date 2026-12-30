import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessOTPField,
  type HeadlessOTPFieldProps,
} from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcInputMotion, uiarcReduce } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcOTPFieldProps extends HeadlessOTPFieldProps {}

/** UIArc one-time-code input: r12 slots, strong rest border, danger invalid. */
export function UIArcOTPField(props: UIArcOTPFieldProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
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
      align: "start",
      direction: "vertical",
    }),
    props.style
  );
  const labelStyle = () => ({
    fg: t().foreground,
    fontSize: TypeScale.sm,
    fontWeight: 500,
    noWrap: true,
  });
  const slotStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const inv = invalid();
      return {
        w: 42,
        minW: 42,
        h: 46,
        minH: 46,
        px: 0,
        py: 0,
        radius: 12,
        borderWidth: 1,
        borderColor: inv ? tk.danger : tk.borderStrong,
        bg: tk.surface,
        fg: tk.foreground,
        fontSize: TypeScale.lg,
        fontWeight: TypeScale.labelWeight,
        fontFeatures: "tnum",
        cursor: "text",
        hover: { borderColor: inv ? tk.danger : tk.foreground },
        focused: { borderColor: inv ? tk.danger : tk.foreground },
        invalid: { borderColor: tk.danger },
        disabled: { opacity: 0.5, bg: tk.surfaceMuted },
        animate: uiarcInputMotion(red),
      };
    },
    props.slotStyle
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
      labelStyle={labelStyle}
      slotStyle={slotStyle}
      errorStyle={errorStyle}
    />
  );
}
