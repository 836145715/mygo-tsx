import type { Reactive } from "@mygo-tsx/core";
import {
  HeadlessTriStateCheckbox,
  type HeadlessTriStateCheckboxProps,
  type HeadlessTriStateControlState,
} from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { checkboxLabel, checkboxMark } from "./checkbox-parts";
import { uiarcOptionRow, uiarcTheme } from "./styles";

export interface UIArcTriStateCheckboxProps extends HeadlessTriStateCheckboxProps {
  description?: Reactive<string>;
  markLabel?: string;
}

/** UIArc tri-state checkbox (off / on / mixed) built on HeadlessTriStateCheckbox. */
export function UIArcTriStateCheckbox(
  props: UIArcTriStateCheckboxProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const rowStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce()),
    props.style
  );
  const label = () => strOf(props.label);
  const description =
    props.description !== undefined
      ? () => strOf(props.description)
      : undefined;
  const children =
    props.children !== undefined
      ? props.children
      : (state: HeadlessTriStateControlState) => (
        <>
          {checkboxMark(
            t,
            reduce,
            state.checked,
            state.mixed,
            props.markLabel
          )}
          {checkboxLabel(label, description, t)}
        </>
      );
  return (
    <HeadlessTriStateCheckbox
      {...props}
      style={rowStyle}
      children={children}
    />
  );
}
