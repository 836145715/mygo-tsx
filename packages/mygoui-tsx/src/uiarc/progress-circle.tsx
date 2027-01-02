import { Draw, Text } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import type { BadgeTone } from "../theme";
import { badgeToneColor } from "./feedback-display";
import { uiarcSpring, uiarcTheme } from "./styles";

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

/**
 * Vector ring progress indicator drawn through native Draw with a smooth
 * spring on the arc sweep: 44/4 defaults, SurfaceMuted track + Border ring,
 * Control.Fill (Success at 100% or tone color), optional centered percentage.
 */
export function UIArcProgressCircle(props: UIArcProgressCircleProps): unknown {
  const { t, reduce } = uiarcTheme();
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
  const rad = Math.max(0, Math.min(size, size) / 2 - stroke / 2 - 0.5);
  const ringR = (rad + stroke / 2) / size;
  const thickness = stroke / size;
  const borderR = (rad + 0.5) / size;
  const borderThickness = 1 / size;
  const layers = (): DrawLayer[] => {
    const tk = t();
    const frac = ratio();
    let fill = tk.control.fill;
    if (tone !== "neutral") {
      fill = badgeToneColor(tk, tone);
    } else if (frac >= 1) {
      fill = tk.success;
    }
    const out: DrawLayer[] = [
      {
        shape: "ring",
        cx: 0.5,
        cy: 0.5,
        r: ringR,
        thickness,
        fill: tk.surfaceMuted,
      },
      {
        shape: "ring",
        cx: 0.5,
        cy: 0.5,
        r: borderR,
        thickness: borderThickness,
        fill: tk.border,
      },
    ];
    if (frac > 0) {
      out.push({
        shape: "ring",
        cx: 0.5,
        cy: 0.5,
        r: ringR,
        thickness,
        startAngle: 0,
        endAngle: frac * 360,
        fill,
      });
    }
    return out;
  };
  const range = () => {
    const v = value();
    const safe = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    return { min: 0, max: 1, now: safe };
  };
  const label = () => strOf(props.label);
  const style = mergeStyle(
    (): StyleSpec => ({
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
    <Draw
      role="progressbar"
      label={props.label}
      orientation="horizontal"
      style={style}
      layers={layers}
      range={range}
      motion={
        reduce()
          ? undefined
          : { spring: uiarcSpring("smooth"), colors: true }
      }
      hidden={props.hidden}
      key={props.key}
    >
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
    </Draw>
  );
}
