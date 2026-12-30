import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessNumberField,
  type HeadlessNumberFieldProps,
} from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { UIArcIcon } from "./icons";
import {
  numberAffixStyle,
  numberEditorStyle,
  numberShellStyle,
  numberStepButtonStyle,
} from "./numeric-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcNumberFieldProps extends HeadlessNumberFieldProps {
  prefix?: string;
  suffix?: string;
}

/** UIArc bounded number input: 180x44 r18 shell with 34px r13 steppers. */
export function UIArcNumberField(props: UIArcNumberFieldProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    return field.invalid();
  };
  const style = mergeStyle(
    (): StyleSpec =>
      numberShellStyle(t(), reduce(), invalid()),
    props.style
  );
  const buttonStyle = mergeStyle(
    (): StyleSpec =>
      numberStepButtonStyle(t(), reduce()),
    props.buttonStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => numberEditorStyle(t()),
    props.inputStyle
  );
  const prefixStyle = mergeStyle(
    (): StyleSpec => numberAffixStyle(t()),
    props.prefixStyle
  );
  const suffixStyle = mergeStyle(
    (): StyleSpec => numberAffixStyle(t()),
    props.suffixStyle
  );
  return (
    <HeadlessNumberField
      {...props}
      invalid={invalid}
      style={style}
      buttonStyle={buttonStyle}
      inputStyle={inputStyle}
      prefixStyle={prefixStyle}
      suffixStyle={suffixStyle}
      decrementContent={<UIArcIcon name="Minus" size={14} accessHidden />}
      incrementContent={<UIArcIcon name="Plus" size={14} accessHidden />}
    />
  );
}

/** Reference NumberInput name alias. */
export const UIArcNumberInput = UIArcNumberField;
export type UIArcNumberInputProps = UIArcNumberFieldProps;
