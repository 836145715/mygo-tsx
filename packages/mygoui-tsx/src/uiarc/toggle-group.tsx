import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { uiarcTrayItemStyle, uiarcTrayStyle, uiarcTheme } from "./styles";

export interface UIArcToggleGroupProps extends HeadlessToggleGroupProps {}

/** UIArc ToggleGroup: segmented tray with roving focus (HeadlessToggleGroup). */
export function UIArcToggleGroup(
  props: UIArcToggleGroupProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const baseStyle = (): StyleSpec =>
    uiarcTrayStyle(t(), reduce(), {
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
    });
  const style = mergeStyle(baseStyle, props.style);
  const itemStyle = mergeStyle(() => uiarcTrayItemStyle(t(), reduce()), props.itemStyle);
  const items = props.items || [];
  const renderItem =
    props.renderItem ||
    ((item: { label: string }) => (
      <Text style={() => ({ fg: t().foreground, noWrap: true })}>
        {item.label}
      </Text>
    ));
  return (
    <HeadlessToggleGroup
      {...props}
      orientation={orientation}
      items={items}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
