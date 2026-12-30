// UIArc donut chart: proportional ring segments with center label/value,
// legend, formatting and empty state.

import { Box, Column, For, Row, Show, Svg, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ChartEmptyState, ChartHeading } from "./chart-parts";
import {
  chartColorAt,
  chartNumber,
  donutSlicePath,
  formatChartNumber,
  resolveChartColor,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcDonutSegment {
  id?: string;
  label: string;
  value: number;
  color?: string;
}

export interface UIArcDonutChartProps {
  data?: Reactive<UIArcDonutSegment[]>;
  size?: Reactive<number>;
  thickness?: Reactive<number>;
  gap?: number;
  colors?: Reactive<string[]>;
  showLegend?: boolean;
  showValues?: boolean;
  showCenter?: boolean;
  centerLabel?: Reactive<string>;
  centerValue?: Reactive<string>;
  formatValue?: (value: number) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface DonutRow {
  key: string;
  label: string;
  value: number;
  color: string;
  amount: string;
  percent: string;
}

function readSegments(props: UIArcDonutChartProps): UIArcDonutSegment[] {
  const raw = readReactive(props.data, [] as UIArcDonutSegment[]);
  if (!Array.isArray(raw)) return [];
  const out: UIArcDonutSegment[] = [];
  for (let i = 0; i < raw.length; i++) {
    const seg = raw[i];
    if (!seg) continue;
    const value = Number(seg.value);
    if (Number.isFinite(value) && value > 0) {
      out.push({ ...seg, value });
    }
  }
  return out;
}

/** Token-based donut chart with center readout and legend. */
export function UIArcDonutChart(props: UIArcDonutChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const size = () => Math.max(96, Math.round(chartNumber(props.size, 180)));
  const formatValue = (value: number) => (props.formatValue ? props.formatValue(value) : formatChartNumber(value));
  const segments = () => readSegments(props);
  const total = () => segments().reduce((sum, seg) => sum + seg.value, 0);
  const hasData = () => segments().length > 0 && total() > 0;
  const palette = () => {
    const raw = readReactive(props.colors, [] as string[]);
    return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
  };
  const rows = (): DonutRow[] => {
    const tk = t();
    const colors = palette();
    const sum = total();
    const list = segments();
    return list.map((seg, index) => {
      const color = seg.color ? resolveChartColor(tk, seg.color) : chartColorAt(tk, colors, index);
      const pct = sum > 0 ? Math.round((seg.value / sum) * 100) : 0;
      return {
        key: (seg.id || seg.label || "segment") + "-" + index + "-" + color,
        label: seg.label || "Segment " + (index + 1),
        value: seg.value,
        color,
        amount: formatValue(seg.value),
        percent: pct + "%",
      };
    });
  };

  const svg = (): string => {
    const tk = t();
    const s = size();
    const list = segments();
    const sum = total();
    const colors = palette();
    if (list.length === 0 || sum <= 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"></svg>`;
    }
    const cx = s / 2;
    const cy = s / 2;
    const outer = s / 2 - 2;
    const thickness = Math.max(6, Math.min(outer * 0.58, chartNumber(props.thickness, 26)));
    const inner = Math.max(2, outer - thickness);
    const gap = Number.isFinite(props.gap) ? Math.max(0, Number(props.gap)) : 1.5;
    const multi = list.length > 1;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">`;
    let cursor = -90;
    for (let i = 0; i < list.length; i++) {
      const seg = list[i];
      const color = seg.color ? resolveChartColor(tk, seg.color) : chartColorAt(tk, colors, i);
      const sweep = (seg.value / sum) * 360;
      let start = cursor;
      let end = cursor + sweep;
      if (multi && sweep > gap * 2 + 0.5) {
        start += gap / 2;
        end -= gap / 2;
      }
      const draw = end - start;
      if (draw > 0.05) {
        if (draw >= 359.9) {
          out += `<path d="${donutSlicePath(cx, cy, outer, inner, start, start + 180)}" fill="${color}"/>`;
          out += `<path d="${donutSlicePath(cx, cy, outer, inner, start + 180, start + 360)}" fill="${color}"/>`;
        } else {
          out += `<path d="${donutSlicePath(cx, cy, outer, inner, start, end)}" fill="${color}"/>`;
        }
      }
      cursor += sweep;
    }
    out += "</svg>";
    return out;
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 8,
      align: "start",
      animate: { colors: true },
    }),
    props.style
  );
  const emptyText = () => strOf(props.emptyText) || "No data";
  const centerLabel = () => {
    const custom = strOf(props.centerLabel);
    return custom !== "" ? custom : "Total";
  };
  const centerValue = () => {
    const custom = strOf(props.centerValue);
    if (custom !== "") return custom;
    return formatValue(total());
  };

  return (
    <Column
      role="group"
      label={() => strOf(props.label) || strOf(props.title) || "Donut chart"}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <ChartHeading title={props.title} subtitle={props.subtitle} />
      <Show
        when={hasData}
        fallback={<ChartEmptyState text={emptyText} minHeight={120} />}
      >
        <Row
          style={{
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            gap: 18,
            wrap: true,
          }}
        >
          <Box
            style={(): StyleSpec => ({
              position: "relative",
              w: size(),
              h: size(),
              minW: size(),
              minH: size(),
              align: "center",
              justify: "center",
              shrink: 0,
            })}
          >
            <Svg
              label="donut-chart-plot"
              fit="fill"
              svg={svg}
              style={(): StyleSpec => ({
                position: "absolute",
                top: 0,
                left: 0,
                w: size(),
                h: size(),
              })}
            />
            <Show when={() => props.showCenter !== false}>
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
                    fontSize: size() >= 170 ? 20 : 16,
                    fontWeight: 600,
                    letterSpacing: -0.4,
                    fontFeatures: "tnum",
                    noWrap: true,
                  })}
                >
                  {() => centerValue()}
                </Text>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().textMuted,
                    fontSize: TypeScale.xs,
                    fontWeight: 500,
                    noWrap: true,
                  })}
                >
                  {() => centerLabel()}
                </Text>
              </Column>
            </Show>
          </Box>
          <Show when={() => props.showLegend !== false}>
            <Column style={{ minW: 150, grow: 1, gap: 8 }}>
              <For each={rows} key={(row: DonutRow) => row.key + "-" + row.amount + "-" + row.percent}>
                {(row: DonutRow) => (
                  <Row
                    style={{
                      w: "fill",
                      minW: 0,
                      direction: "horizontal",
                      align: "center",
                      gap: 8,
                    }}
                  >
                    <Box
                      style={(): StyleSpec => ({
                        w: 9,
                        h: 9,
                        minW: 9,
                        minH: 9,
                        radius: 3,
                        bg: row.color,
                        shrink: 0,
                      })}
                    />
                    <Text
                      style={(): StyleSpec => ({
                        fg: t().textSecondary,
                        fontSize: TypeScale.sm,
                        fontWeight: 500,
                        noWrap: true,
                        grow: 1,
                        minW: 0,
                      })}
                    >
                      {row.label}
                    </Text>
                    <Show when={() => props.showValues !== false}>
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().foreground,
                          fontSize: 12,
                          fontWeight: 500,
                          fontFeatures: "tnum",
                          noWrap: true,
                          shrink: 0,
                        })}
                      >
                        {row.amount + " · " + row.percent}
                      </Text>
                    </Show>
                  </Row>
                )}
              </For>
            </Column>
          </Show>
        </Row>
      </Show>
    </Column>
  );
}
