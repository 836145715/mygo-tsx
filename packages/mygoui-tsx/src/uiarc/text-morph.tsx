import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessTextMorph,
  type HeadlessTextMorphProps,
} from "../headless/motion/index";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcTextMorphProps
  extends Omit<HeadlessTextMorphProps, "style" | "tokenStyle" | "reducedMotion"> {
  reducedMotion?: boolean | (() => boolean);
  style?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
}

/**
 * UIArc text morph: token-based crossfade/progress morph using declarative
 * enter/exit/animate transitions. Shared-glyph morphing is deferred until a
 * native content-transition primitive is exposed (G24).
 */
export function UIArcTextMorph(props: UIArcTextMorphProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      gap: 0,
    }),
    props.style
  );
  const tokenStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: props.size === undefined ? TypeScale.xl : props.size,
      fontWeight: props.weight === undefined ? 600 : props.weight,
      letterSpacing: -0.4,
      lineHeight: 1.25,
      noWrap: true,
    }),
    props.tokenStyle
  );
  const reducedMotion =
    props.reducedMotion !== undefined ? props.reducedMotion : () => reduce();
  return (
    <HeadlessTextMorph
      {...props}
      stagger={props.stagger === undefined ? MotionTokens.stagger.word : props.stagger}
      duration={props.duration === undefined ? MotionTokens.duration.standard : props.duration}
      reducedMotion={reducedMotion}
      style={style}
      tokenStyle={tokenStyle}
    />
  );
}
