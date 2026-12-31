import { Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessToggleGroup,
  type HeadlessToggleGroupProps,
  type HeadlessToggleRenderState,
  type HeadlessToggleOption,
} from "../headless/controls/index";
import { isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { raisedTabStyle, trayStyle } from "./choices-helpers";
import { createSlidingIndicator } from "./sliding-indicator";
import { uiarcTheme } from "./styles";

export interface UIArcSegmentedControlProps
  extends Omit<HeadlessToggleGroupProps, "mode" | "orientation"> {}

/** UIArc segmented control: p3/r18 tray with measured neutral raised indicator. */
export function UIArcSegmentedControl(
  props: UIArcSegmentedControlProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const items = props.items || [];
  const initial =
    props.defaultValue !== undefined
      ? String(props.defaultValue)
      : props.defaultModeValue !== undefined
      ? String(props.defaultModeValue)
      : "";
  const local = signal(initial);
  const valueNow = (): string =>
    props.value !== undefined
      ? String(readReactive(props.value, ""))
      : local.get();
  const activeIndex = (): number => {
    const list = props.items || [];
    if (list.length === 0) return -1;
    const current = valueNow();
    const idx = list.findIndex((it) => it.value === current);
    return idx >= 0 ? idx : 0;
  };
  const indicator = createSlidingIndicator({
    kind: "raised",
    activeIndex,
    count: () => (props.items || []).length,
    radius: 15,
  });
  const style = mergeStyle(
    (): StyleSpec =>
      trayStyle(t(), reduce(), 3, 2, t().surfaceMuted, {
        align: "center",
        position: "relative",
      }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      ...raisedTabStyle(t(), reduce(), t().foreground, 15, true),
      position: "relative",
    }),
    props.itemStyle as any
  );
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption, _state: HeadlessToggleRenderState) => (
      <Text style={{ fontSize: 14, fontWeight: 500, noWrap: true, zIndex: 1 }}>
        {item.label}
      </Text>
    ));
  return (
    <HeadlessToggleGroup
      {...props}
      mode="single"
      orientation="horizontal"
      items={items}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
      value={props.value !== undefined ? props.value : local}
      leading={indicator.node}
      rootRef={indicator.listRef}
      itemRef={(_item, index) => indicator.itemRef(index)}
      onChange={(value) => {
        const next = String(value);
        if (props.value === undefined) {
          local.set(next);
          if (props.onChange) props.onChange(next);
          return;
        }
        if (props.onChange) {
          props.onChange(next);
          return;
        }
        if (isSignalLike<string>(props.value)) (props.value as any).set(next);
      }}
    />
  );
}
