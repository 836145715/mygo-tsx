import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessScrubInput,
  type HeadlessScrubInputProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcFieldLabelStyle, uiarcInputFace, uiarcTheme } from "./styles";

export interface UIArcScrubInputProps extends HeadlessScrubInputProps {}

/** UIArc scrub input: compact numeric field with a draggable scrub grip. */
export function UIArcScrubInput(props: UIArcScrubInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcInputFace(t(), reduce(), {
        direction: "horizontal",
        align: "center",
        gap: 4,
        px: 4,
        w: "fill",
        maxW: 240,
      }),
    props.style
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      grow: 1,
      h: 32,
      minH: 32,
      px: 6,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontFeatures: "tnum",
      cursor: "text",
    }),
    props.inputStyle
  );
  const gripStyle = mergeStyle(
    (): StyleSpec => ({
      w: 28,
      h: 28,
      minW: 28,
      minH: 28,
      radius: 8,
      align: "center",
      justify: "center",
      shrink: 0,
      bg: t().surfaceHover,
      fg: t().textSecondary,
      cursor: "move",
      hover: { bg: t().surfacePressed, fg: t().foreground },
      focused: { bg: t().surfacePressed, fg: t().foreground },
      disabled: { opacity: 0.4, cursor: "default" },
      animate: { colors: true },
    }),
    props.gripStyle
  );
  const labelStyle = mergeStyle(
    () => uiarcFieldLabelStyle(t(), { shrink: 0 }),
    props.labelStyle
  );
  return (
    <HeadlessScrubInput
      {...props}
      style={style}
      inputStyle={inputStyle}
      gripStyle={gripStyle}
      labelStyle={labelStyle}
    />
  );
}
