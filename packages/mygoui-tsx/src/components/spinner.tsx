import { Spinner as CoreSpinner } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { activeAppearance } from "../appearance";
import { Palette } from "../theme";
import type { ComponentBaseProps, LooseSize } from "../types";
import { mergeStyle, normalizeSize } from "../utils";

export interface SpinnerProps extends ComponentBaseProps {
  size?: LooseSize;
  /** Accessible progress name; defaults to "Loading". */
  label?: Reactive<string>;
}

/**
 * Spinning progress indicator (14/18/24 DIP). Continuous rotation is a native
 * MyGo Spinner (ui.Spinner) added to mygo-tsx core for this slice; it never
 * runs a JS frame loop and keeps turning under reduced motion like system
 * spinners, whereas mygoui swaps to a static glyph when ReduceMotion is on.
 */
export function Spinner(props: SpinnerProps = {}): unknown {
  const app = activeAppearance;
  const size = normalizeSize(props.size);
  const dim = size === "small" ? 14 : size === "large" ? 24 : 18;
  const label = props.label !== undefined ? props.label : "Loading";
  const baseStyle = (): StyleSpec => {
    const t = Palette(app.dark.get(), app.accent.get());
    return { w: dim, h: dim, fg: t.textMuted, shrink: 0 };
  };
  const style = mergeStyle(baseStyle, props.style);
  return (
    <CoreSpinner
      label={label}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    />
  );
}
