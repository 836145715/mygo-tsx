import type { Reactive } from "@mygo-tsx/core";
import {
  HeadlessTriStateCheckbox,
  type HeadlessTriStateCheckboxProps,
  type HeadlessTriStateControlState,
} from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { checkboxLabel, checkboxMark } from "./checkbox-parts";
import { checkRowStyle } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcTriStateCheckboxProps extends HeadlessTriStateCheckboxProps {
  description?: Reactive<string>;
  markLabel?: string;
}

/** UIArc tri-state checkbox (off / on / mixed) built on HeadlessTriStateCheckbox. */
export function UIArcTriStateCheckbox(
  props: UIArcTriStateCheckboxProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const hasDescription = (): boolean => props.description !== undefined;
  const rowStyle = mergeStyle(
    () => ({
      ...checkRowStyle(),
      align: hasDescription() ? "start" : "center",
    }),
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
            props.markLabel,
            hasDescription()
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

/** Reference CheckboxState name for the tri-state checkbox. */
export const UIArcCheckboxState = UIArcTriStateCheckbox;
export type UIArcCheckboxStateProps = UIArcTriStateCheckboxProps;
