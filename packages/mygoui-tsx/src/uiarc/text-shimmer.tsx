import { Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, propText } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcTextShimmerProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  size?: number;
  weight?: number;
  /** Animate the shimmer sweep (default true); false shows plain Foreground text. */
  active?: Reactive<boolean>;
  /** Sweep period in milliseconds (default 1800). */
  duration?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Native ColorEffect shimmer sweep across text glyphs (reduced motion falls
 * back to static TextSecondary; inactive uses Foreground).
 */
export function UIArcTextShimmer(props: UIArcTextShimmerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const text = propText(props, "Shimmering text");
  const size = props.size === undefined ? TypeScale.sm : props.size;
  const weight = props.weight === undefined ? TypeScale.labelWeight : props.weight;
  const active = (): boolean =>
    props.active === undefined ? true : Boolean(readReactive(props.active, true));
  const duration = props.duration === undefined || props.duration <= 0 ? 1800 : props.duration;
  const style = mergeStyle(
    (): StyleSpec => ({
      fg: active()
        ? reduce()
          ? t().textSecondary
          : t().foreground
        : t().foreground,
      fontSize: size,
      fontWeight: weight,
      noWrap: true,
    }),
    props.style
  );
  return (
    <Text
      label={props.label}
      style={style}
      colorEffect={() =>
        active() && !reduce()
          ? {
              kind: "shimmer" as const,
              active: true,
              duration,
              baseColor: t().textMuted,
              highlightColor: t().foreground,
            }
          : { kind: "shimmer" as const, active: false }
      }
      hidden={props.hidden}
      key={props.key}
    >
      {() => text()}
    </Text>
  );
}
