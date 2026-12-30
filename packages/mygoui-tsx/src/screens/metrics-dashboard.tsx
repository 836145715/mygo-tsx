import { Column, For, Grid, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  Inset,
  SparkBars,
  StatTile,
  useCompositionView,
} from "../blocks/shared";
import { PaneHeader, ScreenFrame } from "./shared";

export interface MetricsDashboardScreenProps extends CompositionBaseProps {}

interface PeriodData {
  kpis: Array<{ label: string; value: string; hint: string; delta: string; tone: "success" | "warning" }>;
  series: number[];
  alerts: Array<{ id: string; title: string; meta: string; tone: "warning" | "info" | "success" }>;
}

const DATA: Record<string, PeriodData> = {
  "24h": {
    kpis: [
      { label: "Active users", value: "8,412", hint: "Peak 1,204 concurrent", delta: "+4.2%", tone: "success" },
      { label: "Requests", value: "2.4M", hint: "99.96% non-error", delta: "+9.1%", tone: "success" },
      { label: "p95 latency", value: "186 ms", hint: "Target under 250 ms", delta: "-12 ms", tone: "success" },
    ],
    series: [42, 46, 51, 48, 56, 62, 59, 68, 74, 71, 80, 86],
    alerts: [
      { id: "a1", title: "EU worker queue latency elevated", meta: "Resolved · 14 min", tone: "success" },
      { id: "a2", title: "Billing webhook retries above threshold", meta: "Monitoring · 6 min", tone: "warning" },
    ],
  },
  "7d": {
    kpis: [
      { label: "Active users", value: "24,908", hint: "1,842 new this week", delta: "+8.6%", tone: "success" },
      { label: "Requests", value: "16.8M", hint: "99.94% non-error", delta: "+12.4%", tone: "success" },
      { label: "p95 latency", value: "204 ms", hint: "Target under 250 ms", delta: "+6 ms", tone: "warning" },
    ],
    series: [120, 132, 128, 145, 152, 149, 161, 168, 172, 165, 178, 190],
    alerts: [
      { id: "a1", title: "Storage above 70% in us-west-2", meta: "Warning · 2 hours", tone: "warning" },
      { id: "a2", title: "New region eu-central-1 enabled", meta: "Info · Yesterday", tone: "info" },
    ],
  },
  "30d": {
    kpis: [
      { label: "Active users", value: "86,420", hint: "5,204 new this month", delta: "+14.2%", tone: "success" },
      { label: "Requests", value: "64.2M", hint: "99.95% non-error", delta: "+18.7%", tone: "success" },
      { label: "p95 latency", value: "198 ms", hint: "Target under 250 ms", delta: "-4 ms", tone: "success" },
    ],
    series: [410, 440, 428, 462, 480, 472, 498, 512, 506, 530, 548, 562],
    alerts: [
      { id: "a1", title: "Monthly cost forecast down 6%", meta: "Info · 3 days ago", tone: "info" },
      { id: "a2", title: "SLO review completed for Q2", meta: "Resolved · 1 week ago", tone: "success" },
    ],
  },
};

export function MetricsDashboardScreen(props: MetricsDashboardScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const period = signal("7d");
  const snapshot = () => DATA[period.get()] || DATA["7d"];
  const kpis = () => snapshot().kpis;
  const alerts = () => snapshot().alerts;

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Acme Analytics"
      subtitle="Metrics dashboard"
      badge="Live"
      trailing={
        <UIArcToggleGroup
          label="Dashboard period"
          items={[
            { value: "24h", label: "24h" },
            { value: "7d", label: "7d" },
            { value: "30d", label: "30d" },
          ]}
          value={period}
          style={{ w: "fit" }}
        />
      }
    >
      <Grid columns={() => (compact() ? 1 : 3)} style={{ w: "fill", minW: 0, gap: 10 }}>
        <For each={() => kpis()} key={(k: PeriodData["kpis"][number]) => k.label + k.value}>
          {(kpi: PeriodData["kpis"][number]) => (
            <StatTile
              label={kpi.label}
              value={kpi.value}
              hint={kpi.hint}
              trailing={<Badge tone={kpi.tone} size="small">{kpi.delta}</Badge>}
            />
          )}
        </For>
      </Grid>
      <Inset style={() => ({ gap: 8 })}>
        <PaneHeader
          title={() => `${period.get().toUpperCase()} traffic`}
          subtitle={() => "Requests sampled across the public edge"}
          trailing={<Badge tone="info" size="small">tnum</Badge>}
        />
        <SparkBars values={() => snapshot().series} height={84} tone="accent" />
        <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween" }}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>start</Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>mid</Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>now</Text>
        </Row>
      </Inset>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
          RECENT SIGNALS
        </Text>
        <For each={() => alerts()} key={(a: PeriodData["alerts"][number]) => a.id + a.meta}>
          {(alert: PeriodData["alerts"][number]) => (
            <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
              <Badge tone={alert.tone} size="small" dot />
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false, grow: 1, minW: 0 })}>
                {alert.title}
              </Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                {alert.meta}
              </Text>
            </Row>
          )}
        </For>
      </Column>
    </ScreenFrame>
  );
}
