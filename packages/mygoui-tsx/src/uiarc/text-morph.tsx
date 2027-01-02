import { Box, Text, effect, measureText, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcSpring, uiarcTheme } from "./styles";
import type { HeadlessTextMorphProps } from "../headless/motion/index";

export interface UIArcTextMorphProps
  extends Omit<HeadlessTextMorphProps, "style" | "tokenStyle" | "reducedMotion"> {
  reducedMotion?: boolean | (() => boolean);
  style?: StyleSpec | (() => StyleSpec);
  tokenStyle?: StyleSpec | (() => StyleSpec);
}

/**
 * UIArc text morph matching mygoui uiarc.TextMorph: a single no-wrap label
 * morphs shared glyphs through the native ContentTransition{Morph} primitive
 * while its clipped fit-width box springs on Spring.Morph. The incoming label
 * also gets reference headless.FitLabel scaling: it jumps to the outgoing/new
 * width ratio at the leading edge and springs back to 1 while the box animates
 * its width. Reduced motion keeps native fading and snapped layout.
 */
export function UIArcTextMorph(props: UIArcTextMorphProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const value = () => {
    if (props.value !== undefined) return strOf(props.value);
    if (props.text !== undefined) return strOf(props.text);
    return "";
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      overflow: "clip",
      shrink: 0,
      animate: reduce()
        ? { duration: -1, width: true }
        : { spring: uiarcSpring("morph"), width: true },
    }),
    props.style
  );
  const tokenStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: props.size === undefined ? TypeScale.base : props.size,
      fontWeight: props.weight === undefined ? TypeScale.labelWeight : props.weight,
      noWrap: true,
      origin: [0, 0.5],
    }),
    props.tokenStyle
  );
  const measureWidth = (text: string): number => {
    const s = tokenStyle();
    try {
      return measureText(text, {
        style: {
          fontSize: s.fontSize,
          fontWeight: s.fontWeight,
          letterSpacing: s.letterSpacing,
          lineHeight: s.lineHeight,
          fontFeatures: s.fontFeatures,
          noWrap: true,
        },
      }).width;
    } catch (_) {
      return 0;
    }
  };

  // FitLabel: on value change, jump the incoming label to min(1, old/new)
  // width ratio, then let the native Spring.Morph pose track grow it to 1.
  // Both style updates are committed in order in the same event turn via a
  // microtask handoff (no frame/timer loop).
  const scalePhase = signal(false);
  const scaleRatio = signal(1);
  let seenValue: string | null = null;
  let seenWidth = 0;
  effect(() => {
    const next = value();
    const width = measureWidth(next);
    if (seenValue === null) {
      seenValue = next;
      seenWidth = width;
      return;
    }
    if (next === seenValue) return;
    const previousWidth = seenWidth;
    seenValue = next;
    seenWidth = width;
    if (reduce()) {
      scalePhase.set(false);
      scaleRatio.set(1);
      return;
    }
    if (previousWidth > 0 && width > 0) {
      const ratio = Math.min(1, previousWidth / width);
      if (ratio < 1) {
        scaleRatio.set(ratio);
        scalePhase.set(true);
        queueMicrotask(() => {
          scalePhase.set(false);
          scaleRatio.set(1);
        });
        return;
      }
    }
    scalePhase.set(false);
    scaleRatio.set(1);
  });

  const labelStyle = mergeStyle(
    (): StyleSpec => {
      const red = reduce();
      const jump = !red && scalePhase.get();
      return {
        ...tokenStyle(),
        scale: jump ? scaleRatio.get() : 1,
        animate: red
          ? { duration: -1, pose: true }
          : jump
            ? { duration: -1, pose: true }
            : { spring: uiarcSpring("morph"), pose: true },
      };
    }
  );

  return (
    <Box
      role={props.label !== undefined ? "group" : undefined}
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Text
        style={labelStyle}
        contentTransition={{ morph: true, animation: { spring: uiarcSpring("morph") } }}
      >
        {() => value()}
      </Text>
    </Box>
  );
}
