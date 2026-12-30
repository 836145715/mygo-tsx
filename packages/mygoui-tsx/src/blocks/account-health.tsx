import { Column, Row, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Separator } from "../components/separator";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcButton } from "../uiarc/button";
import { UIArcMeter } from "../uiarc/meter";
import {
  type CompositionBaseProps,
  DynamicBadge,
  LabelValue,
  SectionHeader,
  SelectableRow,
  Surface,
  useCompositionView,
} from "./shared";

export interface AccountHealthBlockProps extends CompositionBaseProps {}

type HealthState = "Healthy" | "Watch" | "At risk";

interface Account {
  id: string;
  name: string;
  owner: string;
  plan: string;
  arr: string;
  state: HealthState;
  adoption: number;
  engagement: number;
  support: number;
  note: string;
}

const ACCOUNTS: Account[] = [
  {
    id: "northwind",
    name: "Northwind Traders",
    owner: "Maya Chen",
    plan: "Scale",
    arr: "$86k",
    state: "Healthy",
    adoption: 88,
    engagement: 76,
    support: 92,
    note: "Expanded to analytics seats last quarter; weekly active usage is trending up.",
  },
  {
    id: "contoso",
    name: "Contoso Logistics",
    owner: "Devon Ruiz",
    plan: "Enterprise",
    arr: "$142k",
    state: "Watch",
    adoption: 61,
    engagement: 48,
    support: 70,
    note: "Two regional teams have not migrated from the legacy import flow yet.",
  },
  {
    id: "fabrikam",
    name: "Fabrikam Health",
    owner: "Priya Nair",
    plan: "Scale",
    arr: "$54k",
    state: "At risk",
    adoption: 42,
    engagement: 35,
    support: 51,
    note: "Open escalation on SSO provisioning; renewal review scheduled.",
  },
];

export function AccountHealthBlock(props: AccountHealthBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const selectedId = signal("northwind");
  const stateMap: Record<string, Signal<HealthState>> = {
    northwind: signal<HealthState>("Healthy"),
    contoso: signal<HealthState>("Watch"),
    fabrikam: signal<HealthState>("At risk"),
  };
  const active = () => ACCOUNTS.find((a) => a.id === selectedId.get()) || ACCOUNTS[0];
  const state = () => stateMap[active().id].get();
  const tone = () => {
    const s = state();
    return s === "Healthy" ? ("success" as const) : s === "Watch" ? ("warning" as const) : ("danger" as const);
  };
  const markAtRisk = () => {
    const sig = stateMap[active().id];
    sig.set(sig.get() === "At risk" ? "Watch" : "At risk");
  };
  const markHealthy = () => stateMap[active().id].set("Healthy");

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Account health"
        subtitle="Portfolio triage with owner and adoption signals"
        trailing={<DynamicBadge tone={tone} size="small" dot>{() => state()}</DynamicBadge>}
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
          {ACCOUNTS.map((account) => (
            <SelectableRow
              key={account.id}
              label={account.name}
              active={() => selectedId.get() === account.id}
              onClick={() => selectedId.set(account.id)}
            >
              <Row style={{ w: "fill", minW: 0, align: "center", gap: 8 }}>
                <UIArcAvatar name={account.owner} size="small" />
                <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                    {account.name}
                  </Text>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                    {account.plan} · {account.arr}
                  </Text>
                </Column>
                <DynamicBadge
                  tone={() => {
                    const s = stateMap[account.id].get();
                    return s === "Healthy" ? "success" : s === "Watch" ? "warning" : "danger";
                  }}
                  size="small"
                >
                  {() => stateMap[account.id].get()}
                </DynamicBadge>
              </Row>
            </SelectableRow>
          ))}
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <Row style={{ w: "fill", minW: 0, align: "center", gap: 8, wrap: true }}>
            <UIArcAvatar name={active().owner} size="medium" />
            <Column style={{ minW: 0, gap: 1, grow: 1 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
                {() => active().name}
              </Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                {() => `${active().owner} · ${active().plan}`}
              </Text>
            </Column>
          </Row>
          <UIArcMeter label="Product adoption" value={() => active().adoption} min={0} max={100} format={(v: number) => Math.round(v) + "%"} />
          <UIArcMeter label="Engagement" value={() => active().engagement} min={0} max={100} format={(v: number) => Math.round(v) + "%"} />
          <UIArcMeter label="Support sentiment" value={() => active().support} min={0} max={100} format={(v: number) => Math.round(v) + "%"} />
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
            {() => active().note}
          </Text>
          <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
            <UIArcButton
              label="Mark healthy"
              text="Mark healthy"
              variant="secondary"
              size="small"
              onClick={markHealthy}
            />
            <UIArcButton
              label="Flag account"
              text="Flag account"
              variant="ghost"
              size="small"
              onClick={markAtRisk}
            />
          </Row>
        </Column>
      </Row>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <LabelValue label="Selected account" value={() => active().name} />
        <LabelValue label="Annual recurring revenue" value={() => active().arr} />
        <LabelValue label="Health state" value={() => state()} />
      </Column>
    </Surface>
  );
}
