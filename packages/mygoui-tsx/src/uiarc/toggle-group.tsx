import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleItemStyle,
  type HeadlessToggleOption,
  type HeadlessToggleRenderState,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { mixOklab, Radii } from "../theme";
import { trayStyle, toggleFaceStyle } from "./choices-helpers";
import { uiarcReduce } from "./controls-helpers";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcToggleGroupProps extends HeadlessToggleGroupProps {}

const OUTER_RADIUS = Radii.control - 3;

/** UIArc ToggleGroup: tray with joined per-corner active fills via native Draw. */
export function UIArcToggleGroup(
  props: UIArcToggleGroupProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const list = props.items || [];
  const baseStyle = (): StyleSpec =>
    trayStyle(t(), reduce(), 3, 2, t().surface, {
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
    });
  const style = mergeStyle(baseStyle, props.style);
  const itemFn = (
    state: HeadlessToggleRenderState,
    _item: HeadlessToggleOption,
    index: number
  ): (() => StyleSpec) => {
    return () => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const on = state.checked();
      const isOn = state.isChecked || (() => false);
      const prevOn = on && index > 0 && isOn(String(list[index - 1]?.value ?? ""));
      const nextOn =
        on &&
        index >= 0 &&
        index + 1 < list.length &&
        isOn(String(list[index + 1]?.value ?? ""));
      const tl = prevOn ? 0 : OUTER_RADIUS;
      const tr = nextOn ? 0 : OUTER_RADIUS;
      const br = nextOn ? 0 : OUTER_RADIUS;
      const bl = prevOn ? 0 : OUTER_RADIUS;
      const fill = mixOklab(tk.surface, tk.control.on, tk.dark ? 0.14 : 0.11);
      return {
        ...toggleFaceStyle(tk, red),
        radius: OUTER_RADIUS,
        bg: "#00000000",
        fg: on ? tk.foreground : tk.textSecondary,
        hover: { bg: tk.surfaceMuted, fg: tk.foreground },
        pressed: { fg: tk.foreground },
        checked: {
          radius: [tl, tr, br, bl],
          bg: fill,
          fg: tk.foreground,
        },
        disabled: { opacity: 0.45, cursor: "default" },
        animate: red
          ? { duration: -1, colors: true, shadow: true }
          : { spring: uiarcSpring("snappy"), colors: true, shadow: true },
      };
    };
  };
  const itemStyle: HeadlessToggleItemStyle =
    props.itemStyle !== undefined ? props.itemStyle : itemFn;
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption) =>
      <Text style={{ noWrap: true, shrink: 0 }}>{item.label}</Text>);
  return (
    <HeadlessToggleGroup
      {...props}
      orientation={orientation}
      items={list}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
