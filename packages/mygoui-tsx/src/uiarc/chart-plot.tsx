// Reference MyGo chart.Plot axis grid: a 3x3 fit/fr grid with the plot area
// in the middle cell and fitted content axes along the left and bottom sides.
// Axis tick slots are centered at their fractional positions using grow
// spaces, exactly as ui/chart's axis() lays them out.

import { Box, Column, For, Grid, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { uiarcTheme } from "./styles";

export interface ChartPlotTick {
  at: number;
  value?: number;
  label: string;
}

interface AxisItem {
  key: string;
  grow?: number;
  label?: string;
}

function verticalAxisItems(ticks: ChartPlotTick[]): AxisItem[] {
  const eps = 1e-4;
  const sorted = ticks
    .map((t) => ({ t, pos: 1 - t.at }))
    .filter((x) => x.pos >= -eps && x.pos <= 1 + eps)
    .sort((a, b) => a.pos - b.pos);
  const items: AxisItem[] = [];
  let prev = 0;
  for (let i = 0; i < sorted.length; i++) {
    const entry = sorted[i];
    const p = Math.max(prev, Math.min(1, entry.pos));
    items.push({ key: "space-" + i, grow: Math.max(p - prev, 1e-6) });
    items.push({ key: "tick-" + i + "-" + entry.t.label + "-" + entry.t.at, label: entry.t.label });
    prev = p;
  }
  items.push({ key: "space-end", grow: Math.max(1 - prev, 1e-6) });
  return items;
}

function horizontalAxisItems(ticks: ChartPlotTick[]): AxisItem[] {
  const eps = 1e-4;
  const sorted = ticks
    .filter((t) => t.at >= -eps && t.at <= 1 + eps)
    .slice()
    .sort((a, b) => a.at - b.at);
  const items: AxisItem[] = [];
  let prev = 0;
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    const p = Math.max(prev, Math.min(1, t.at));
    items.push({ key: "space-" + i, grow: Math.max(p - prev, 1e-6) });
    items.push({ key: "tick-" + i + "-" + t.label + "-" + t.at, label: t.label });
    prev = p;
  }
  items.push({ key: "space-end", grow: Math.max(1 - prev, 1e-6) });
  return items;
}

const axisLabelStyle = (muted: string): StyleSpec => ({
  fontSize: 11,
  fontFeatures: "tnum",
  fg: muted,
  noWrap: true,
});

/** 3x3 plot grid matching ui/chart Plot layout with reactive ticks. */
export function ChartPlotGrid(props: {
  height: () => number;
  leftTicks: () => ChartPlotTick[];
  bottomTicks: () => ChartPlotTick[];
  area: unknown;
  key?: string | number;
}): unknown {
  const { t } = uiarcTheme();
  return (
    <Grid
      key={props.key}
      columns="fit-content 1fr fit-content"
      rows="fit-content 1fr fit-content"
      style={(): StyleSpec => ({
        w: "fill",
        minW: 0,
        h: props.height(),
        minH: props.height(),
      })}
    >
      <Box style={{ minW: 0, minH: 0 }} />
      <Box style={{ minW: 0, minH: 0 }} />
      <Box style={{ minW: 0, minH: 0 }} />
      <Column style={{ pr: 8 }}>
        <For each={() => verticalAxisItems(props.leftTicks())} key={(item: AxisItem) => item.key}>
          {(item: AxisItem) =>
            item.label === undefined ? (
              <Box style={{ grow: item.grow || 1e-6, w: 0, h: 0, minW: 0, minH: 0 }} />
            ) : (
              <Box
                style={{
                  direction: "horizontal",
                  h: 0,
                  minH: 0,
                  align: "center",
                  justify: "end",
                  noShrink: true,
                }}
              >
                <Text style={axisLabelStyle(t().textMuted)}>{item.label}</Text>
              </Box>
            )
          }
        </For>
      </Column>
      {props.area}
      <Box style={{ minW: 0, minH: 0 }} />
      <Box style={{ minW: 0, minH: 0 }} />
      <Row style={{ pt: 8 }}>
        <For each={() => horizontalAxisItems(props.bottomTicks())} key={(item: AxisItem) => item.key}>
          {(item: AxisItem) =>
            item.label === undefined ? (
              <Box style={{ grow: item.grow || 1e-6, w: 0, h: 0, minW: 0, minH: 0 }} />
            ) : (
              <Box style={{ w: 0, minW: 0, align: "center", noShrink: true }}>
                <Text style={axisLabelStyle(t().textMuted)}>{item.label}</Text>
              </Box>
            )
          }
        </For>
      </Row>
      <Box style={{ minW: 0, minH: 0 }} />
    </Grid>
  );
}
