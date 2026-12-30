import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleRenderState,
  type HeadlessToggleOption,
} from "../headless/controls/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcTrayItemStyle, uiarcTrayStyle, uiarcTheme } from "./styles";

export interface UIArcSegmentedControlProps
  extends Omit<HeadlessToggleGroupProps, "mode" | "orientation"> {}

/** UIArc segmented control: single-choice pill tray over HeadlessToggleGroup. */
export function UIArcSegmentedControl(
  props: UIArcSegmentedControlProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcTrayStyle(t(), reduce(), {
        align: "center",
        p: 3,
        gap: 3,
        radius: 12,
        bg: t().surfaceHover,
      }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec =>
      uiarcTrayItemStyle(t(), reduce(), {
        radius: 9,
        px: 12,
        py: 6,
        checked: { bg: t().accent },
      }),
    props.itemStyle
  );
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption, state: HeadlessToggleRenderState) => (
      <Text
        style={() => ({
          fg: state.checked() ? t().accentForeground : t().foreground,
          fontSize: TypeScale.sm,
          fontWeight: TypeScale.labelWeight,
          noWrap: true,
          animate: uiarcMotion(reduce()),
        })}
      >
        {item.label}
      </Text>
    ));
  const items = props.items || [];
  return (
    <HeadlessToggleGroup
      {...props}
      mode="single"
      orientation="horizontal"
      items={items}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
