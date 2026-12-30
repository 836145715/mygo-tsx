import { Box, Svg, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcIndicatorMotion, uiarcTheme } from "./styles";

export interface UIArcProgressCircleProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  size?: number;
  stroke?: number;
  label?: Reactive<string>;
  format?: (value: number, ratio: number) => string;
  showValue?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function circleRatio(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !(max > min)) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/** Circular progress ring with centered percentage readout. */
export function UIArcProgressCircle(props: UIArcProgressCircleProps): unknown {
  const { t, reduce } = uiarcTheme();
  const size = props.size === undefined ? 72 : props.size;
  const stroke = props.stroke === undefined ? 6 : props.stroke;
  const value = () => Number(readReactive(props.value, 0));
  const min = () => Number(readReactive(props.min, 0));
  const max = () => Number(readReactive(props.max, 1));
  const ratio = () => circleRatio(value(), min(), max());
  const display = () => {
    if (props.format) return props.format(value(), ratio());
    return Math.round(ratio() * 100) + "%";
  };
  const r = () => (size - stroke) / 2;
  const circumference = () => 2 * Math.PI * r();
  const svg = (): string => {
    const tk = t();
    const c = circumference();
    const dash = c * ratio();
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${r()}" fill="none" stroke="${tk.surfaceMuted}" stroke-width="${stroke}"/>` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${r()}" fill="none" stroke="${tk.accent}" stroke-width="${stroke}" ` +
      `stroke-linecap="round" stroke-dasharray="${dash} ${c - dash}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` +
      `</svg>`
    );
  };
  const label = () => strOf(props.label);
  const style = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: size,
      h: size,
      minW: size,
      minH: size,
      align: "center",
      justify: "center",
      shrink: 0,
    }),
    props.style
  );
  return (
    <Box
      role="progressbar"
      label={props.label}
      orientation="horizontal"
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Svg svg={svg} style={() => ({ w: size, h: size, position: "absolute", top: 0, left: 0 })} />
      {props.showValue === false ? null : (
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: size >= 88 ? TypeScale.lg : TypeScale.sm,
            fontWeight: 600,
            fontFeatures: "tnum",
            noWrap: true,
            animate: uiarcIndicatorMotion(reduce()),
          })}
        >
          {() => {
            void label();
            return display();
          }}
        </Text>
      )}
    </Box>
  );
}
