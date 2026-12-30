import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import type { BadgeTone } from "../theme";
import {
  BarRow,
  type CompositionBaseProps,
  SectionHeader,
  SelectableRow,
  SparkBars,
  StatTile,
  Surface,
  useCompositionView,
} from "./shared";

export interface KpiDrilldownBlockProps extends CompositionBaseProps {}

interface KpiMetric {
  id: string;
  label: string;
  value: string;
  change: string;
  tone: BadgeTone;
  target: number;
  series: number[];
  breakdown: Array<{ label: string; value: number }>;
}

const DATA: Record<string, { headline: string; delta: string; series: number[]; metrics: KpiMetric[] }> = {
  "7d": {
    headline: "1,284",
    delta: "+8.1% vs prior week",
    series: [38, 42, 40, 47, 52, 49, 58],
    metrics: [
      {
        id: "signups",
        label: "New signups",
        value: "412",
        change: "+14.2%",
        tone: "success",
        target: 82,
        series: [22, 26, 25, 31, 34, 33, 41],
        breakdown: [
          { label: "Organic search", value: 184 },
          { label: "Partner referrals", value: 132 },
          { label: "Paid campaigns", value: 96 },
        ],
      },
      {
        id: "seats",
        label: "Expanded seats",
        value: "186",
        change: "+6.8%",
        tone: "success",
        target: 74,
        series: [14, 16, 18, 17, 21, 24, 26],
        breakdown: [
          { label: "Scale plan upgrades", value: 112 },
          { label: "Team invites accepted", value: 74 },
        ],
      },
      {
        id: "risk",
        label: "Churn risk accounts",
        value: "9",
        change: "-3 accounts",
        tone: "warning",
        target: 36,
        series: [18, 17, 16, 14, 12, 11, 9],
        breakdown: [
          { label: "Low weekly active seats", value: 5 },
          { label: "Open support escalations", value: 4 },
        ],
      },
    ],
  },
  "30d": {
    headline: "5,402",
    delta: "+11.6% vs prior month",
    series: [140, 155, 162, 158, 171, 182, 196],
    metrics: [
      {
        id: "signups",
        label: "New signups",
        value: "1,948",
        change: "+12.9%",
        tone: "success",
        target: 88,
        series: [80, 92, 98, 101, 109, 118, 124],
        breakdown: [
          { label: "Organic search", value: 860 },
          { label: "Partner referrals", value: 602 },
          { label: "Paid campaigns", value: 486 },
        ],
      },
      {
        id: "seats",
        label: "Expanded seats",
        value: "742",
        change: "+9.4%",
        tone: "success",
        target: 79,
        series: [60, 68, 71, 76, 82, 88, 94],
        breakdown: [
          { label: "Scale plan upgrades", value: 458 },
          { label: "Team invites accepted", value: 284 },
        ],
      },
      {
        id: "risk",
        label: "Churn risk accounts",
        value: "31",
        change: "-6 accounts",
        tone: "warning",
        target: 52,
        series: [58, 54, 49, 45, 40, 35, 31],
        breakdown: [
          { label: "Low weekly active seats", value: 18 },
          { label: "Open support escalations", value: 13 },
        ],
      },
    ],
  },
  "90d": {
    headline: "16.8k",
    delta: "+18.3% vs prior quarter",
    series: [380, 410, 436, 455, 470, 492, 520],
    metrics: [
      {
        id: "signups",
        label: "New signups",
        value: "6,120",
        change: "+19.1%",
        tone: "success",
        target: 92,
        series: [240, 268, 290, 310, 336, 358, 382],
        breakdown: [
          { label: "Organic search", value: 2720 },
          { label: "Partner referrals", value: 1910 },
          { label: "Paid campaigns", value: 1490 },
        ],
      },
      {
        id: "seats",
        label: "Expanded seats",
        value: "2,214",
        change: "+13.7%",
        tone: "success",
        target: 84,
        series: [180, 205, 224, 246, 268, 292, 318],
        breakdown: [
          { label: "Scale plan upgrades", value: 1340 },
          { label: "Team invites accepted", value: 874 },
        ],
      },
      {
        id: "risk",
        label: "Churn risk accounts",
        value: "84",
        change: "-14 accounts",
        tone: "warning",
        target: 61,
        series: [150, 142, 130, 118, 104, 94, 84],
        breakdown: [
          { label: "Low weekly active seats", value: 47 },
          { label: "Open support escalations", value: 37 },
        ],
      },
    ],
  },
};

