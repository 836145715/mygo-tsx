import { ButtonBase, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import { alpha } from "../theme";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcField } from "../uiarc/field";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSparkline } from "../uiarc/sparkline";
import { UIArcTimeline } from "../uiarc/timeline";
import {
  BlockAlert,
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockHScroll,
  BlockMuted,
  FieldError,
  ModalActions,
  useBlockToasts,
  BlockToastOutlet,
  useBlockChartWidth,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface UptimeStatusBlockProps extends CompositionBaseProps {}

type DayStatus = 0 | 1 | 2; // ok, degraded, outage

interface UptimeService {
  id: string;
  name: string;
  uptime: string;
  latency: string;
  degraded: boolean;
  days: DayStatus[];
  p95: number[];
}

function makeDays(): DayStatus[] {
  const days: DayStatus[] = [];
  for (let i = 0; i < 30; i++) days.push(0);
  return days;
}

const SERVICES: UptimeService[] = [
  { id: "api", name: "API Gateway", uptime: "99.99%", latency: "34 ms", degraded: false, days: makeDays(), p95: [33, 35, 34, 36, 33, 32, 34, 35, 34, 33, 34, 36, 35, 34, 34] },
  { id: "infer", name: "Inference Pool", uptime: "99.94%", latency: "118 ms", degraded: true, days: makeDays(), p95: [98, 104, 110, 128, 114, 108, 112, 118, 146, 121, 115, 112, 119, 124, 118] },
  { id: "socket", name: "Realtime Socket", uptime: "99.98%", latency: "21 ms", degraded: false, days: makeDays(), p95: [20, 21, 22, 20, 19, 21, 22, 21, 20, 21, 20, 22, 21, 20, 21] },
  { id: "hooks", name: "Webhooks", uptime: "99.91%", latency: "64 ms", degraded: true, days: makeDays(), p95: [58, 61, 63, 66, 60, 62, 68, 72, 190, 94, 66, 64, 63, 65, 64] },
  { id: "cdn", name: "Edge CDN", uptime: "100.0%", latency: "12 ms", degraded: false, days: makeDays(), p95: [12, 11, 12, 13, 12, 12, 11, 12, 12, 13, 12, 11, 12, 12, 12] },
];
SERVICES[1].days[12] = 1;
SERVICES[1].days[24] = 1;
SERVICES[3].days[18] = 2;
SERVICES[3].days[19] = 1;

interface IncidentItem {
  id: string;
  title: string;
  time: string;
  tone: "warning" | "danger" | "success";
  description?: string;
}

const INITIAL_INCIDENTS: IncidentItem[] = [
  {
    id: "inc-1",
    title: "Inference Pool queue autoscaler lag",
    time: "6 days ago",
    tone: "warning",
    description: "Resolved in 11 minutes by pre-warming GPU worker standby capacity.",
  },
  {
    id: "inc-2",
    title: "Webhooks delivery backoff in eu-west-1",
    time: "12 days ago",
    tone: "danger",
    description: "Outage lasted 18 minutes; all queued events replayed with zero loss.",
  },
  {
    id: "inc-3",
    title: "Scheduled Edge CDN certificate rotation",
    time: "21 days ago",
    tone: "success",
    description: "Completed across 24 PoPs with zero dropped connections.",
  },
];

export function UptimeStatusBlock(props: UptimeStatusBlockProps = {}) {
  const { t } = useCompositionView();
  const chartWidth = useBlockChartWidth();
  const toasts = useBlockToasts();
  const simDegraded = signal(false);
  const selectedSvc = signal(0);
  const selectedDay = signal(29);
  const reportOpen = signal(false);
  const incTitle = signal("");
  const incService = signal("Inference Pool");
  const incSeverity = signal("Warning");
  const incErr = signal("");
  const incidents = signal<IncidentItem[]>(INITIAL_INCIDENTS);
  let incSeq = 3;

  const dayStatusFor = (svcIdx: number, dayIdx: number): DayStatus => {
    const svc = SERVICES[Math.max(0, Math.min(SERVICES.length - 1, svcIdx))];
    if (simDegraded.get() && svc.degraded && dayIdx === 29) {
      return svcIdx === 1 ? 1 : 2;
    }
    return svc.days[Math.max(0, Math.min(29, dayIdx))];
  };

  const clampSvc = () => Math.max(0, Math.min(SERVICES.length - 1, selectedSvc.get()));
  const clampDay = () => Math.max(0, Math.min(29, selectedDay.get()));

  const dayDescription = (): string => {
    const si = clampSvc();
    const di = clampDay();
    const st = dayStatusFor(si, di);
    if (st === 2) return "98.40% availability · 18m webhook retry stall resolved";
    if (st === 1) return "99.65% availability · elevated tail latency (p95 290 ms)";
    return `100.0% availability · zero incidents · p95 ${SERVICES[si].latency}`;
  };

  const publishIncident = () => {
    const title = incTitle.get().trim();
    if (title === "") {
      incErr.set("Enter a short incident summary.");
      return;
    }
    incErr.set("");
    incSeq++;
    const tone: IncidentItem["tone"] = incSeverity.get() === "Outage" ? "danger" : "warning";
    incidents.update((list) => [
      {
        id: `inc-${incSeq}`,
        title: `${incService.get()}: ${title}`,
        time: "Just now",
        tone,
        description: `Severity: ${incSeverity.get()} · Investigating telemetry and regional edge logs.`,
      },
      ...list,
    ]);
    simDegraded.set(true);
    reportOpen.set(false);
    toasts.push("Published incident to timeline");
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Service health"
        subtitle="30-day rolling availability across regional clusters"
        trailing={
          <>
            <BlockButton
              label="Report incident"
              variant="secondary"
              onClick={() => {
                incTitle.set("");
                incErr.set("");
                reportOpen.set(true);
              }}
            />
            <BlockButton
              label={() => (simDegraded.get() ? "Restore nominal" : "Simulate incident")}
              variant="secondary"
              onClick={() => {
                simDegraded.set(!simDegraded.get());
                selectedSvc.set(1);
                selectedDay.set(29);
              }}
            />
          </>
        }
      />

      <Show
        when={() => simDegraded.get()}
        fallback={
          <BlockAlert
            tone="success"
            title="All systems operational"
            description="All 5 core services healthy across 24 edge locations."
          />
        }
      >
        <BlockAlert
          tone="warning"
          title="Partial service degradation active"
          description="Inference Pool queue latency elevated in us-east-1."
        />
      </Show>

      <Column style={{ w: "fill", minW: 0, gap: 10 }}>
        {SERVICES.map((svc, idx) => (
          <BlockMuted key={svc.id} padding={12} gap={8} radius={12} style={{ px: 14 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
              <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true, minW: 0 })}>
                  {svc.name}
                </Text>
                <Text
                  style={() => {
                    const degraded = simDegraded.get() && svc.degraded;
                    const c = degraded ? t().warning : t().success;
                    return {
                      fg: c,
                      fontSize: 11,
                      fontWeight: 500,
                      px: 7,
                      py: 2,
                      radius: 999,
                      shrink: 0,
                      bg: alpha(c, 0.16),
                      noWrap: true,
                    };
                  }}
                >
                  {() => (simDegraded.get() && svc.degraded ? "Degraded" : "Operational")}
                </Text>
              </Row>
              <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", shrink: 0, noWrap: true })}>
                {() => (simDegraded.get() && svc.degraded ? "99.42% · elevated" : `${svc.uptime} · ${svc.latency}`)}
              </Text>
            </Row>
            <BlockHScroll label={`${svc.name} 30-day uptime bars`}>
              <Row style={{ direction: "horizontal", align: "center", gap: 3, w: "fill", minW: 320 }}>
                {svc.days.map((_d, dayIdx) => {
                  const isChosen = () => selectedSvc.get() === idx && selectedDay.get() === dayIdx;
                  return (
                    <ButtonBase
                      key={svc.id + "-bar-" + dayIdx}
                      label={`${svc.name} day ${dayIdx + 1}`}
                      style={() => {
                        const tk = t();
                        const st = dayStatusFor(idx, dayIdx);
                        const chosen = isChosen();
                        return {
                          grow: 1,
                          minW: 8,
                          h: 22,
                          minH: 22,
                          radius: 3,
                          borderWidth: 1,
                          borderColor: chosen ? tk.foreground : "#00000000",
                          bg: st === 2 ? tk.danger : st === 1 ? tk.warning : tk.success,
                          cursor: "pointer",
                          hover: { opacity: 0.82 },
                        };
                      }}
                      onClick={() => {
                        selectedSvc.set(idx);
                        selectedDay.set(dayIdx);
                      }}
                    />
                  );
                })}
              </Row>
            </BlockHScroll>
          </BlockMuted>
        ))}
      </Column>

      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          p: 12,
          px: 14,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
      >
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: false })}>
            {() => `${SERVICES[clampSvc()].name} · Day ${clampDay() + 1} of 30`}
          </Text>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: false })}>
            {() => dayDescription()}
          </Text>
        </Row>
        <UIArcSparkline
          values={() => SERVICES[clampSvc()].p95}
          label={() => `${SERVICES[clampSvc()].name} p95 latency`}
          tone="info"
          height={42}
          area={true}
          width={chartWidth()}
          style={{ w: "fill" }}
        />
      </Column>

      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: false })}>
        Recent incidents
      </Text>
      <UIArcTimeline
        label="Incident timeline"
        items={() => incidents.get().map((it) => ({ id: it.id, title: it.title, time: it.time, tone: it.tone, description: it.description }))}
      />

      <UIArcDialog
        open={reportOpen}
        onOpenChange={(open: boolean) => reportOpen.set(open)}
        title="Report service incident"
        description="Log a live availability or latency event to the status timeline."
        label="Report incident dialog"
        showClose={false}
        style={{ w: 420, maxW: "fill" }}
        actions={
          <ModalActions>
            <BlockButton label="Cancel" variant="secondary" onClick={() => reportOpen.set(false)} />
            <BlockButton label="Publish incident" variant="primary" onClick={publishIncident} />
          </ModalActions>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <UIArcField
            label="Affected service"
            control={() => (
              <UIArcSelect
                label="Affected service"
                options={["API Gateway", "Inference Pool", "Realtime Socket", "Webhooks", "Edge CDN"]}
                value={incService}
                style={{ maxW: "fill" }}
              />
            )}
          />
          <UIArcField
            label="Severity"
            control={() => (
              <UIArcSelect
                label="Incident severity"
                options={["Warning", "Outage"]}
                value={incSeverity}
                style={{ maxW: "fill" }}
              />
            )}
          />
          <UIArcField label="Summary" value={incTitle} placeholder="e.g. Elevated 502 rate in us-east-1" />
          <FieldError error={incErr} />
        </Column>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
