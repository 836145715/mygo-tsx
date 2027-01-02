import { Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { NeutralScale, TypeScale } from "../theme";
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
  const isActive = () => (props.active === undefined ? true : Boolean(readReactive(props.active, true)));
  const duration = () => {
    const d = Number(props.duration);
    return Number.isFinite(d) && d > 0 ? d : 1800;
  };
  const size = props.size === undefined ? TypeScale.sm : props.size;
  const weight = props.weight === undefined ? TypeScale.labelWeight : props.weight;
  const style = mergeStyle(
    (): StyleSpec => {
      const tokens = t();
      const active = isActive();
      return {
        fg: !active ? tokens.foreground : reduce() ? tokens.textSecondary : NeutralScale[0],
        fontSize: size,
        fontWeight: weight,
        noWrap: true,
        colorEffect: {
          kind: "shimmer",
          base: tokens.textMuted,
          highlight: tokens.foreground,
          duration: duration(),
          repeat: "forever",
          active,
          inactiveColor: tokens.foreground,
          reducedColor: tokens.textSecondary,
        },
      };
    },
    props.style
  );
  return (
    <Text label={props.label} style={style} hidden={props.hidden} key={props.key}>
      {() => text()}
    </Text>
  );
}
