import { Column, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import type { FeedbackTone } from "./feedback-parts";
import { uiarcTheme } from "./styles";

export interface UIArcAnimatedCounterProps {
  value: Reactive<number>;
  min?: number;
  max?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  noComma?: boolean;
  label?: Reactive<string>;
  caption?: Reactive<string>;
  trend?: "up" | "down" | "flat";
  tone?: FeedbackTone;
  duration?: number;
  style?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function formatCounter(value: number, decimals: number, noComma: boolean): string {
  const safe = Number.isFinite(value) ? value : 0;
  const places = Number.isFinite(decimals) ? Math.max(0, Math.floor(decimals)) : 0;
  const neg = safe < 0;
  const raw = Math.abs(safe).toFixed(places);
  const zero = Number(raw) === 0;
  const [intPart, fracPart] = raw.split(".");
  const grouped = noComma ? intPart : intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg && !zero ? "-" : "") + grouped + (raw.includes(".") ? "." + fracPart : "");
}

/**
 * Animated metric readout matching mygoui uiarc.AnimatedCounter: a bare
 * label/value column whose numeric text interpolates on the native frame
 * clock via contentTransition.numeric, with reference tabular-nums value
 * typography. No JS frame loop runs.
 */
export function UIArcAnimatedCounter(props: UIArcAnimatedCounterProps): unknown {
  const { t } = uiarcTheme();
  const value = () => Number(readReactive(props.value, 0));
  const decimals = Number.isFinite(props.decimals) ? Math.max(0, Math.floor(props.decimals as number)) : 0;
  const prefix = props.prefix || "";
  const suffix = props.suffix || "";
  const grouping = !props.noComma;
  const display = () => prefix + formatCounter(value(), decimals, !grouping) + suffix;
  const labelSource = () => strOf(props.label !== undefined ? props.label : props.caption);
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      gap: 2,
      shrink: 0,
    }),
    props.style
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.xl2,
      fontWeight: TypeScale.headingWeight,
      fontFeatures: "tnum",
      letterSpacing: -0.5,
      noWrap: true,
    }),
    props.textStyle
  );
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      {props.label !== undefined || props.caption !== undefined ? (
        <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.xs })}>
          {() => labelSource()}
        </Text>
      ) : null}
      <Text
        contentTransition={{
          numeric: true,
          format: {
            decimals,
            prefix,
            suffix,
            grouping,
            groupSeparator: ",",
            decimalSeparator: ".",
          },
        }}
        style={valueStyle}
      >
        {() => display()}
      </Text>
    </Column>
  );
}
