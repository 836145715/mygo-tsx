import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../shared/style";
import { alpha, Radii } from "../theme";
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

/** Neutral layout surface: r16 border1 (raised r26 + Raised shadow), no default padding/gap. */
export function UIArcSurface(props: UIArcSurfaceProps = {}): unknown {
  const { t } = uiarcTheme();
  const variant = props.variant || "surface";
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const base: StyleSpec = {
        direction: "vertical",
        w: "fill",
        minW: 0,
        borderWidth: 1,
        radius: variant === "raised" ? Radii.panel : 16,
        borderColor: tk.border,
        bg: tk.surface,
        fg: tk.foreground,
        shrink: 0,
      };
      if (variant === "raised") {
        return { ...base, bg: tk.surfaceRaised, shadow: tk.shadows.raised };
      }
      if (variant === "outline") {
        return { ...base, bg: "#00000000", borderColor: tk.borderStrong };
      }
      if (variant === "muted") {
        return { ...base, bg: tk.surfaceMuted, borderColor: tk.borderSubtle };
      }
      if (variant === "inset") {
        return {
          ...base,
          radius: 12,
          bg: alpha(tk.surfaceMuted, 0.65),
          borderColor: tk.borderSubtle,
        };
      }
      return base;
    },
    props.style
  );
  const merged = mergeStyle(style, () => {
    const out: StyleSpec = {};
    if (props.padding !== undefined) out.p = props.padding;
    if (props.radius !== undefined) out.radius = props.radius;
    return out;
  });
  return (
    <Column
      role="group"
      label={props.label}
      style={merged}
      hidden={props.hidden}
      key={props.key}
    >
      {props.children}
    </Column>
  );
}
