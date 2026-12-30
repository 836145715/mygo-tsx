// UIArc donut chart: proportional ring with hover lift, click-to-pin selection,
// interactive legend toggles, track ring and three-line center share readout.

import { Box, ButtonBase, Column, For, Row, Show, Svg, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ChartEmptyFrame, ChartShell } from "./chart-parts";
import {
  chartColorAt,
  chartNumber,
  donutSlicePath,
  formatChartNumber,
  resolveChartColor,
} from "./chart-utils";
import { uiarcTheme } from "./styles";

export interface UIArcDonutSegment {
  key?: string;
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
  totalLabel?: Reactive<string>;
  centerLabel?: Reactive<string>;
  centerValue?: Reactive<string>;
  unit?: string;
  hideLegend?: boolean;
  showLegend?: boolean;
  showValues?: boolean;
  showCenter?: boolean;
  formatValue?: (value: number) => string;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  emptyText?: Reactive<string>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface DonutSliceNorm {
  key: string;
  label: string;
  value: number;
  color?: string;
  origIndex: number;
}

function readDonutData(props: UIArcDonutChartProps): DonutSliceNorm[] {
  const raw = readReactive(props.data, [] as UIArcDonutSegment[]);
  if (!Array.isArray(raw)) return [];
  const out: DonutSliceNorm[] = [];
  for (let i = 0; i < raw.length; i++) {
    const seg = raw[i];
    if (!seg || typeof seg !== "object") continue;
    const value = Number(seg.value);
    const label = seg.label === undefined || seg.label === null ? "Segment " + (i + 1) : String(seg.label);
    const key =
      (seg.key !== undefined && String(seg.key) !== "" ? String(seg.key) : "") ||
      (seg.id !== undefined && String(seg.id) !== "" ? String(seg.id) : "") ||
      label + "-" + i;
    out.push({
      key,
      label,
      value: Number.isFinite(value) ? value : 0,
      color: seg.color,
      origIndex: i,
    });
  }
  return out;
}

const PAD_RAD = 0.03;
const PAD_DEG = (PAD_RAD * 180) / Math.PI;

/** Token-based interactive donut chart with hover lift and legend toggles. */
export function UIArcDonutChart(props: UIArcDonutChartProps = {}): unknown {
  const { t } = uiarcTheme();
  const size = () => Math.max(96, Math.round(chartNumber(props.size, 196)));
  const thickness = () => Math.max(4, chartNumber(props.thickness, 24));
  const unit = () => (props.unit === undefined ? "" : String(props.unit));
  const formatValue = (value: number) =>
    props.formatValue ? props.formatValue(value) : formatChartNumber(value, unit());
  const chartLabel = () => {
    const explicit = strOf(props.label);
    if (explicit !== "") return explicit;
    const title = strOf(props.title);
    return title !== "" ? title : "Donut chart";
  };
  const totalLabel = () => {
    const explicit = strOf(props.totalLabel);
    if (explicit !== "") return explicit;
    const legacy = strOf(props.centerLabel);
    return legacy !== "" ? legacy : "Total";
  };
  const colorList = () => {
    const raw = readReactive(props.colors, [] as string[]);
    return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
  };
  const colorOf = (tk: ReturnType<typeof t>, s: DonutSliceNorm) =>
    s.color ? resolveChartColor(tk, s.color) : chartColorAt(tk, colorList(), s.origIndex);

  const hiddenKeys = signal<string[]>([]);
  const hoverIdx = signal(-1);
  const selectedKey = signal("");

  const visibleData = () => {
    const hidden = hiddenKeys.get();
    const vis: DonutSliceNorm[] = [];
    let total = 0;
    for (const s of readDonutData(props)) {
      if (s.value > 0 && !hidden.includes(s.key)) {
        vis.push(s);
        total += s.value;
      }
    }
    return { vis, total };
  };

  const toggleHidden = (key: string) => {
    const all = readDonutData(props);
    const cur = hiddenKeys.get();
    if (cur.includes(key)) {
      hiddenKeys.set(cur.filter((k) => k !== key));
      hoverIdx.set(-1);
      return;
    }
    if (cur.length < all.length - 1) {
      hiddenKeys.set([...cur, key]);
      hoverIdx.set(-1);
    }
  };

  const geometry = () => {
    const s = size();
    const outerR = Math.max(0, s / 2 - 6);
    const innerR = Math.min(outerR, Math.max(Math.min(outerR * 0.45, 12), outerR - thickness()));
    return { outerR, innerR };
  };

  const activeSlice = () => {
    const { vis, total } = visibleData();
    const hi = hoverIdx.get();
    if (hi >= 0 && hi < vis.length) {
      return { slice: vis[hi], share: total > 0 ? vis[hi].value / total : 0 };
    }
    const sel = selectedKey.get();
    if (sel !== "") {
      for (const s of vis) {
        if (s.key === sel) return { slice: s, share: total > 0 ? s.value / total : 0 };
      }
    }
    return { slice: null as DonutSliceNorm | null, share: 0 };
  };

  const svg = (): string => {
    const tk = t();
    const s = size();
    const { vis, total } = visibleData();
    if (vis.length === 0 || !(total > 0)) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"></svg>`;
    }
    const { outerR, innerR } = geometry();
    const cx = s / 2;
    const cy = s / 2;
    const ringW = outerR - innerR;
    const hi = hoverIdx.get();
    const sel = selectedKey.get();
    let activeVisIdx = hi >= 0 && hi < vis.length ? hi : -1;
    if (activeVisIdx < 0 && sel !== "") {
      activeVisIdx = vis.findIndex((v) => v.key === sel);
    }
    const multi = vis.length > 1;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">`;
    if (ringW > 0) {
      const trackR = (innerR + outerR) / 2;
      out += `<circle cx="${cx}" cy="${cy}" r="${trackR}" fill="none" stroke="${resolveChartColor(tk, tk.surfaceMuted)}" stroke-width="${ringW}"/>`;
    }
    let cursor = -90;
    const padApply = multi && vis.length > 1 ? PAD_DEG : 0;
    for (let i = 0; i < vis.length; i++) {
      const sl = vis[i];
      const sweep = (sl.value / total) * 360;
      const start = cursor + padApply / 2;
      const end = cursor + sweep - padApply / 2;
      cursor += sweep;
      if (!(end - start > 0.05)) continue;
      const color = colorOf(tk, sl);
      const isActive = activeVisIdx === i;
      const oR = outerR + (isActive ? 3 : 0);
      const opacity = activeVisIdx >= 0 && !isActive ? "0.45" : "1";
      if (end - start >= 359.5) {
        out += `<path d="${donutSlicePath(cx, cy, oR, innerR, start, start + 180)}" fill="${color}"/>`;
        out += `<path d="${donutSlicePath(cx, cy, oR, innerR, start + 180, start + 360)}" fill="${color}"/>`;
      } else {
        out += `<path d="${donutSlicePath(cx, cy, oR, innerR, start, end)}" fill="${color}" fill-opacity="${opacity}"/>`;
      }
    }
    out += "</svg>";
    return out;
  };

