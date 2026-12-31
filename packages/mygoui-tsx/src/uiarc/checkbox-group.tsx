import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { TypeScale } from "../theme";
import {
  HeadlessCheckboxGroup,
  type HeadlessCheckboxGroupProps,
  type HeadlessCheckboxGroupState,
  type HeadlessCheckboxOption,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { checkboxLabel, checkboxMark } from "./checkbox-parts";
import { uiarcTheme } from "./styles";

export interface UIArcCheckboxGroupProps extends HeadlessCheckboxGroupProps {}

/** Reference checkRow without fixed width so rows stretch to the group width. */
function groupCheckRowStyle(): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    shrink: 0,
    gap: 9,
    minH: 28,
    radius: 6,
  };
}

/** UIArc CheckboxGroup: mixed parent + 27px indented checkbox items. */
export function UIArcCheckboxGroup(
  props: UIArcCheckboxGroupProps
): unknown {
  const { t, reduce } = uiarcTheme();
  const groupStyle = mergeStyle(
    () => ({
      direction: "vertical",
      alignSelf: "start",
      gap: 4,
      minW: 0,
    }),
    props.style
  );
  const parentStyle = mergeStyle(() => groupCheckRowStyle(), props.parentStyle);
  const itemStyle = mergeStyle(
    () => ({
      ...groupCheckRowStyle(),
      align: props.items.some((it) => it.description !== undefined && it.description !== "")
        ? "start"
        : "center",
    }),
    props.itemStyle
  );
  const renderParent =
    props.renderParent ||
    ((state: HeadlessCheckboxGroupState) => (
      <>
        {checkboxMark(t, reduce, state.all, state.mixed)}
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: TypeScale.sm,
            fontWeight: TypeScale.bodyWeight,
            noWrap: false,
          })}
        >
          {props.parentLabel || "All"}
        </Text>
      </>
    ));
  const renderItem =
    props.renderItem ||
    ((
      item: HeadlessCheckboxOption,
      state: HeadlessCheckboxGroupState & { checked: () => boolean }
    ) => {
      const description = item.description !== undefined ? () => String(item.description) : undefined;
      return (
        <>
          {checkboxMark(
            t,
            reduce,
            state.checked,
            () => false,
            undefined,
            description !== undefined
          )}
          {checkboxLabel(() => item.label, description, t)}
        </>
      );
    });
  return (
    <HeadlessCheckboxGroup
      {...props}
      style={groupStyle}
      parentStyle={parentStyle}
      itemStyle={itemStyle}
      renderParent={renderParent}
      renderItem={renderItem}
      indent={props.indent === undefined ? 27 : props.indent}
    />
  );
}
