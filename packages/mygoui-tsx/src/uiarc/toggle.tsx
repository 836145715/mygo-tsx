import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { alpha, TypeScale } from "../theme";
import {
  HeadlessToggle,
  HeadlessToggleGroup,
  type HeadlessToggleProps,
  type HeadlessToggleGroupProps,
} from "../headless/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { uiarcMotion, uiarcTrayItemStyle, uiarcTrayStyle } from "./styles";

export interface UIArcToggleProps extends HeadlessToggleProps {}

export interface UIArcToggleGroupProps extends HeadlessToggleGroupProps {}

/** UIArc Toggle: pressed-looking toggle row with checked accent tint. */
export function UIArcToggle(props: UIArcToggleProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const baseStyle = (): StyleSpec => {
    const tk = t();
    const red = reduce();
    return {
      alignSelf: "start",
      w: "fit",
      px: 12,
      py: 7,
      radius: 8,
      borderWidth: 0,
      shrink: 0,
      cursor: "pointer",
      bg: tk.surfaceHover,
      fg: tk.foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      hover: { bg: tk.surfacePressed },
      pressed: { scale: red ? 1 : 0.98 },
      checked: { bg: alpha(tk.accent, 0.22) },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(red),
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const children =
    props.children !== undefined
      ? props.children
      : (
        <Text style={() => ({ fg: t().foreground, noWrap: true })}>
          {() => strOf(props.label)}
        </Text>
      );
  return (
    <HeadlessToggle
      {...props}
      style={style}
      children={children}
    />
  );
}

/** UIArc ToggleGroup: segmented tray with roving focus (HeadlessToggleGroup). */
export function UIArcToggleGroup(
  props: UIArcToggleGroupProps = {}
): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const orientation = props.orientation || "horizontal";
  const baseStyle = (): StyleSpec => {
    const tray = uiarcTrayStyle(t(), reduce());
    return {
      ...tray,
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
    };
  };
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
