import { Text } from "@mygo-tsx/core";
import { TypeScale } from "../theme";
import {
  HeadlessCheckboxGroup,
  type HeadlessCheckboxGroupProps,
  type HeadlessCheckboxGroupState,
  type HeadlessCheckboxOption,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { checkboxMark } from "./checkbox-parts";
import { uiarcOptionRow, uiarcTheme } from "./styles";

export interface UIArcCheckboxGroupProps extends HeadlessCheckboxGroupProps {}

/** UIArc CheckboxGroup: mixed parent + indented checkbox items. */
export function UIArcCheckboxGroup(
  props: UIArcCheckboxGroupProps
): unknown {
  const { t, reduce } = uiarcTheme();
  const parentStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce()),
    props.parentStyle
  );
  const itemStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce(), { p: 7, px: 9, alignSelf: "start" }),
    props.itemStyle
  );
  const renderParent =
    props.renderParent ||
    ((state: HeadlessCheckboxGroupState) => (
      <>
        {checkboxMark(t, reduce, state.all, state.mixed)}
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
          {props.parentLabel || "All"}
        </Text>
      </>
    ));
  const renderItem =
    props.renderItem ||
    ((
      item: HeadlessCheckboxOption,
      state: HeadlessCheckboxGroupState & { checked: () => boolean }
    ) => (
      <>
        {checkboxMark(t, reduce, state.checked, () => false)}
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
          {item.label}
        </Text>
      </>
    ));
  return (
    <HeadlessCheckboxGroup
      {...props}
      style={props.style}
      parentStyle={parentStyle}
      itemStyle={itemStyle}
      renderParent={renderParent}
      renderItem={renderItem}
      indent={props.indent === undefined ? 18 : props.indent}
    />
  );
}
