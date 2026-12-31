import { Draw, Text } from "@mygo-tsx/core";
import type { DrawLayer, StyleSpec } from "@mygo-tsx/core";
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
import { uiarcControlMotion, uiarcReduce } from "./controls-helpers";
import { uiarcTheme } from "./styles";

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
    _index: number
  ): (() => StyleSpec) => {
    return () => {
      const tk = t();
      const red = uiarcReduce(reduce);
      return {
        ...toggleFaceStyle(tk, red),
        position: "relative",
        radius: OUTER_RADIUS,
        bg: "#00000000",
        fg: state.checked() ? tk.foreground : tk.textSecondary,
        hover: { bg: tk.surfaceMuted, fg: tk.foreground },
        pressed: { fg: tk.foreground },
        checked: { fg: tk.foreground },
        disabled: { opacity: 0.45, cursor: "default" },
        animate: uiarcControlMotion(red),
      };
    };
  };
  const itemStyle: HeadlessToggleItemStyle =
    props.itemStyle !== undefined ? props.itemStyle : itemFn;
  const renderItem =
    props.renderItem ||
    ((item: HeadlessToggleOption, state: HeadlessToggleRenderState, index?: number) => {
      const idx = typeof index === "number" ? index : list.findIndex((it) => it.value === item.value);
      const drawBg =
        props.itemStyle === undefined ? (
          <Draw
            style={() => ({
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              zIndex: 0,
            })}
            motion={uiarcControlMotion(uiarcReduce(reduce))}
            layers={(): DrawLayer[] => {
              if (!state.checked()) return [];
              const tk = t();
              const isOn = state.isChecked || (() => false);
              const prevOn = idx > 0 && isOn(String(list[idx - 1]?.value ?? ""));
              const nextOn =
                idx >= 0 && idx + 1 < list.length && isOn(String(list[idx + 1]?.value ?? ""));
              let tl = OUTER_RADIUS;
              let tr = OUTER_RADIUS;
              let br = OUTER_RADIUS;
              let bl = OUTER_RADIUS;
              if (prevOn) {
                tl = 0;
                bl = 0;
              }
              if (nextOn) {
                tr = 0;
                br = 0;
              }
              const fill = mixOklab(tk.surface, tk.control.on, tk.dark ? 0.14 : 0.11);
              return [
                {
                  shape: "rect",
                  x: 0,
                  y: 0,
                  w: 1,
                  h: 1,
                  radii: [tl, tr, br, bl],
                  fill,
                },
              ];
            }}
          />
        ) : null;
      const itemRenderer: any = props.renderItem;
      const label =
        itemRenderer &&
        typeof itemRenderer.length === "number" &&
        itemRenderer.length >= 3
          ? itemRenderer(item, state, idx)
          : itemRenderer
          ? itemRenderer(item, state)
          : <Text style={{ noWrap: true, shrink: 0, zIndex: 1 }}>{item.label}</Text>;
      return (
        <>
          {drawBg}
          {label}
        </>
      );
    });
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
