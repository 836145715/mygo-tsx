import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleRenderState,
  type HeadlessToggleOption,
} from "../headless/controls/index";
import { mergeStyle } from "../shared/style";
import { raisedTabStyle, trayStyle } from "./choices-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcSegmentedControlProps
  extends Omit<HeadlessToggleGroupProps, "mode" | "orientation"> {}

/** UIArc segmented control: p3/r18 tray with neutral raised active segment. */
export function UIArcSegmentedControl(
  props: UIArcSegmentedControlProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec =>
      trayStyle(t(), reduce(), 3, 2, t().surfaceMuted, {
        align: "center",
      }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec =>
      raisedTabStyle(t(), reduce(), t().foreground, 15, true),
    props.itemStyle as any
  );
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption, _state: HeadlessToggleRenderState) => (
      <Text style={{ fontSize: 14, fontWeight: 500, noWrap: true }}>{item.label}</Text>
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
