import { Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  Inset,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface UptimeStatusBlockProps extends CompositionBaseProps {}

interface ServiceStatus {
  id: string;
  name: string;
  region: string;
  uptime: string;
  state: "operational" | "degraded" | "outage";
  /** 28 daily checks; 0 = outage, 1 = degraded, 2 = healthy. */
  history: number[];
}

const SERVICES: ServiceStatus[] = [
  {
    id: "gateway",
    name: "API Gateway",
    region: "Global edge",
    uptime: "99.99%",
    state: "operational",
    history: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  },
  {
    id: "web",
    name: "Web App",
    region: "us-east-1",
    uptime: "100.00%",
    state: "operational",
    history: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  },
  {
    id: "workers",
    name: "Worker Queue",
    region: "eu-west-1",
    uptime: "99.92%",
    state: "degraded",
    history: [2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2],
  },
  {
    id: "billing",
    name: "Billing Events",
    region: "us-west-2",
    uptime: "99.98%",
    state: "outage",
    history: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  },
];

const INCIDENTS = [
  { id: "inc-104", title: "Elevated retries in eu-west-1 worker queue", meta: "42 min · Investigating" },
  { id: "inc-103", title: "Billing event delay on us-west-2", meta: "18 min · Monitoring" },
];

export function UptimeStatusBlock(props: UptimeStatusBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const view = signal("checks");
  const stateBadge = (state: ServiceStatus["state"]) => {
    if (state === "operational") return { tone: "success" as const, label: "Operational" };
    if (state === "degraded") return { tone: "warning" as const, label: "Degraded" };
    return { tone: "danger" as const, label: "Outage" };
  };
  const segmentColor = (v: number) => (v === 2 ? t().success : v === 1 ? t().warning : t().danger);
  const degradedCount = () => SERVICES.filter((s) => s.state !== "operational").length;

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Uptime status"
        subtitle="Thirty-day service health across regions"
        trailing={
          <UIArcToggleGroup
            label="Uptime view"
            items={[
              { value: "checks", label: "Checks" },
              { value: "incidents", label: "Incidents" },
            ]}
            value={view}
            style={{ w: "fit" }}
          />
        }
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 8,
          align: "center",
          justify: "spaceBetween",
          wrap: true,
        })}
      >
        <Badge tone="success" size="medium" dot>99.98% · 30 days</Badge>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
          {() => `${SERVICES.length - degradedCount()} of ${SERVICES.length} services healthy`}
        </Text>
      </Row>
      <Show when={() => view.get() === "checks"}>
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          {SERVICES.map((svc) => (
            <Column
              key={svc.id}
              style={() => ({
                w: "fill",
                minW: 0,
                p: 10,
                gap: 8,
                radius: 12,
                borderWidth: 1,
                borderColor: t().borderSubtle,
                bg: t().surfaceMuted,
              })}
            >
              <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
                <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                    {svc.name}
                  </Text>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                    {svc.region}
                  </Text>
                </Column>
                <Badge tone={stateBadge(svc.state).tone} size="small" dot>
                  {stateBadge(svc.state).label}
                </Badge>
                <Text
                  style={() => ({
                    fg: t().foreground,
                    fontSize: 12,
                    fontWeight: 500,
                    fontFeatures: "tnum",
                    noWrap: true,
                    shrink: 0,
                  })}
                >
                  {svc.uptime}
                </Text>
              </Row>
              <Row style={{ w: "fill", minW: 0, h: 6, minH: 6, gap: 2, wrap: false }}>
                {svc.history.map((v, i) => (
                  <Row
                    key={svc.id + "-" + i}
                    style={{
                      grow: 1,
                      minW: 0,
                      h: "fill",
                      radius: 2,
                      bg: segmentColor(v),
                    }}
                  />
                ))}
              </Row>
            </Column>
          ))}
        </Column>
      </Show>
      <Show when={() => view.get() === "incidents"}>
        <Column style={{ w: "fill", minW: 0, gap: 8 }}>
          <Inset
            label={props.label}
            style={() => ({ gap: 6 })}
          >
            <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
              <Badge tone="warning" size="small">2 active</Badge>
              <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>
                Degraded regions are retried automatically; no customer data loss reported.
              </Text>
            </Row>
          </Inset>
          {INCIDENTS.map((inc) => (
            <Column
              key={inc.id}
              style={() => ({
                w: "fill",
                minW: 0,
                p: 10,
                gap: 3,
                radius: 12,
                borderWidth: 1,
                borderColor: t().borderSubtle,
                bg: t().surface,
              })}
            >
              <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: false, grow: 1, minW: 0 })}>
                  {inc.title}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true, shrink: 0 })}>
                  {inc.id}
                </Text>
              </Row>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                {inc.meta}
              </Text>
            </Column>
          ))}
        </Column>
      </Show>
      <Separator />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: false })}>
          {() => (compact() ? "Tap Checks / Incidents to switch views." : "Segments show 28 daily checks; amber and red mark degraded days.")}
        </Text>
        <Badge tone="info" size="small">SLA 99.9%</Badge>
      </Row>
    </Surface>
  );
}
