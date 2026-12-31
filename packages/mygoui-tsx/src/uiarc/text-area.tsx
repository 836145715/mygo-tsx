import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessInput, type HeadlessInputProps } from "../headless/inputs/index";
import { useFieldContext } from "../shared/field-context";
import { boolOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcReduce } from "./controls-helpers";
import { uiarcTextAreaFace } from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcTextAreaProps extends HeadlessInputProps {}

/** UIArc text area: 110px min-height native multiline editor (padding 12). */
export function UIArcTextArea(props: UIArcTextAreaProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const field = useFieldContext();
  const invalid = (): boolean => {
    if (props.invalid !== undefined) return boolOf(props.invalid);
    return field.invalid();
  };
  const style = mergeStyle(
    (): StyleSpec => uiarcTextAreaFace(t(), uiarcReduce(reduce), invalid()),
    props.style
  );
  return (
    <HeadlessInput
      {...props}
      invalid={invalid}
      multiline={props.multiline === undefined ? true : props.multiline}
      rows={props.rows === undefined ? 3 : props.rows}
      maxRows={props.maxRows === undefined ? 8 : props.maxRows}
      style={style}
      onFocusChange={(e) => {
        if (e.value === false) field.touch();
        if (props.onFocusChange) props.onFocusChange(e);
      }}
    />
  );
}
