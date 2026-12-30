import type { Reactive } from "@mygo-tsx/core";
import {
  HeadlessCheckbox,
  type HeadlessCheckboxProps,
  type HeadlessControlState,
} from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { checkboxLabel, checkboxMark } from "./checkbox-parts";
import { checkRowStyle } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcCheckboxProps extends HeadlessCheckboxProps {
  description?: Reactive<string>;
  /** Optional label for the 18px mark (test hooks / labelled indicators). */
  markLabel?: string;
}

/** UIArc Checkbox built on HeadlessCheckbox. */
export function UIArcCheckbox(props: UIArcCheckboxProps = {}): unknown {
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
      : (state: HeadlessControlState) => (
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
    <HeadlessCheckbox
      {...props}
      style={rowStyle}
      children={children}
    />
  );
}