  const hitSlice = (x: number, y: number): number => {
    const s = size();
    const { outerR, innerR } = geometry();
    const dx = x - s / 2;
    const dy = y - s / 2;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < innerR - 4 || dist > outerR + 6) return -1;
    const { vis, total } = visibleData();
    if (vis.length === 0 || !(total > 0)) return -1;
    const rel = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    const multi = vis.length > 1;
    let cursor = 0;
    for (let i = 0; i < vis.length; i++) {
      const sweep = (vis[i].value / total) * 360;
      const start = cursor + (multi ? PAD_DEG / 2 : 0);
      const end = cursor + sweep - (multi ? PAD_DEG / 2 : 0);
      if (rel >= start && rel < end) return i;
      cursor += sweep;
    }
    return -1;
  };

  const onPointerMove = (event: EventPayload) => {
    const x = Number(event.x);
    const y = Number(event.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const idx = hitSlice(x, y);
    if (idx !== hoverIdx.get()) hoverIdx.set(idx);
  };
  const onPointerLeave = () => {
    if (hoverIdx.get() !== -1) hoverIdx.set(-1);
  };
  const onClick = () => {
    const hi = hoverIdx.get();
    const { vis } = visibleData();
    if (hi >= 0 && hi < vis.length) {
      const key = vis[hi].key;
      selectedKey.set(selectedKey.get() === key ? "" : key);
    }
  };

  const legendRows = () => {
    const tk = t();
    const data = readDonutData(props);
    let totAll = 0;
    for (const sl of data) {
      if (sl.value > 0) totAll += sl.value;
    }
    return data.map((sl) => ({
      slice: sl,
      color: colorOf(tk, sl),
      key: sl.key,
      label: sl.label,
      valueText: formatValue(sl.value),
      pctText: (totAll > 0 && sl.value > 0 ? Math.round((sl.value / totAll) * 100) : 0) + "%",
    }));
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 14,
      align: "start",
      animate: { colors: true },
    }),
    props.style
  );
  const emptyText = () => strOf(props.emptyText) || "No segments";
  const hasData = () => {
    const { vis, total } = visibleData();
    return vis.length > 0 && total > 0;
  };
  const hideLegend = () => props.hideLegend === true || props.showLegend === false;

  return (
    <ChartShell
      title={props.title}
      subtitle={props.subtitle}
      label={chartLabel}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={hasData} fallback={<ChartEmptyFrame message={emptyText} height={size} />}>
        <Row
          style={{
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            justify: "center",
            wrap: true,
            gap: 24,
          }}
        >
          <Box
            label={chartLabel}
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
              onPointerMove={onPointerMove}
              onPointerLeave={onPointerLeave}
              onClick={onClick}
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
                  gap: 2,
                  align: "center",
                  justify: "center",
                  maxW: Math.max(40, geometry().innerR * 1.75),
                })}
              >
                <Text
                  style={(): StyleSpec => ({
                    fg: t().textSecondary,
                    fontSize: 11,
                    fontWeight: TypeScale.labelWeight,
                    noWrap: true,
                    maxLines: 1,
                  })}
                >
                  {() => {
                    const a = activeSlice();
                    return a.slice ? a.slice.label : totalLabel();
                  }}
                </Text>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().foreground,
                    fontSize: TypeScale.lg,
                    fontWeight: TypeScale.headingWeight,
                    fontFeatures: "tnum",
                    noWrap: true,
                  })}
                >
                  {() => {
                    const a = activeSlice();
                    if (a.slice) return formatValue(a.slice.value);
                    const legacy = strOf(props.centerValue);
                    if (legacy !== "") return legacy;
                    return formatValue(visibleData().total);
                  }}
                </Text>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().textMuted,
                    fontSize: 11,
                    fontFeatures: "tnum",
                    noWrap: true,
                  })}
                >
                  {() => {
                    const a = activeSlice();
                    if (a.slice) return Math.round(a.share * 100) + "%";
                    return unit() !== "" ? unit() : " ";
                  }}
                </Text>
              </Column>
            </Show>
          </Box>
          <Show when={() => !hideLegend()}>
            <Column
              role="group"
              label={() => chartLabel() + " legend"}
              style={{ grow: 1, minW: 180, gap: 4 }}
            >
              <For
                each={legendRows}
                key={(row: { slice: DonutSliceNorm; key: string; label: string; color: string; valueText: string; pctText: string }) =>
                  row.key + ":" + row.label + ":" + row.color + ":" + row.valueText + ":" + row.pctText
                }
              >
                {(row: {
                  slice: DonutSliceNorm;
                  key: string;
                  label: string;
                  color: string;
                  valueText: string;
                  pctText: string;
                }) => (
                  <ButtonBase
                    role="button"
                    label={row.label}
                    checked={() => !hiddenKeys.get().includes(row.key)}
                    onClick={() => toggleHidden(row.key)}
                    style={(): StyleSpec => {
                      const tk = t();
                      const isHidden = hiddenKeys.get().includes(row.key);
                      const isSelected = selectedKey.get() === row.key;
                      const base: StyleSpec = {
                        direction: "horizontal",
                        align: "center",
                        justify: "spaceBetween",
                        w: "fill",
                        minW: 0,
                        p: 6,
                        px: 10,
                        radius: 10,
                        gap: 10,
                        cursor: "pointer",
                      };
                      if (isHidden) {
                        return {
                          ...base,
                          bg: "#00000000",
                          opacity: 0.45,
                          fg: tk.textMuted,
                        };
                      }
                      if (isSelected) {
                        return {
                          ...base,
                          bg: tk.surfaceMuted,
                          fg: tk.foreground,
                        };
                      }
                      return {
                        ...base,
                        bg: "#00000000",
                        fg: tk.foreground,
                        hover: { bg: tk.surfaceMuted },
                      };
                    }}
                  >
                    <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                      <Box
                        style={(): StyleSpec => ({
                          w: 9,
                          h: 9,
                          minW: 9,
                          minH: 9,
                          radius: 9999,
                          bg: row.color,
                          shrink: 0,
                        })}
                      />
                      <Text
                        style={(): StyleSpec => ({
                          fontSize: TypeScale.xs,
                          fontWeight: TypeScale.labelWeight,
                          noWrap: true,
                          minW: 0,
                          grow: 1,
                        })}
                      >
                        {row.label}
                      </Text>
                    </Row>
                    <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
                      <Show when={() => props.showValues !== false}>
                        <Text
                          style={(): StyleSpec => ({
                            fg: t().textSecondary,
                            fontSize: TypeScale.xs,
                            fontFeatures: "tnum",
                            noWrap: true,
                          })}
                        >
                          {row.valueText}
                        </Text>
                      </Show>
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().textMuted,
                          fontSize: 11,
                          fontFeatures: "tnum",
                          noWrap: true,
                        })}
                      >
                        {row.pctText}
                      </Text>
                    </Row>
                  </ButtonBase>
                )}
              </For>
            </Column>
          </Show>
        </Row>
      </Show>
    </ChartShell>
  );
}
