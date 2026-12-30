import { Box } from "@mygo-tsx/core";
import { currentAppearance, themedTokens } from "../appearance";

import type { ComponentBaseProps } from "../types";
import { mergeStyle } from "../shared/style";
import type { StyleSpec } from "@mygo-tsx/core";

export interface SeparatorProps extends ComponentBaseProps {
  orientation?: "horizontal" | "vertical";
}

/**
 * Crisp 1px BorderSubtle divider. Without an explicit orientation it stretches
 * across a Column (horizontal) or down a Row (vertical), matching mygoui's
 * inferred-axis Separator.
 */
export function Separator(props: SeparatorProps = {}): unknown {
  const app = currentAppearance();
  const orientation = props.orientation;
  const baseStyle = (): StyleSpec => {
    const t = themedTokens(app);
    const axis: StyleSpec =
      orientation === "horizontal"
        ? { h: 1 }
        : orientation === "vertical"
        ? { w: 1 }
        : {};
    return {
      ...axis,
      minW: 1,
      minH: 1,
      alignSelf: "stretch",
      shrink: 0,
      bg: t.borderSubtle,
      borderWidth: 0,
    };
  };
  const style = mergeStyle(baseStyle, props.style);
  return (
    <Box
      style={style}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    />
  );
}

export const SeparatorHorizontal = (props: Omit<SeparatorProps, "orientation"> = {}): unknown =>
  Separator({ ...props, orientation: "horizontal" });
export const SeparatorVertical = (props: Omit<SeparatorProps, "orientation"> = {}): unknown =>
  Separator({ ...props, orientation: "vertical" });
