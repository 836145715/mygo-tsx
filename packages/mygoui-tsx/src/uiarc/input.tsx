import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessInput, type HeadlessInputProps } from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcInputFaceLocal, uiarcTextAreaFace } from "./inputs-helpers";
import { uiarcReduce } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcInputProps extends HeadlessInputProps {}

/** UIArc single-line / multiline input face built on HeadlessInput. */
export function UIArcInput(props: UIArcInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const multiline = (): boolean => props.multiline !== undefined && boolOf(props.multiline);
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    return field.invalid();
  };
  const style = mergeStyle(
    (): StyleSpec => {
      const red = uiarcReduce(reduce);
      const inv = invalid();
      return multiline()
        ? uiarcTextAreaFace(t(), red, inv)
        : uiarcInputFaceLocal(t(), red, inv);
    },
    props.style
  );
  return (
    <HeadlessInput
      {...props}
      invalid={invalid}
      style={style}
      onFocusChange={(e) => {
        if (e.value === false) field.touch();
        if (props.onFocusChange) props.onFocusChange(e);
      }}
    />
  );
}
