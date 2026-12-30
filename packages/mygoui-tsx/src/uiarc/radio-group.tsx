import { Box, Show, Text } from "@mygo-tsx/core";
import type { AnimationSpec } from "@mygo-tsx/core";
import { TypeScale } from "../theme";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { uiarcOptionRow, uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcRadioGroupProps extends HeadlessRadioGroupProps {}

function radioMotion(reduce: () => boolean, colors = false): AnimationSpec {
  if (reduce()) {
    return { duration: -1, colors, pose: true, opacity: colors };
  }
  return { spring: uiarcSpring("snappy"), colors, pose: true, ...(colors ? { opacity: true } : {}) };
}

/** UIArc RadioGroup built on HeadlessRadioGroup with 18px Control ring + 7px dot. */
export function UIArcRadioGroup(
  props: UIArcRadioGroupProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const baseStyle = () => {
    const row = uiarcOptionRow(t(), reduce());
    return {
      direction: orientation === "horizontal" ? ("horizontal" as const) : ("vertical" as const),
      align: orientation === "horizontal" ? ("center" as const) : ("start" as const),
      alignSelf: "start" as const,
      gap: 8,
      w: "fit" as const,
      animate: row.animate,
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  const itemStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce()),
    props.itemStyle
  );
  const renderItem =
    props.renderItem ||
    ((item: HeadlessRadioOption, state: HeadlessRadioRenderState) => (
      <>
        <Box
          style={() => {
            const tk = t();
            const on = state.selected();
            return {
              w: 18,
              h: 18,
              radius: 9,
              p: 3,
              align: "center",
              justify: "center",
              shrink: 0,
              borderWidth: 1,
              borderColor: on ? tk.control.on : tk.borderStrong,
              bg: on ? tk.control.on : "#00000000",
              groupHover: { borderColor: on ? tk.control.on : tk.textMuted },
              groupPressed: { scale: reduce() ? 1 : 0.9 },
              disabled: { borderColor: tk.border },
              animate: radioMotion(reduce, true),
            };
          }}
        >
          <Show when={state.selected}>
            <Box
              style={() => ({
                w: 7,
                h: 7,
                radius: 3.5,
                bg: t().control.glyph,
                enter: { scale: 0 },
                exit: { scale: 0 },
                animate: radioMotion(reduce),
              })}
            />
          </Show>
        </Box>
        <Text
          style={() => ({
            fg: state.selected() ? t().foreground : t().textSecondary,
            fontSize: TypeScale.sm,
            noWrap: true,
            animate: { colors: true },
          })}
        >
          {item.label}
        </Text>
      </>
    ));
  const items = props.items || [];
  return (
    <HeadlessRadioGroup
      {...props}
      orientation={orientation}
      items={items}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
