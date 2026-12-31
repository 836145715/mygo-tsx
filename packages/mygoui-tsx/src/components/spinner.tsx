import { Spinner as CoreSpinner, Box, Show, Icon, host } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { currentAppearance, themedTokens } from "../appearance";

import type { ComponentBaseProps, LooseSize } from "../types";
import { mergeStyle, normalizeSize } from "../shared/style";

export interface SpinnerProps extends ComponentBaseProps {
  size?: LooseSize;
  /** Accessible progress name; defaults to "Loading". */
  label?: Reactive<string>;
}

// Static LoaderCircle glyph shown when reduced motion is requested (no JS or
// native clock loop; matches mygoui's ReduceMotion fallback).
const LOADER_CIRCLE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;

/**
 * Spinning progress indicator (14/18/24 DIP). Continuous rotation is a native
 * MyGo Spinner (ui.Spinner) so it never runs a JS frame loop. When the nearest
 * Appearance/ThemeScope requests reduced motion it swaps to a static glyph
 * while keeping the progress role accessible.
 */
export function Spinner(props: SpinnerProps = {}): unknown {
  const app = currentAppearance();
  const size = normalizeSize(props.size);
  const dim = size === "small" ? 14 : size === "large" ? 24 : 18;
  const label = props.label !== undefined ? props.label : "Loading";
  const baseStyle = (): StyleSpec => {
    const t = themedTokens(app);
    return { w: dim, h: dim, fg: t.textMuted, shrink: 0 };
  };
  const style = mergeStyle(baseStyle, props.style);
  const reduce = (): boolean => {
    if (app.reduceMotion.get()) return true;
    try {
      return Boolean(host.window.preferences().get().reduceMotion);
    } catch (_) {
      return false;
    }
  };
  const staticBoxStyle = (): StyleSpec => {
    const t = themedTokens(app);
    return { w: dim, h: dim, align: "center", justify: "center", shrink: 0, fg: t.textMuted };
  };
  const staticIconStyle = (): StyleSpec => {
    const t = themedTokens(app);
    return { w: dim, h: dim, fg: t.textMuted, shrink: 0 };
  };
  return (
    <Show
      when={reduce}
      fallback={
        <CoreSpinner
          label={label}
          style={style}
          disabled={props.disabled}
          hidden={props.hidden}
          key={props.key}
        />
      }
    >
      <Box
        role="progressbar"
        label={label}
        style={staticBoxStyle}
        disabled={props.disabled}
        hidden={props.hidden}
        key={props.key}
      >
        <Icon svg={LOADER_CIRCLE_SVG} accessHidden style={staticIconStyle} />
      </Box>
    </Show>
  );
}
