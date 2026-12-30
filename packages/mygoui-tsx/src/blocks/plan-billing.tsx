import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcRadioGroup } from "../uiarc/radio-group";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  BarRow,
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface PlanBillingBlockProps extends CompositionBaseProps {}

const PLANS: Record<string, { price: number; blurb: string }> = {
  Starter: { price: 19, blurb: "For small teams getting started" },
  Scale: { price: 49, blurb: "For growing teams with shared workflows" },
  Enterprise: { price: 99, blurb: "For organizations with advanced controls" },
};

export function PlanBillingBlock(props: PlanBillingBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const plan = signal("Scale");
  const pendingPlan = signal("Scale");
  const cycle = signal("Annual");
  const dialogOpen = signal(false);
  const seats = 18;
  const price = () => (PLANS[plan.get()] || PLANS.Scale).price;
  const billed = () => (cycle.get() === "Annual" ? Math.round(price() * 0.8) : price());
  const total = () => `$${billed() * seats}/mo`;
  const openDialog = () => {
    pendingPlan.set(plan.get());
    dialogOpen.set(true);
  };
  const applyPlan = () => {
    plan.set(pendingPlan.get());
    dialogOpen.set(false);
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Plan & billing"
        subtitle="Subscription summary, usage limits and plan changes"
        trailing={
          <UIArcToggleGroup
            label="Billing cycle"
            items={[
              { value: "Monthly", label: "Monthly" },
              { value: "Annual", label: "Annual" },
            ]}
            value={cycle}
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
        <Column
          style={() => ({
            w: compact() ? "fill" : 230,
            minW: 0,
            p: 12,
            gap: 6,
            radius: 14,
            borderWidth: 1,
            borderColor: t().accentBorder,
            bg: t().accentSubtle,
          })}
        >
          <Row style={{ w: "fill", minW: 0, align: "center", justify: "spaceBetween" }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 15, fontWeight: 600, noWrap: true })}>
              {() => plan.get()}
            </Text>
            <Badge tone="success" size="small">Active</Badge>
          </Row>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.4, noWrap: false })}>
            {() => `${billed()} USD / seat / month`}
          </Text>
          <Text style={() => ({ fg: t().foreground, fontSize: 20, fontWeight: 600, fontFeatures: "tnum", noWrap: true })}>
            {() => total()}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: false })}>
            {() => `${seats} active seats · ${cycle.get() === "Annual" ? "billed annually" : "billed monthly"}`}
          </Text>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <BarRow label="Seats used" value={18} max={25} suffix=" / 25" />
          <BarRow label="API calls" value={72} max={100} tone="success" />
          <BarRow label="Storage" value={41} max={100} tone="info" />
          <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
            <UIArcButton
              label="Change plan"
              text="Change plan"
              variant="secondary"
              size="small"
              onClick={openDialog}
            />
            <Badge tone="neutral" size="small">Renews Jan 12, 2027</Badge>
          </Row>
        </Column>
      </Row>
      <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: false })}>
        {() => `${PLANS[plan.get()]?.blurb || PLANS.Scale.blurb}. Upgrade or downgrade at any time; changes are prorated.`}
      </Text>
      <UIArcDialog
        open={dialogOpen}
        onOpenChange={(open: boolean) => dialogOpen.set(open)}
        title="Change plan"
        description="Choose the plan that fits your workspace. Seats stay at 18 for this preview."
        showClose
        actions={
          <Row style={{ w: "fill", gap: 8, wrap: true }}>
            <UIArcButton
              label="Apply plan"
              text="Apply plan"
              variant="primary"
              size="small"
              onClick={applyPlan}
            />
            <UIArcButton
              label="Cancel plan change"
              text="Cancel"
              variant="ghost"
              size="small"
              onClick={() => dialogOpen.set(false)}
            />
          </Row>
        }
      >
        <UIArcRadioGroup
          label="Available plans"
          items={[
            { value: "Starter", label: "Starter · $19 / seat" },
            { value: "Scale", label: "Scale · $49 / seat" },
            { value: "Enterprise", label: "Enterprise · $99 / seat" },
          ]}
          value={pendingPlan}
        />
      </UIArcDialog>
    </Surface>
  );
}
