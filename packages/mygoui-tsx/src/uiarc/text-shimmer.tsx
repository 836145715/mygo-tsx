import { Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { NeutralScale, TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcTextShimmerProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  active?: Reactive<boolean>;
  duration?: number;
  size?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * AI thinking/loading status line matching mygoui uiarc.TextShimmer: the
 * native text ColorEffect shader sweeps muted/foreground tones across the
 * glyphs on a linear phase loop. Inactive text returns to foreground and
 * ReduceMotion drops the effect to secondary ink without JS frame callbacks.
 */
export function UIArcTextShimmer(props: UIArcTextShimmerProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const text = propText(props, "Shimmering text");
  const isActive = () => Boolean(readReactive(props.active, true));
  const duration = () => {
    const d = Number(props.duration);
    return Number.isFinite(d) && d > 0 ? d : 1800;
  };
  const size = props.size === undefined ? TypeScale.sm : props.size;
  const style = mergeStyle(
    (): StyleSpec => {
      const tokens = t();
      const active = isActive();
      return {
        fg: !active ? tokens.foreground : reduce() ? tokens.textSecondary : NeutralScale[0],
        fontSize: size,
        fontWeight: TypeScale.labelWeight,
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
