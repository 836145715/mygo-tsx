import { Box, Svg, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import type { BadgeTone } from "../theme";
import { badgeToneColor } from "./feedback-display";
import { uiarcTheme } from "./styles";

export interface UIArcProgressCircleProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  /** Ring diameter; defaults to 44. */
  size?: number;
  /** Ring stroke width; defaults to 4. */
  stroke?: number;
  label?: Reactive<string>;
  format?: (value: number, ratio: number) => string;
  /** Show the centered tabular-nums percentage; defaults to false. */
  showValue?: boolean;
  tone?: BadgeTone;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function circleRatio(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !(max > min)) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/** Vector ring progress indicator: 44/4 defaults, Border stroke, Control.Fill. */
export function UIArcProgressCircle(props: UIArcProgressCircleProps): unknown {
  const { t } = uiarcTheme();
  const size = props.size === undefined || props.size <= 0 ? 44 : props.size;
  const stroke = props.stroke === undefined || props.stroke <= 0 ? 4 : props.stroke;
  const tone: BadgeTone = props.tone || "neutral";
  const value = () => Number(readReactive(props.value, 0));
  const min = () => Number(readReactive(props.min, 0));
  const max = () => Number(readReactive(props.max, 1));
  const ratio = () => circleRatio(value(), min(), max());
  const display = () => {
    if (props.format) return props.format(value(), ratio());
    const v = value();
    const safe = Number.isFinite(v) ? v : 0;
    return Math.round(Math.max(0, Math.min(1, circleRatio(safe, min(), max()))) * 100) + "%";
  };
  const radius = Math.max(0, Math.min(size, size) / 2 - stroke / 2 - 0.5);
  const circumference = 2 * Math.PI * radius;
  const svg = (): string => {
    const tk = t();
    const frac = ratio();
    const dash = circumference * frac;
    let fill = tk.control.fill;
    if (tone !== "neutral") {
      fill = badgeToneColor(tk, tone);
    } else if (frac >= 1) {
      fill = tk.success;
    }
    const cx = size / 2;
    const cy = size / 2;
    const progress =
      frac > 0
        ? `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${fill}" stroke-width="${stroke}" ` +
          `stroke-linecap="round" stroke-dasharray="${dash} ${circumference - dash}" ` +
          `transform="rotate(-90 ${cx} ${cy})"/>`
        : "";
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${tk.surfaceMuted}" stroke-width="${stroke}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${tk.border}" stroke-width="1"/>` +
      progress +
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
  const fontSize = Math.max(9, size * 0.24);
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
      {props.showValue === true ? (
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize,
            fontWeight: 500,
            fontFeatures: "tnum",
            noWrap: true,
            animate: { colors: true },
          })}
        >
          {() => {
            void label();
            return display();
          }}
        </Text>
      ) : null}
    </Box>
  );
}