export function KpiDrilldownBlock(props: KpiDrilldownBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const range = signal("30d");
  const metricId = signal("signups");
  const snapshot = () => DATA[range.get()] || DATA["30d"];
  const metrics = () => snapshot().metrics;
  const selected = () => metrics().find((m) => m.id === metricId.get()) || metrics()[0];

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="KPI drilldown"
        subtitle="Acquisition and expansion signals with range switching"
        trailing={
          <UIArcToggleGroup
            label="KPI range"
            items={[
              { value: "7d", label: "7d" },
              { value: "30d", label: "30d" },
              { value: "90d", label: "90d" },
            ]}
            value={range}
            style={{ w: "fit" }}
          />
        }
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "stretch",
          wrap: true,
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <StatTile
          label="Active workspaces"
          value={() => snapshot().headline}
          hint={() => snapshot().delta}
          trailing={<Badge tone="success" size="small">Live</Badge>}
        />
        <Column
          style={() => ({
            w: compact() ? "fill" : 200,
            minW: 0,
            grow: 1,
            gap: 8,
            p: 12,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surfaceMuted,
          })}
        >
          <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween" }}>
            <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
              Trend over range
            </Text>
            <Badge tone="info" size="small">tnum</Badge>
          </Row>
          <SparkBars values={() => snapshot().series} height={52} tone="accent" />
        </Column>
      </Row>
      <Separator />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 230, minW: 0, gap: 6 })}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            METRICS
          </Text>
          <For
            each={() => metrics()}
            key={(metric: KpiMetric) => `${metric.id}:${metric.value}:${metric.change}`}
          >
            {(metric: KpiMetric) => (
              <SelectableRow
                label={metric.label}
                active={() => metricId.get() === metric.id && metrics().some((m) => m.id === metric.id)}
                onClick={() => metricId.set(metric.id)}
              >
                <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween", gap: 8 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                    {metric.label}
                  </Text>
                  <Badge tone={metric.tone} size="small">{metric.change}</Badge>
                </Row>
                <Text
                  style={() => ({
                    fg: t().textMuted,
                    fontSize: 11,
                    fontFeatures: "tnum",
                    noWrap: true,
                  })}
                >
                  {metric.value + " in period"}
                </Text>
              </SelectableRow>
            )}
          </For>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
              {() => selected().label}
            </Text>
            <Text
              style={() => ({
                fg: t().textMuted,
                fontSize: 12,
                fontFeatures: "tnum",
                noWrap: true,
              })}
            >
              {() => `${selected().value} · target ${selected().target}%`}
            </Text>
          </Row>
          <SparkBars values={() => selected().series} height={44} tone="accent" />
          <BarRow label="Target attainment" value={() => selected().target} max={100} suffix="%" />
          <Column style={{ w: "fill", minW: 0, gap: 6 }}>
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
              BREAKDOWN
            </Text>
            <For
              each={() => selected().breakdown}
              key={(row: { label: string; value: number }) => row.label + ":" + row.value}
            >
              {(row: { label: string; value: number }) => (
                <BarRow
                  label={row.label}
                  value={row.value}
                  max={Math.max(...selected().breakdown.map((b) => b.value))}
                  suffix=""
                />
              )}
            </For>
          </Column>
        </Column>
      </Row>
    </Surface>
  );
}
