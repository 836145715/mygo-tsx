// UIArc gauge: 270-degree arc with value readout, label, min/max range and
// semantic tone/color states.

import { Box, Column, Show, Svg, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ChartHeading } from "./chart-parts";
import {
  SVG_FONT_FAMILY,
  arcPath,
  chartNumber,
  chartToneColor,
  escapeSvgText,
  formatChartNumber,
  resolveChartColor,
  svgNumber,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcGaugeProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  size?: Reactive<number>;
  stroke?: Reactive<number>;
  unit?: string;
  format?: (value: number, ratio: number) => string;
  tone?: "accent" | "success" | "warning" | "danger" | "info" | "neutral";
  color?: Reactive<string>;
  showRange?: boolean;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const GAUGE_START = 135;
const GAUGE_SWEEP = 270;

function gaugeRatio(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !(max > min)) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/** Token-based arc gauge with centered value/label and range endpoints. */
export function UIArcGauge(props: UIArcGaugeProps): unknown {
  const { t } = uiarcTheme();
  const value = () => chartNumber(props.value, 0);
  const min = () => chartNumber(props.min, 0);
  const max = () => chartNumber(props.max, 100);
  const ratio = () => gaugeRatio(value(), min(), max());
  const size = () => Math.max(120, Math.round(chartNumber(props.size, 180)));
  const height = () => Math.round(size() * 0.82);
  const formatValue = (v: number) => formatChartNumber(v);
  const display = () => {
    if (props.format) return props.format(value(), ratio());
    return formatValue(value()) + (props.unit || "");
  };
  const labelText = () => {
    if (props.label !== undefined) return strOf(props.label);
    if (props.title !== undefined) return strOf(props.title);
    return "";
  };
  const strokeColor = () => {
    const tk = t();
    const custom = strOf(props.color);
    if (custom !== "") return resolveChartColor(tk, custom);
    return chartToneColor(tk, props.tone || "accent");
  };

  const svg = (): string => {
    const tk = t();
    const s = size();
    const h = height();
    const cx = s / 2;
    const cy = s * 0.44;
    const radius = Math.max(10, s * 0.37);
    const strokeWidth = Math.max(6, Math.min(26, chartNumber(props.stroke, s * 0.075)));
    const color = strokeColor();
    const r = ratio();
    const endAngle = GAUGE_START + GAUGE_SWEEP * (r >= 0.9999 ? 0.9999 : r);
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${h}" viewBox="0 0 ${s} ${h}">`;
    out += `<path d="${arcPath(cx, cy, radius, GAUGE_START, GAUGE_START + GAUGE_SWEEP)}" fill="none" stroke="${tk.surfaceHover}" stroke-width="${svgNumber(strokeWidth)}" stroke-linecap="round"/>`;
    if (r > 0.0005) {
      out += `<path d="${arcPath(cx, cy, radius, GAUGE_START, endAngle)}" fill="none" stroke="${color}" stroke-width="${svgNumber(strokeWidth)}" stroke-linecap="round"/>`;
    }
    if (props.showRange !== false) {
      const labelY = svgNumber(h - 5);
      const minX = cx - radius * 0.7071 - 2;
      const maxX = cx + radius * 0.7071 + 2;
      out += `<text x="${svgNumber(minX)}" y="${labelY}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="end">${escapeSvgText(formatValue(min()))}</text>`;
      out += `<text x="${svgNumber(maxX)}" y="${labelY}" fill="${tk.textMuted}" font-size="10" font-family="${SVG_FONT_FAMILY}" text-anchor="start">${escapeSvgText(formatValue(max()))}</text>`;
    }
    out += "</svg>";
    return out;
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      gap: 8,
      align: "start",
      alignSelf: "start",
      animate: { colors: true },
    }),
    props.style
  );

  return (
    <Column
      role="meter"
      label={() => strOf(props.label) || strOf(props.title) || "Gauge"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <ChartHeading title={props.title} subtitle={props.subtitle} />
      <Box
        style={(): StyleSpec => ({
          position: "relative",
          w: size(),
          h: height(),
          minW: size(),
          minH: height(),
          align: "center",
          justify: "center",
          shrink: 0,
        })}
      >
        <Svg
          label="gauge-plot"
          fit="fill"
          svg={svg}
          style={(): StyleSpec => ({
            position: "absolute",
            top: 0,
            left: 0,
            w: size(),
            h: height(),
          })}
        />
        <Column
          style={(): StyleSpec => ({
            position: "relative",
            gap: 1,
            align: "center",
            justify: "center",
          })}
        >
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontSize: size() >= 170 ? 24 : 18,
              fontWeight: 600,
              letterSpacing: -0.5,
              fontFeatures: "tnum",
              noWrap: true,
            })}
          >
            {() => display()}
          </Text>
          <Show when={() => labelText() !== ""}>
            <Text
              style={(): StyleSpec => ({
                fg: t().textMuted,
                fontSize: TypeScale.xs,
                fontWeight: 500,
                noWrap: true,
              })}
            >
              {() => labelText()}
            </Text>
          </Show>
        </Column>
      </Box>
    </Column>
  );
}
