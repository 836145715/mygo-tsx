import { Box, Show, Text } from "@mygo-tsx/core";
import { TypeScale } from "../theme";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { uiarcMotion, uiarcOptionRow } from "./styles";

export interface UIArcRadioGroupProps extends HeadlessRadioGroupProps {}

/** UIArc RadioGroup built on HeadlessRadioGroup with 18px ring + 10px dot. */
export function UIArcRadioGroup(
  props: UIArcRadioGroupProps = {}
): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const orientation = props.orientation || "vertical";
  const baseStyle = () => {
    const row = uiarcOptionRow(t(), reduce());
    return {
      direction: orientation === "horizontal" ? ("horizontal" as const) : ("vertical" as const),
      align: orientation === "horizontal" ? ("center" as const) : ("start" as const),
      alignSelf: "start" as const,
      gap: orientation === "horizontal" ? 4 : 0,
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
          style={() => ({
            w: 18,
            h: 18,
            radius: 9,
            p: 3,
            align: "center",
            justify: "center",
            shrink: 0,
            borderWidth: 1,
            borderColor: state.selected() ? t().accent : t().textMuted,
            animate: uiarcMotion(reduce()),
          })}
        >
          <Show when={() => state.selected()}>
            <Box
              style={() => ({
                w: 10,
                h: 10,
                radius: 5,
                bg: t().accent,
                enter: { scale: 0.5, opacity: 0 },
                exit: { scale: 0.5, opacity: 0 },
                animate: {
                  spring: "snappy",
                  opacity: true,
                  pose: true,
                  exitDuration: reduce() ? 0 : 160,
                  exitEasing: "easeOut",
                },
              })}
            />
          </Show>
        </Box>
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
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
