import { Box, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { mixOklab, TypeScale, type Tokens } from "../theme";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioItemStyle,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/index";
import { mergeStyle } from "../shared/style";
import { radioDotStyle } from "./choices-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcRadioOption extends HeadlessRadioOption {
  description?: string;
  meta?: string;
}

export interface UIArcRadioGroupProps extends HeadlessRadioGroupProps {
  bordered?: boolean;
  items?: UIArcRadioOption[];
  renderItem?: HeadlessRadioGroupProps["renderItem"];
}

function indicator(t: () => Tokens, reduce: () => boolean, active: () => boolean) {
  const on = () => active();
  return (
    <Box
      style={() => {
        const tk = t();
        const red = reduce();
        const isOn = active();
        return {
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: 18,
          h: 18,
          minW: 18,
          minH: 18,
          shrink: 0,
          radius: 9,
          borderWidth: 1,
          borderColor: isOn ? tk.control.on : tk.borderStrong,
          bg: isOn ? tk.control.on : "#00000000",
          groupHover: { borderColor: isOn ? tk.control.on : tk.textMuted },
          disabled: { borderColor: tk.border },
          groupPressed: { scale: red ? 1 : 0.9 },
          animate: {
            spring: { duration: 260, bounce: 0 },
            colors: true,
            pose: true,
          },
        };
      }}
    >
      <Box style={() => radioDotStyle(t(), reduce(), on())} />
    </Box>
  );
}

function choiceText(
  t: () => Tokens,
  item: UIArcRadioOption,
  selected: () => boolean
) {
  const labelColor = () => (selected() ? t().foreground : t().textSecondary);
  if (item.description !== undefined && item.description !== "") {
    return (
      <Box style={{ direction: "vertical", gap: 2, minW: 0, grow: 1, align: "start" }}>
        <Text
          style={() => ({
            fg: labelColor(),
            groupHover: { fg: t().foreground },
            fontSize: TypeScale.sm,
            fontWeight: TypeScale.labelWeight,
            noWrap: false,
          })}
        >
          {item.label}
        </Text>
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: TypeScale.xs,
            noWrap: false,
          })}
        >
          {item.description}
        </Text>
      </Box>
    );
  }
  const label = (
    <Text
      style={() => ({
        fg: labelColor(),
        groupHover: { fg: t().foreground },
        fontSize: TypeScale.sm,
        noWrap: true,
      })}
    >
      {item.label}
    </Text>
  );
  if (item.meta !== undefined && item.meta !== "") {
    return (
      <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
        {label}
        <Box style={{ grow: 1 }} />
        <Text
          style={() => ({
            fg: labelColor(),
            groupHover: { fg: t().foreground },
            fontSize: TypeScale.sm,
            fontWeight: TypeScale.labelWeight,
            fontFeatures: "tnum",
            noWrap: true,
            shrink: 0,
          })}
        >
          {item.meta}
        </Text>
      </Row>
    );
  }
  return label;
}

/** UIArc RadioGroup built on HeadlessRadioGroup with 18px Control ring + 7px dot. */
export function UIArcRadioGroup(
  props: UIArcRadioGroupProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const bordered = Boolean(props.bordered);
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "horizontal" ? "horizontal" : "vertical",
    ...(orientation === "horizontal" ? { align: "center" } : {}),
    alignSelf: "start",
    gap: 8,
    w: "fit",
  });
  const style = mergeStyle(baseStyle, props.style);
  const baseItemStyle = (): StyleSpec =>
    bordered
      ? {
          w: "fill",
          h: "fit",
          p: 0,
          borderWidth: 0,
          bg: "#00000000",
          shrink: 0,
          alignSelf: "start",
        }
      : {
          // Reference checkRow without width/alignSelf: rows stretch to the
          // group's widest label in the default vertical stack.
          direction: "horizontal",
          align: "center",
          shrink: 0,
          gap: 9,
          minH: 28,
          radius: 6,
        };
  const itemOverride = props.itemStyle;
  const itemStyle: HeadlessRadioItemStyle =
    typeof itemOverride === "function" && (itemOverride as any).length >= 2
      ? (state, item) =>
          mergeStyle(
            baseItemStyle,
            (itemOverride as any)(state, item)
          )
      : mergeStyle(
          baseItemStyle,
          itemOverride as StyleSpec | (() => StyleSpec) | undefined
        );
  const renderItem =
    props.renderItem ||
    ((rawItem: HeadlessRadioOption, state: HeadlessRadioRenderState) => {
      const item = rawItem as UIArcRadioOption;
      if (!bordered) {
        return (
          <>
            {indicator(t, reduce, state.selected)}
            {choiceText(t, item, state.selected)}
          </>
        );
      }
      return (
        <Row
          style={() => {
            const tk = t();
            const on = state.selected();
            return {
              direction: "horizontal",
              align: "center",
              w: "fill",
              minW: 0,
              py: 12,
              px: 12,
              gap: 12,
              radius: 18,
              borderWidth: 1,
              borderColor: on ? tk.control.on : tk.border,
              bg: on ? mixOklab(tk.surface, tk.control.on, 0.05) : tk.surface,
              fg: on ? tk.foreground : tk.textSecondary,
              hover: {
                bg: on ? mixOklab(tk.surface, tk.control.on, 0.05) : tk.surfaceMuted,
                fg: tk.foreground,
              },
              groupPressed: { bg: tk.surfaceMuted },
              animate: {
                spring: { duration: 260, bounce: 0 },
                colors: true,
                shadow: true,
                pose: true,
              },
            };
          }}
        >
          {indicator(t, reduce, state.selected)}
          {choiceText(t, item, state.selected)}
        </Row>
      );
    });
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
