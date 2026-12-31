import { Box, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessRadioGroup,
  type HeadlessRadioGroupProps,
  type HeadlessRadioOption,
  type HeadlessRadioRenderState,
} from "../headless/controls/index";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mix, TypeScale, type Tokens } from "../theme";
import { uiarcReduce } from "./controls-helpers";
import { uiarcSpring, uiarcTheme } from "./styles";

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

function cardIndicator(
  t: () => Tokens,
  reduce: () => boolean,
  active: () => boolean
) {
  return (
    <Box
      checked={active}
      style={() => {
        const tk = t();
        const red = uiarcReduce(reduce);
        return {
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: 18,
          h: 18,
          minW: 18,
          minH: 18,
          radius: 9,
          shrink: 0,
          borderWidth: 1.5,
          borderColor: tk.borderStrong,
          bg: "#00000000",
          groupHover: { borderColor: tk.textMuted },
          groupPressed: { scale: red ? 1 : 0.9 },
          disabled: { borderColor: tk.border },
          checked: {
            bg: tk.control.on,
            borderColor: tk.control.on,
          },
          // The indicator state arrives through the JS bridge one frame after
          // the native RadioBase checked state; keep it slightly shorter so
          // the ring and card settle together.
          animate: red
            ? { duration: -1, colors: true, pose: true }
            : { spring: { duration: 200, bounce: 0 }, colors: true, pose: true },
        };
      }}
    >
      <Box
        checked={active}
        style={() => ({
          w: 6,
          h: 6,
          minW: 6,
          minH: 6,
          radius: 3,
          shrink: 0,
          bg: t().control.glyph,
          scale: 0,
          checked: { scale: 1 },
          animate: {
            spring: { duration: 200, bounce: 0 },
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
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "horizontal" ? "horizontal" : "vertical",
      gap: 8,
      minW: 0,
    }),
    props.style
  );
  const itemStyle = (
    _state: HeadlessRadioRenderState,
    _item: HeadlessRadioOption
  ): (() => StyleSpec) => {
    return () => {
      const tk = t();
      const red = uiarcReduce(reduce);
      return {
        direction: "horizontal",
        align: "center",
        shrink: 0,
        gap: 12,
        py: 14,
        px: 16,
        radius: 20,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.surface,
        fg: tk.foreground,
        shadow: [],
        hover: { borderColor: tk.borderStrong },
        pressed: { bg: tk.surfaceMuted },
        checked: {
          borderColor: tk.control.on,
          bg: mix(tk.surface, tk.control.on, 0.04),
          shadow: { inset: true, spread: 1, color: tk.control.on },
        },
        disabled: {
          opacity: 1,
          bg: tk.surfaceMuted,
          borderColor: tk.border,
          fg: tk.textMuted,
        },
        // Hold the native checked face for one frame so it matches the
        // JS-driven indicator transition start.
        animate: red
          ? { duration: -1, colors: true, shadow: true }
          : { spring: uiarcSpring("snappy"), delay: 16, colors: true, shadow: true },
      };
    };
  };
  const renderItem =
    props.renderItem ||
    ((rawItem: HeadlessRadioOption, state: HeadlessRadioRenderState) => {
      const item = rawItem as UIArcRadioCardOption;
      const dis = (): boolean =>
        Boolean(item.disabled) || readReactive<boolean>(props.disabled, false);
      const ink = (): string => (dis() ? t().textMuted : t().foreground);
      return (
        <>
          {cardIndicator(t, reduce, state.selected)}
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
        </>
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
