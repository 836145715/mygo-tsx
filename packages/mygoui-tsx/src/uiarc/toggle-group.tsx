import { Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleItemStyle,
  type HeadlessToggleRenderState,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { mixOklab } from "../theme";
import { trayStyle, toggleFaceStyle } from "./choices-helpers";
import { uiarcControlMotion, uiarcReduce } from "./controls-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcToggleGroupProps extends HeadlessToggleGroupProps {}

/** UIArc ToggleGroup: segmented tray with roving focus (HeadlessToggleGroup). */
export function UIArcToggleGroup(
  props: UIArcToggleGroupProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const baseStyle = (): StyleSpec =>
    trayStyle(t(), reduce(), 3, 2, t().surface, {
      direction: orientation === "vertical" ? "vertical" : "horizontal",
      align: orientation === "vertical" ? "start" : "center",
    });
  const style = mergeStyle(baseStyle, props.style);
  const itemFn = (
    state: HeadlessToggleRenderState,
    _item: unknown,
    _index: number
  ): StyleSpec => {
    const tk = t();
    const red = uiarcReduce(reduce);
    const on = state.checked();
    const isOn = state.isChecked || (() => false);
    const idxCheck = _item as { value?: string };
    const key = String(idxCheck?.value ?? "");
    const findIndex = (): number => {
      const list = props.items || [];
      return list.findIndex((it) => it.value === key);
    };
    const i = findIndex();
    const leftOn = i > 0 && isOn(String((props.items || [])[i - 1]?.value ?? ""));
    const rightOn =
      i >= 0 &&
      i + 1 < (props.items || []).length &&
      isOn(String((props.items || [])[i + 1]?.value ?? ""));
    const fill = mixOklab(tk.surface, tk.control.on, tk.dark ? 0.14 : 0.11);
    // Core style supports one radius only; keep outer corners rounded except
    // when both adjacent siblings are selected (square inner run).
    const radius = on && leftOn && rightOn ? 0 : 15;
    return {
      ...toggleFaceStyle(tk, red),
      radius,
      bg: on ? fill : "#00000000",
      fg: on ? tk.foreground : tk.textSecondary,
      hover: { bg: on ? fill : tk.surfaceMuted, fg: tk.foreground },
      pressed: { fg: tk.foreground },
      checked: {
        radius,
        bg: fill,
        fg: tk.foreground,
      },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcControlMotion(red),
    };
  };
  const itemStyle: HeadlessToggleItemStyle =
    props.itemStyle !== undefined
      ? props.itemStyle
      : itemFn;
  const items = props.items || [];
  const renderItem =
    props.renderItem ||
    ((item: { label: string }) => (
      <Text style={{ noWrap: true, shrink: 0 }}>{item.label}</Text>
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
