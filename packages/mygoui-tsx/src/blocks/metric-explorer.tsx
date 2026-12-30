import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcSelect } from "../uiarc/select";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  LabelValue,
  SectionHeader,
  SparkBars,
  StatTile,
  Surface,
  useCompositionView,
} from "./shared";

export interface MetricExplorerBlockProps extends CompositionBaseProps {}

const METRICS = ["Request rate", "Error rate", "Latency p95"];
const GRANULARITIES = ["1m", "5m", "1h"];

const SERIES: Record<string, number[]> = {
  "Request rate": [120, 138, 132, 150, 168, 174, 162, 180, 192, 188, 205, 214],
  "Error rate": [12, 9, 14, 11, 8, 10, 16, 13, 9, 7, 11, 8],
  "Latency p95": [210, 226, 218, 240, 232, 255, 248, 262, 241, 236, 250, 238],
};

const SCALE: Record<string, number> = { "1m": 1, "5m": 4, "1h": 24 };

const META: Record<string, { unit: string; summary: string; threshold: string; tone: "success" | "warning" | "info" }> = {
  "Request rate": { unit: "req/s", summary: "Sustained traffic across the public API", threshold: "Alert above 16k", tone: "success" },
  "Error rate": { unit: "%", summary: "Share of 5xx responses across edge and origin", threshold: "Alert above 1.0%", tone: "warning" },
  "Latency p95": { unit: "ms", summary: "95th percentile response time for API requests", threshold: "Alert above 400ms", tone: "info" },
};

export function MetricExplorerBlock(props: MetricExplorerBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const metric = signal("Request rate");
  const granularity = signal("5m");
  const values = () => {
    const factor = SCALE[granularity.get()] || 1;
    const base = SERIES[metric.get()] || SERIES["Request rate"];
    return base.map((v) => Math.round(v * factor));
  };
  const latest = () => {
    const list = values();
    return list[list.length - 1];
  };
  const avg = () => Math.round(values().reduce((a, b) => a + b, 0) / values().length);
  const peak = () => Math.max(...values());
  const meta = () => META[metric.get()] || META["Request rate"];

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Metric explorer"
        subtitle="Ad-hoc metric inspection with granularity controls"
        trailing={<DynamicBadge tone={() => meta().tone} size="small">{() => meta().unit}</DynamicBadge>}
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "end",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 210, minW: 0, gap: 4 })}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            METRIC
          </Text>
          <UIArcSelect
            label="Metric"
            options={METRICS}
            value={metric}
            style={{ w: "fill", maxW: "fill" }}
          />
        </Column>
        <Column style={{ minW: 0, gap: 4, alignSelf: "start" }}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            STEP
          </Text>
          <UIArcToggleGroup
            label="Granularity"
            items={GRANULARITIES.map((g) => ({ value: g, label: g }))}
            value={granularity}
            style={{ w: "fit" }}
          />
        </Column>
      </Row>
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "stretch",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <StatTile label="Latest" value={() => `${latest()} ${meta().unit}`} hint={() => meta().summary} />
        <StatTile label="Average" value={() => `${avg()} ${meta().unit}`} hint={() => `Peak ${peak()} ${meta().unit}`} />
      </Row>
      <Inset style={() => ({ gap: 8 })}>
        <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
            {() => `${metric.get()} · last ${granularity.get()} buckets`}
          </Text>
          <Badge tone="neutral" size="small">{() => meta().threshold}</Badge>
        </Row>
        <SparkBars values={values} height={72} tone="accent" />
        <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>now - 60m</Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>now</Text>
        </Row>
      </Inset>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <LabelValue label="Selected metric" value={() => metric.get()} />
        <LabelValue label="Collection interval" value={() => granularity.get()} />
        <LabelValue label="Data points" value={() => String(values().length)} />
      </Column>
    </Surface>
  );
}
