import type { Reactive, SliderAppearance } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { alpha, type Tokens } from "../theme";
import { uiarcSpring } from "./styles";

export const SLIDER_TOUCH_HEIGHT = 28;

export function sliderLook(tokens: () => Tokens, reduce: () => boolean, override?: Reactive<SliderAppearance | undefined>): () => SliderAppearance {
  return () => {
    const t = tokens();
    return {
      trackSize: 6,
      thumbSize: 22,
      trackColor: t.control.track,
      fillColor: t.control.fill,
      thumbColor: t.control.thumb,
      thumbBorderWidth: 0,
      thumbShadow: t.control.thumbShadow,
      tickColor: alpha(t.foreground, 0.28),
      activeTickColor: alpha(t.control.glyph, 0.6),
      hoverLift: 1,
      pressedLift: 1.35,
      motion: { spring: uiarcSpring("snappy") },
      ...readReactive(override, undefined),
      ...(reduce() ? { hoverLift: 0, pressedLift: 0, motion: undefined } : {}),
    };
  };
}
