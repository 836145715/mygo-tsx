import { Box } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { labelProp } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcStatusDotProps {
  tone?: FeedbackTone;
  size?: "small" | "medium" | "large";
  /** Render a soft halo ring around the dot. */
  halo?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  dotStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** UIArc status dot: small tinted indicator with optional halo and label. */
export function UIArcStatusDot(props: UIArcStatusDotProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tone: FeedbackTone = props.tone || "neutral";
  const size = props.size === "small" ? 6 : props.size === "large" ? 10 : 8;
  const halo = props.halo !== false;
  const style = mergeStyle(
    (): StyleSpec => ({
      w: halo ? size + 8 : size,
      h: halo ? size + 8 : size,
      minW: halo ? size + 8 : size,
      minH: halo ? size + 8 : size,
      align: "center",
      justify: "center",
      shrink: 0,
      radius: 9999,
      bg: halo ? toneColors(t(), tone).bg : "#00000000",
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const dotStyle = mergeStyle(
    (): StyleSpec => ({
      w: size,
      h: size,
      minW: size,
      minH: size,
      radius: 9999,
      bg: toneColors(t(), tone).mark,
      animate: uiarcMotion(reduce()),
    }),
    props.dotStyle
  );
  return (
    <Box
      role={props.label !== undefined ? "status" : undefined}
      label={props.label !== undefined ? labelProp(props, () => "") : undefined}
      accessHidden={props.label === undefined ? true : undefined}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Box style={dotStyle} />
    </Box>
  );
}
