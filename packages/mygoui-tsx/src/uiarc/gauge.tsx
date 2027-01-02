// UIArc gauge: 270deg or 180deg semicircle arc with threshold coloring,
// tabular-nums centered readout, status label and label/detail caption.
// Mirrors uiarc.Gauge (Draw arc with spring sweep, RoleProgress + Range).

import { Column, Draw, Row, Show, Text, animatedNumber } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, mixOklab } from "../theme";
import {
  chartNumber,
  chartToneColor,
  formatGroupedFloat,
  noticeToneColor,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcGaugeThreshold {
  from: number;
  tone?: string;
  label?: string;
}

export interface UIArcGaugeProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  size?: Reactive<number>;
  stroke?: Reactive<number>;
  semicircle?: boolean;
  tone?: string;
  thresholds?: UIArcGaugeThreshold[];
  label?: Reactive<string>;
  detail?: Reactive<string>;
  unit?: string;
  format?: (value: number, ratio: number) => string;
  color?: Reactive<string>;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function clampRatio(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/** Token-based arc gauge with threshold tone rules and semicircle mode. */
export function UIArcGauge(props: UIArcGaugeProps): unknown {
  const { t } = uiarcTheme();
  const size = () => Math.max(96, Math.round(chartNumber(props.size, 168)));
  const stroke = () => Math.max(2, chartNumber(props.stroke, 11));
  const bounds = () => {
    let minV = chartNumber(props.min, 0);
    let maxV = chartNumber(props.max, minV + 100);
    if (!Number.isFinite(maxV) || maxV <= minV) maxV = minV + 100;
    if (!Number.isFinite(maxV - minV)) {
      minV = 0;
      maxV = 100;
    }
    return { min: minV, max: maxV };
  };
  const unit = () => {
    if (props.format) return "";
    return props.unit === undefined || props.unit === "" ? "%" : String(props.unit);
  };
  const thresholds = () => {
    const raw = Array.isArray(props.thresholds) ? props.thresholds.slice() : [];
    return raw.sort((a, b) => a.from - b.from);
  };
  const toneColorFor = (tk: ReturnType<typeof t>, tone: string | undefined): string => {
    switch (tone) {
      case "success":
      case "warning":
      case "danger":
      case "error":
      case "info":
      case "successTone":
      case "warningTone":
      case "errorTone":
      case "infoTone":
        return noticeToneColor(tk, tone);
      case "accent":
        return tk.accent;
      case "amber":
      case "green":
      case "rose":
      case "sky":
      case "teal":
      case "violet":
      case "orchid":
        return chartToneColor(tk, tone);
      default:
        return tk.info;
    }
  };
  const thresholdFor = (v: number): { tone: string; status: string } => {
    let tone = props.tone || "info";
    let status = "";
    for (const th of thresholds()) {
      if (v >= th.from - 1e-6) {
        tone = th.tone || "info";
        status = th.label === undefined ? "" : String(th.label);
      }
    }
    return { tone, status };
  };
  const current = () => {
    const { min, max } = bounds();
    const raw = chartNumber(props.value, min);
    const ratio = clampRatio((raw - min) / (max - min));
    const value = min + ratio * (max - min);
    return { ratio, value, raw, min, max };
  };
  // Reference Gauge sweeps a spring-animated fraction from the previous value
  // to the new target (ui.AnimateTo over fracFor(read())). The native-clocked
  // signal is updated frame-synchronously so the arc, readout, threshold tone,
  // status text and ARIA name all read the same in-flight value each frame.
  // Range.Now still reports the raw clamped target like the reference.
  const sweep = animatedNumber(() => current().ratio);
  const animated = () => {
    const { min, max } = bounds();
    const ratio = clampRatio(sweep.get());
    return { ratio, value: min + ratio * (max - min), min, max };
  };
  const geometry = () => {
    const s = size();
    const sw = stroke();
    const visH = props.semicircle ? s * 0.62 : s * 0.9;
    const centerTop = props.semicircle ? visH * 0.42 : s * 0.3;
    const cxDip = s / 2;
    let cyDip = props.semicircle ? visH - sw / 2 - 4 : s / 2;
    let arcR = s / 2 - sw / 2 - 4;
    let startDeg = -135;
    let spanDeg = 270;
    if (props.semicircle) {
      arcR = Math.min(arcR, visH - sw - 8);
      startDeg = -90;
      spanDeg = 180;
    }
    const minDim = Math.min(s, visH);
    return {
      s,
      sw,
      visH,
      centerTop,
      cx: s > 0 ? cxDip / s : 0.5,
      cy: visH > 0 ? cyDip / visH : 0.5,
      r: minDim > 0 ? arcR / minDim : 0,
      startDeg,
      spanDeg,
      arcR,
    };
  };

  const ringLayers = (): DrawLayer[] => {
    const tk = t();
    const g = geometry();
    const { ratio, value } = animated();
    if (g.arcR <= 0) return [];
    const th = thresholdFor(value);
    const arcCol = toneColorFor(tk, th.tone);
    const trackCol = mixOklab(tk.surface, arcCol, 0.14);
    const layers: DrawLayer[] = [
      {
        shape: "arc",
        cx: g.cx,
        cy: g.cy,
        r: g.r,
        startAngle: g.startDeg,
        endAngle: g.startDeg + g.spanDeg,
        fill: null,
        stroke: trackCol,
        strokeWidth: g.sw,
        lineCap: "round",
      },
    ];
    if (ratio > 0.005) {
      layers.push({
        shape: "arc",
        cx: g.cx,
        cy: g.cy,
        r: g.r,
        startAngle: g.startDeg,
        endAngle: g.startDeg + g.spanDeg * ratio,
        fill: null,
        stroke: arcCol,
        strokeWidth: g.sw,
        lineCap: "round",
      });
    }
    return layers;
  };

  const valueText = () => {
    const { value, ratio } = animated();
    if (props.format) return props.format(value, ratio);
    return formatGroupedFloat(value, 0, true);
  };
  const statusText = () => thresholdFor(animated().value).status;
  const statusTone = () => toneColorFor(t(), thresholdFor(animated().value).tone);
  const hasThresholds = () => thresholds().length > 0;
  const range = () => {
    const c = current();
    return { min: c.min, max: c.max, now: c.value };
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      gap: 8,
      align: "center",
      noShrink: true,
    }),
    props.style
  );

  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
      <Draw
        role="progressbar"
        range={range}
        style={(): StyleSpec => ({
          position: "relative",
          w: size(),
          h: geometry().visH,
          minW: size(),
          minH: geometry().visH,
          shrink: 0,
        })}
        layers={ringLayers}
      >
        <Column
          passThrough
          style={(): StyleSpec => ({
            position: "absolute",
            top: geometry().centerTop,
            left: 0,
            right: 0,
            align: "center",
            gap: 3,
          })}
        >
          <Row style={{ direction: "horizontal", align: "baseline", gap: 2 }}>
            <Text
              style={(): StyleSpec => ({
                fg: t().foreground,
                fontSize: TypeScale.xl2,
                fontWeight: TypeScale.headingWeight,
                fontFeatures: "tnum",
                letterSpacing: -0.6,
                noWrap: true,
              })}
            >
              {() => valueText()}
            </Text>
            <Text
              style={(): StyleSpec => ({
                fg: t().textSecondary,
                fontSize: TypeScale.xs,
                fontWeight: TypeScale.labelWeight,
                noWrap: true,
              })}
            >
              {() => unit()}
            </Text>
          </Row>
          <Show when={hasThresholds}>
            <Text
              style={(): StyleSpec => ({
                fg: statusTone(),
                fontSize: 11,
                fontWeight: TypeScale.labelWeight,
                noWrap: true,
              })}
            >
              {() => statusText()}
            </Text>
          </Show>
        </Column>
      </Draw>
      <Show when={() => strOf(props.label) !== "" || strOf(props.detail) !== ""}>
        <Column style={{ align: "center", gap: 2 }}>
          <Show when={() => strOf(props.label) !== ""}>
            <Text
              style={(): StyleSpec => ({
                fg: t().foreground,
                fontSize: TypeScale.sm,
                fontWeight: TypeScale.labelWeight,
                noWrap: true,
              })}
            >
              {() => strOf(props.label)}
            </Text>
          </Show>
          <Show when={() => strOf(props.detail) !== ""}>
            <Text
              style={(): StyleSpec => ({
                fg: t().textMuted,
                fontSize: TypeScale.xs,
                fontFeatures: "tnum",
                noWrap: true,
              })}
            >
              {() => strOf(props.detail)}
            </Text>
          </Show>
        </Column>
      </Show>
    </Column>
  );
}
