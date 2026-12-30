import { Box, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/controls/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcRadioCardOption extends HeadlessRadioOption {
  description?: string;
}

export interface UIArcRadioCardsProps
  extends Omit<HeadlessRadioGroupProps, "items" | "renderItem"> {
  items?: UIArcRadioCardOption[];
  renderItem?: HeadlessRadioGroupProps["renderItem"];
}

/** UIArc radio cards: stacked selectable cards with label + description. */
export function UIArcRadioCards(props: UIArcRadioCardsProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      align: "start",
      gap: 8,
      w: "fill",
      minW: 0,
      maxW: 420,
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      h: "fit",
      px: 0,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      shrink: 0,
      alignSelf: "stretch",
      gap: 0,
    }),
    props.itemStyle
  );
  const renderItem =
    props.renderItem ||
    ((item: UIArcRadioCardOption, state: HeadlessRadioRenderState) => (
      <Row
        style={() => ({
          direction: "horizontal",
          align: "start",
          gap: 10,
          w: "fill",
          p: 12,
          radius: 12,
          borderWidth: 1,
          borderColor: state.selected() ? t().accent : t().border,
          bg: state.selected() ? t().accentSubtle : t().surface,
          hover: { borderColor: t().borderStrong },
          animate: uiarcMotion(reduce()),
        })}
      >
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
          <Show when={state.selected}>
            <Box
              style={() => ({
                w: 10,
                h: 10,
                radius: 5,
                bg: t().accent,
              })}
            />
          </Show>
        </Box>
        <Column style={{ grow: 1, minW: 0, gap: 3, align: "start" }}>
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              fontWeight: 600,
              noWrap: true,
            })}
          >
            {item.label}
          </Text>
          {item.description ? (
            <Text
              style={() => ({
                fg: t().textSecondary,
                fontSize: TypeScale.xs,
                lineHeight: 1.45,
                noWrap: false,
              })}
            >
              {item.description}
            </Text>
          ) : null}
        </Column>
      </Row>
    ));
  return (
    <HeadlessRadioGroup
      {...props}
      items={props.items || []}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
