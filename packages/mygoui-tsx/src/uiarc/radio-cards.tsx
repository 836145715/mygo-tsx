import { Box, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/controls/index";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab, TypeScale, type Tokens } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcRadioCardOption extends HeadlessRadioOption {
  description?: string;
  /** Right-aligned tabular summary/price. */
  meta?: string;
}

export interface UIArcRadioCardsProps
  extends Omit<HeadlessRadioGroupProps, "items" | "renderItem"> {
  items?: UIArcRadioCardOption[];
  renderItem?: HeadlessRadioGroupProps["renderItem"];
}

function cardIndicator(t: () => Tokens, active: () => boolean) {
  return (
    <Box
      style={() => {
        const tk = t();
        const on = active();
        return {
          w: 18,
          h: 18,
          minW: 18,
          minH: 18,
          radius: 9,
          shrink: 0,
          align: "center",
          justify: "center",
          borderWidth: 1.5,
          borderColor: on ? tk.control.on : tk.borderStrong,
          bg: on ? tk.control.on : "#00000000",
          groupHover: { borderColor: on ? tk.control.on : tk.textMuted },
          groupPressed: { scale: 0.9 },
          animate: {
            spring: { duration: 260, bounce: 0 },
            colors: true,
            pose: true,
          },
        };
      }}
    >
      <Box
        style={() => ({
          w: 6,
          h: 6,
          minW: 6,
          minH: 6,
          radius: 3,
          shrink: 0,
          bg: t().control.glyph,
          scale: active() ? 1 : 0,
          animate: {
            spring: { duration: 260, bounce: 0 },
            colors: true,
            pose: true,
          },
        })}
      />
    </Box>
  );
}

/** UIArc radio cards: stacked selectable cards with label + description. */
export function UIArcRadioCards(props: UIArcRadioCardsProps = {}): unknown {
  const { t } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "horizontal" ? "horizontal" : "vertical",
      align: "start",
      gap: 8,
      w: "fill",
      minW: 0,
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
    ((rawItem: HeadlessRadioOption, state: HeadlessRadioRenderState) => {
      const item = rawItem as UIArcRadioCardOption;
      const dis = (): boolean =>
        Boolean(item.disabled) || readReactive<boolean>(props.disabled, false);
      const ink = (): string => (dis() ? t().textMuted : t().foreground);
      return (
        <Row
          style={() => {
            const tk = t();
            const on = state.selected();
            const d = dis();
            return {
              direction: "horizontal",
              align: "center",
              gap: 12,
              w: "fill",
              minW: 0,
              py: 14,
              px: 16,
              radius: 20,
              borderWidth: 1,
              borderColor: on && !d ? tk.control.on : tk.border,
              bg: d
                ? tk.surfaceMuted
                : on
                ? mixOklab(tk.surface, tk.control.on, 0.04)
                : tk.surface,
              fg: d ? tk.textMuted : tk.foreground,
              shadow: on && !d
                ? { inset: true, spread: 1, color: tk.control.on }
                : [],
              hover: { borderColor: d ? tk.border : on ? tk.control.on : tk.borderStrong },
              groupPressed: { bg: d ? tk.surfaceMuted : tk.surfaceMuted },
              disabled: {
                opacity: 1,
                bg: tk.surfaceMuted,
                borderColor: tk.border,
                fg: tk.textMuted,
              },
              animate: {
                spring: { duration: 260, bounce: 0 },
                colors: true,
                shadow: true,
                pose: true,
              },
            };
          }}
        >
          {cardIndicator(t, state.selected)}
          <Box style={{ direction: "vertical", gap: 2, grow: 1, minW: 0, align: "start" }}>
            <Text
              style={() => ({
                fg: ink(),
                fontSize: TypeScale.sm,
                fontWeight: TypeScale.labelWeight,
                noWrap: true,
              })}
            >
              {item.label}
            </Text>
            {item.description ? (
              <Text
                style={() => ({
                  fg: dis() ? t().textMuted : t().textSecondary,
                  fontSize: TypeScale.xs,
                  noWrap: false,
                })}
              >
                {item.description}
              </Text>
            ) : null}
          </Box>
          {item.meta ? (
            <Text
              style={() => ({
                fg: ink(),
                fontSize: TypeScale.sm,
                fontWeight: TypeScale.labelWeight,
                fontFeatures: "tnum",
                noWrap: true,
                shrink: 0,
              })}
            >
              {item.meta}
            </Text>
          ) : null}
        </Row>
      );
    });
  return (
    <HeadlessRadioGroup
      {...props}
      orientation={orientation}
      items={props.items || []}
      style={style}
      itemStyle={itemStyle}
      renderItem={renderItem}
    />
  );
}
