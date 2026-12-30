import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcSlider } from "../uiarc/slider";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  LabelValue,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface PricingCalculatorBlockProps extends CompositionBaseProps {}

const PLANS = [
  { value: "Starter", label: "Starter", price: 12, included: 5 },
  { value: "Scale", label: "Scale", price: 29, included: 10 },
  { value: "Enterprise", label: "Enterprise", price: 54, included: 25 },
];

const FEATURES = [
  "Unlimited projects and boards",
  "Audit log retention for 12 months",
  "Priority support with 4-hour response",
  "SSO and SCIM provisioning",
];

export function PricingCalculatorBlock(props: PricingCalculatorBlockProps = {}) {
  const { t } = useCompositionView();
  const plan = signal("Scale");
  const seats = signal(14);
  const trialStarted = signal(false);
  const info = () => PLANS.find((p) => p.value === plan.get()) || PLANS[1];
  const extraSeats = () => Math.max(0, seats.get() - info().included);
  const total = () => info().price * seats.get() + extraSeats() * 6;
  const startTrial = () => trialStarted.set(true);

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Pricing calculator"
        subtitle="Estimate a monthly plan total for your team size"
        trailing={<Badge tone="info" size="small">Annual save 20%</Badge>}
      />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcToggleGroup
          label="Pricing plan"
          items={PLANS.map((p) => ({ value: p.value, label: p.label }))}
          value={plan}
          style={{ w: "fit" }}
        />
      </Row>
      <UIArcSlider
        label="Team seats"
        value={seats}
        min={3}
        max={60}
        step={1}
        format={(v: number) => Math.round(v) + " seats"}
        style={{ w: "fill", maxW: "fill" }}
      />
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          p: 12,
          gap: 5,
          radius: 14,
          borderWidth: 1,
          borderColor: t().accentBorder,
          bg: t().accentSubtle,
        })}
      >
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
          ESTIMATED MONTHLY TOTAL
        </Text>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: 26,
            fontWeight: 600,
            fontFeatures: "tnum",
            letterSpacing: -0.5,
            noWrap: true,
          })}
        >
          {() => `$${total()} / month`}
        </Text>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.4, noWrap: false })}>
          {() => `${info().label} includes ${info().included} seats; extra seats are $6 each.`}
        </Text>
      </Column>
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <LabelValue label="Selected plan" value={() => info().label} />
        <LabelValue label="Seats" value={() => String(seats.get())} />
        <LabelValue label="Extra seats" value={() => String(extraSeats())} />
      </Column>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 5 }}>
        {FEATURES.map((feature) => (
          <Row key={feature} style={{ w: "fill", minW: 0, gap: 6, align: "center" }}>
            <Text style={() => ({ fg: t().success, fontSize: 12, fontWeight: 600, noWrap: true })}>✓</Text>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              {feature}
            </Text>
          </Row>
        ))}
      </Column>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Start trial"
          text={() => (trialStarted.get() ? "Trial started" : "Start free trial")}
          variant="primary"
          size="small"
          disabled={() => trialStarted.get()}
          onClick={startTrial}
        />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
          {() => (trialStarted.get() ? "14-day trial active for " + info().label : "No credit card required")}
        </Text>
      </Row>
    </Surface>
  );
}
