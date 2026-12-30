import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../shared/style";
import { alpha } from "../theme";
import { cardSurfaceStyle } from "./feedback-parts";
import { uiarcTheme } from "./styles";

export interface UIArcSurfaceProps {
  variant?: "surface" | "raised" | "outline" | "muted" | "inset";
  padding?: number;
  radius?: number;
  label?: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Neutral layout surface for grouping content without card header semantics. */
export function UIArcSurface(props: UIArcSurfaceProps = {}): unknown {
  const { t } = uiarcTheme();
  const variant = props.variant || "surface";
  const style = mergeStyle(
    (): StyleSpec => {
      if (variant === "inset") {
        return {
          w: "fill",
          minW: 0,
          p: props.padding === undefined ? 12 : props.padding,
          radius: props.radius === undefined ? 12 : props.radius,
          borderWidth: 1,
          borderColor: t().borderSubtle,
          bg: alpha(t().surfaceMuted, 0.65),
          gap: 8,
        };
      }
      const base = cardSurfaceStyle(t(), variant);
      return {
        ...base,
        p: props.padding === undefined ? 14 : props.padding,
        radius: props.radius === undefined ? base.radius : props.radius,
        gap: 8,
      };
    },
    props.style
  );
  return (
    <Column
      role="group"
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      {props.children}
    </Column>
  );
}
