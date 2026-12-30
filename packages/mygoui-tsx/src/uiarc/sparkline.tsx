// UIArc sparkline: compact trend line/area with semantic color states.

import { Column, Show, Svg, Text, windowSize } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import {
  areaPath,
  chartNumber,
  chartSoftColor,
  chartToneColor,
  linePath,
  responsiveSparklineWidth,
  resolveChartColor,
  svgNumber,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcSparklineProps {
  values?: Reactive<number[]>;
  width?: Reactive<number>;
  height?: Reactive<number>;
  tone?: "accent" | "success" | "warning" | "danger" | "info" | "neutral";
  color?: Reactive<string>;
  area?: Reactive<boolean>;
  showDot?: Reactive<boolean>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function readSparkValues(props: UIArcSparklineProps): number[] {
  const raw = readReactive(props.values, [] as number[]);
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const n = Number(raw[i]);
    out.push(Number.isFinite(n) ? n : 0);
  }
  return out;
}

/** Mini trend sparkline with area fill, end dot and tone/color states. */
export function UIArcSparkline(props: UIArcSparklineProps = {}): unknown {
  const { t } = uiarcTheme();
  const viewport = windowSize();
  const width = () => responsiveSparklineWidth(viewport, props.width, 180);
  const height = () => Math.max(16, Math.round(chartNumber(props.height, 36)));
  const values = () => readSparkValues(props);
  const hasData = () => values().length > 0;
  const strokeColor = () => {
    const tk = t();
    const custom = strOf(props.color);
    if (custom !== "") return resolveChartColor(tk, custom);
    return chartToneColor(tk, props.tone || "accent");
  };

  const svg = (): string => {
    const tk = t();
    const w = width();
    const h = height();
    const list = values();
    if (list.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"></svg>`;
    }
    const color = strokeColor();
    let lo = Math.min(...list);
    let hi = Math.max(...list);
    if (props.min !== undefined) lo = chartNumber(props.min, lo);
    if (props.max !== undefined) hi = chartNumber(props.max, hi);
    if (hi === lo) {
      const pad = Math.abs(hi) * 0.08 || 1;
      lo -= pad;
      hi += pad;
    }
    const padX = 3;
    const padY = 4;
    const plotW = Math.max(1, w - padX * 2);
    const plotH = Math.max(1, h - padY * 2);
    const points: Array<[number, number]> = [];
    for (let i = 0; i < list.length; i++) {
      const x = list.length === 1 ? padX + plotW / 2 : padX + (i / (list.length - 1)) * plotW;
      const y = padY + (1 - (list[i] - lo) / (hi - lo)) * plotH;
      points.push([x, y]);
    }
    const areaOn = props.area === undefined ? true : Boolean(readReactive(props.area, true));
    const showDot = props.showDot === undefined ? true : Boolean(readReactive(props.showDot, true));
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
    if (areaOn && points.length > 1) {
      out += `<path d="${areaPath(points, h - 1)}" fill="${chartSoftColor(color, 0.16)}" stroke="none"/>`;
    }
    if (points.length > 1) {
      out += `<path d="${linePath(points)}" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (showDot) {
      const last = points[points.length - 1];
      out += `<circle cx="${svgNumber(last[0])}" cy="${svgNumber(last[1])}" r="2.6" fill="${color}" stroke="${tk.surface}" stroke-width="1"/>`;
    }
    out += "</svg>";
    return out;
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      gap: 4,
      align: "start",
      alignSelf: "start",
      animate: { colors: true },
    }),
    props.style
  );
  return (
    <Column
      role="group"
      label={() => strOf(props.label) || "Sparkline"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show
        when={hasData}
        fallback={
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: TypeScale.xs,
              fontFamily: "monospace",
              noWrap: true,
            })}
          >
            —
          </Text>
        }
      >
        <Svg
          label="sparkline-plot"
          fit="fill"
          svg={svg}
          style={(): StyleSpec => ({
            w: width(),
            h: height(),
            minH: height(),
            shrink: 0,
          })}
        />
      </Show>
    </Column>
  );
}
