import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  type MonoLine,
  MonoBlock,
  SectionHeader,
  SelectableRow,
  Surface,
  useCompositionView,
} from "./shared";

export interface DeploymentsLogsBlockProps extends CompositionBaseProps {}

interface Deployment {
  id: string;
  version: string;
  env: string;
  status: "Ready" | "Failed" | "Building";
  commit: string;
  time: string;
  logs: MonoLine[];
}

const DEPLOYMENTS: Deployment[] = [
  {
    id: "d281",
    version: "v2.8.1",
    env: "Production",
    status: "Ready",
    commit: "a4f9c2e",
    time: "08:42 UTC",
    logs: [
      { text: "08:40:12 build  ✓ Compiled 148 modules", tone: "muted" },
      { text: "08:40:31 upload ✓ Assets synced (12.4 MB)", tone: "added" },
      { text: "08:41:05 deploy ✓ Healthy on 3 regions", tone: "added" },
      { text: "08:42:00 ready  Production traffic shifted", tone: "accent" },
    ],
  },
  {
    id: "d280",
    version: "v2.8.0",
    env: "Preview",
    status: "Ready",
    commit: "c21e7b9",
    time: "Yesterday",
    logs: [
      { text: "16:02:44 build  ✓ Compiled 146 modules", tone: "muted" },
      { text: "16:03:10 deploy ✓ Preview URL assigned", tone: "added" },
    ],
  },
  {
    id: "d279",
    version: "v2.7.9",
    env: "Production",
    status: "Failed",
    commit: "9b77e10",
    time: "Yesterday",
    logs: [
      { text: "21:14:02 build  ✓ Compiled 147 modules", tone: "muted" },
      { text: "21:14:28 test   ✗ billing.spec.ts failed", tone: "removed" },
      { text: "21:14:29 deploy ✗ Rolled back to v2.7.8", tone: "removed" },
    ],
  },
  {
    id: "d278",
    version: "v2.7.8",
    env: "Staging",
    status: "Building",
    commit: "7d30f51",
    time: "2 days ago",
    logs: [
      { text: "12:05:10 build  ✓ Compiled 141 modules", tone: "muted" },
      { text: "12:05:44 deploy … Uploading assets", tone: "normal" },
    ],
  },
];

export function DeploymentsLogsBlock(props: DeploymentsLogsBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const filter = signal("All");
  const selectedId = signal("d281");
  const notice = signal("Select a deployment to inspect its logs");
  const visible = () => DEPLOYMENTS.filter((d) => filter.get() === "All" || d.status === "Failed");
  const active = () => DEPLOYMENTS.find((d) => d.id === selectedId.get()) || DEPLOYMENTS[0];
  const tone = (status: Deployment["status"]) =>
    status === "Ready" ? ("success" as const) : status === "Failed" ? ("danger" as const) : ("warning" as const);

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Deployments & logs"
        subtitle="Release history with filtered build output"
        trailing={
          <UIArcToggleGroup
            label="Deployment filter"
            items={[
              { value: "All", label: "All" },
              { value: "Failed", label: "Failed" },
            ]}
            value={filter}
            style={{ w: "fit" }}
          />
        }
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 240, minW: 0, gap: 6 })}>
          <For
            each={() => visible()}
            key={(d: Deployment) => d.id + ":" + d.status + ":" + filter.get()}
          >
            {(d: Deployment) => (
              <SelectableRow
                label={`deployment-${d.version}`}
                active={() => selectedId.get() === d.id}
                onClick={() => {
                  selectedId.set(d.id);
                  notice.set(`Inspecting ${d.version} on ${d.env}`);
                }}
              >
                <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
                  <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                      {d.version} · {d.env}
                    </Text>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                      {d.commit} · {d.time}
                    </Text>
                  </Column>
                  <Badge tone={tone(d.status)} size="small">{d.status}</Badge>
                </Row>
              </SelectableRow>
            )}
          </For>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 8 }}>
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              {() => `${active().version} · ${active().env}`}
            </Text>
            <Badge tone={tone(active().status)} size="small">{() => active().status}</Badge>
          </Row>
          <MonoBlock label="deployment-log" lines={() => active().logs} maxH={150} />
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="Redeploy version"
              text="Redeploy"
              variant="secondary"
              size="small"
              onClick={() => notice.set(`Queued redeploy of ${active().version}`)}
            />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              {() => notice.get()}
            </Text>
          </Row>
        </Column>
      </Row>
      <Separator />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <Badge tone="success" size="small" dot>98.2% success rate</Badge>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: false, grow: 1 })}>
          Average build time 1m 42s over the last 30 deployments.
        </Text>
      </Row>
    </Surface>
  );
}
