import { Column, Row, ShaderBox, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { propText } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcTextShimmerProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  size?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Shimmer-highlighted text rendered over a native ShaderBox shimmer sweep
 * (GPU/painter-side animation, reduced-motion aware) with a text overlay.
 */
export function UIArcTextShimmer(props: UIArcTextShimmerProps = {}): unknown {
  const { t } = uiarcTheme();
  const text = propText(props, "Shimmering text");
  const size = props.size === undefined ? TypeScale.lg : props.size;
  const style = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fit",
      h: "fit",
      shrink: 0,
      radius: 8,
      overflow: "clip",
      px: 4,
      py: 2,
    }),
    props.style
  );
  return (
    <Column label={props.label} style={style} hidden={props.hidden} key={props.key}>
      <ShaderBox
        preset="shimmer"
        radius={8}
        style={(): StyleSpec => ({
          position: "absolute",
          top: 0,
          left: 0,
          w: "fill",
          h: "fill",
          radius: 8,
        })}
        uniforms={(): any => ({
          speed: 1.2,
          amplitude: 0.35,
          colorA: t().surfaceMuted,
          colorB: t().border,
          highlight: t().accent,
        })}
      />
      <Row>
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: size,
            fontWeight: 600,
            noWrap: true,
            position: "relative",
          })}
        >
          {() => text()}
        </Text>
      </Row>
    </Column>
  );
}
