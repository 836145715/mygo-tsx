import { signal } from "@mygo-tsx/core";
import { HeadlessField, type HeadlessFieldProps } from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { uiarcReduce } from "./controls-helpers";
import type { UIArcFieldState } from "./field-state";
import {
  fieldErrorStyle,
  fieldFaceStyle,
  fieldHelperStyle,
  fieldLabelStyle,
  uiarcInputFaceLocal,
} from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcFieldProps extends HeadlessFieldProps {
  /** Reference bound field state: blur touches and gates the error message. */
  state?: UIArcFieldState<any>;
  /** Opt-in touched/blur gating for validate/error without a FieldState. */
  gate?: boolean;
}

/** UIArc field: 14/Medium label, helper text, input shell and danger error line. */
export function UIArcField(props: UIArcFieldProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const localTouched = signal(false);
  const gated = props.gate === true;
  const touchedReactive =
    props.state !== undefined
      ? () => true
      : props.touched !== undefined
      ? props.touched
      : gated
      ? () => localTouched.get()
      : undefined;
  const style = mergeStyle(
    () => fieldFaceStyle(),
    props.style
  );
  const labelStyle = mergeStyle(
    () => fieldLabelStyle(t()),
    props.labelStyle
  );
  const descriptionStyle = mergeStyle(
    () => fieldHelperStyle(t()),
    props.descriptionStyle
  );
  const controlStyle = mergeStyle(
    () => uiarcInputFaceLocal(t(), uiarcReduce(reduce), false),
    props.controlStyle
  );
  const errorStyle = mergeStyle(
    () => fieldErrorStyle(t()),
    props.errorStyle
  );
  const touch = () => {
    if (props.onTouch) props.onTouch();
    if (props.state !== undefined) props.state.touch();
    if (gated) localTouched.set(true);
  };
  const errorProp =
    props.state !== undefined
      ? () => props.state!.error()
      : props.error;
  const validateProp = props.state !== undefined ? undefined : props.validate;
  return (
    <HeadlessField
      {...props}
      error={errorProp}
      validate={validateProp}
      touched={touchedReactive}
      onTouch={touch}
      style={style}
      labelStyle={labelStyle}
      descriptionStyle={descriptionStyle}
      controlStyle={controlStyle}
      errorStyle={errorStyle}
    />
  );
}
