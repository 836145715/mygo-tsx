import { Box, Column, Grid, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcAnimatedCounterProps {
  value: Reactive<number>;
  min?: number;
  max?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label?: Reactive<string>;
  caption?: Reactive<string>;
  trend?: "up" | "down" | "flat";
  tone?: FeedbackTone;
  duration?: number;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function formatCounter(value: number, decimals: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (decimals > 0) return safe.toFixed(decimals);
  const rounded = Math.round(safe);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Animated metric readout: the value text updates reactively and the
 * progress rail / value scale transition with declarative MyGo animate (native
 * interpolation, no JS frame loop).
 */
export function UIArcAnimatedCounter(props: UIArcAnimatedCounterProps): unknown {
  const { t, reduce } = uiarcTheme();
  const value = () => Number(readReactive(props.value, 0));
  const min = () => Number(readReactive(props.min, 0));
  const max = () => Number(readReactive(props.max, 100));
  const ratio = () => {
    const span = max() - min();
    if (!(span > 0)) return 0;
    return Math.max(0, Math.min(1, (value() - min()) / span));
  };
  const display = () => (props.prefix || "") + formatCounter(value(), props.decimals || 0) + (props.suffix || "");
  const tone: FeedbackTone = props.tone || "accent";
  const duration = reduce() ? -1 : props.duration === undefined ? MotionTokens.duration.considered : props.duration;
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 280,
      gap: 6,
      p: 14,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      animate: { duration, colors: true, pose: true },
    }),
    props.style
  );
  return (
    <Column label={props.label || props.caption} style={style} hidden={props.hidden} key={props.key}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween" }}>
        <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontWeight: 500, noWrap: true })}>
          {() => strOf(props.caption)}
        </Text>
        <Show when={() => Boolean(props.trend)}>
          <Row
            style={(): StyleSpec => ({
              direction: "horizontal",
              align: "center",
              gap: 3,
              px: 6,
              py: 2,
              radius: 9999,
              bg: toneColors(t(), props.trend === "down" ? "danger" : "success").bg,
            })}
          >
            <UIArcIcon
              name={props.trend === "down" ? "ChevronDown" : "ChevronUp"}
              size={11}
              style={() => ({ fg: toneColors(t(), props.trend === "down" ? "danger" : "success").mark })}
            />
            <Text style={(): StyleSpec => ({ fg: toneColors(t(), props.trend === "down" ? "danger" : "success").fg, fontSize: 10.5, fontWeight: 600, noWrap: true })}>
              {props.trend === "down" ? "Down" : props.trend === "up" ? "Up" : "Flat"}
            </Text>
          </Row>
        </Show>
      </Row>
      <Text
        style={(): StyleSpec => ({
          fg: t().foreground,
          fontSize: TypeScale.xl2,
          fontWeight: 600,
          letterSpacing: -0.6,
          fontFeatures: "tnum",
          noWrap: true,
          animate: { duration, colors: true, pose: true },
        })}
      >
        {() => display()}
      </Text>
      <Grid
        columns={() => {
          const r = ratio();
          const a = Math.round(r * 1000) / 1000;
          const b = Math.round((1 - r) * 1000) / 1000;
          return a + "fr " + b + "fr";
        }}
        style={(): StyleSpec => ({
          w: "fill",
          h: 6,
          minH: 6,
          radius: 9999,
          bg: t().surfaceMuted,
          overflow: "clip",
        })}
      >
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            h: "fill",
            radius: 9999,
            bg: toneColors(t(), tone).mark,
            animate: { duration, colors: true },
          })}
        />
        <Box style={{ w: "fill", h: "fill" }} />
      </Grid>
    </Column>
  );
}
