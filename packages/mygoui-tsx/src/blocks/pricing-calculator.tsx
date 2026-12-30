import { Column, Grid, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcSlider } from "../uiarc/slider";
import { UIArcSwitch } from "../uiarc/switch";
import {
  BlockButton,
  BlockCard,
  BlockFrame,
  BlockHeaderBar,
  BlockKeyValue,
  BlockMuted,
  BlockPropertyList,
  BlockSegmented,
  BlockSeparator,
  BlockToastOutlet,
  ModalActions,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface PricingCalculatorBlockProps extends CompositionBaseProps {}

interface TierSpec {
  id: string;
  name: string;
  base: number;
  seatCost: number;
  maxSeats: number;
  maxEvM: number;
  summary: string;
}

const TIERS: TierSpec[] = [
  { id: "starter", name: "Starter", base: 19, seatCost: 8, maxSeats: 5, maxEvM: 2, summary: "Up to 5 seats · 2M events/mo" },
  { id: "growth", name: "Growth", base: 59, seatCost: 12, maxSeats: 40, maxEvM: 25, summary: "Up to 40 seats · 25M events/mo" },
  { id: "scale", name: "Scale", base: 149, seatCost: 15, maxSeats: 200, maxEvM: 100, summary: "Up to 200 seats · 100M events/mo" },
];

export function PricingCalculatorBlock(props: PricingCalculatorBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const cadence = signal("Annual (-20%)");
  const seats = signal(18);
  const eventsM = signal(12);
  const addSSO = signal(false);
  const addAudit = signal(false);
  const addSLA = signal(false);
  const checkoutOpen = signal(false);
  const chosenTier = signal("Growth");

  const addons = (): number => (addSSO.get() ? 49 : 0) + (addAudit.get() ? 79 : 0) + (addSLA.get() ? 99 : 0);
  const recommendedTier = (): string => {
    const s = seats.get();
    const e = eventsM.get();
    if (s <= 5 && e <= 2 && !addSSO.get() && !addAudit.get() && !addSLA.get()) return "Starter";
    if (s <= 40 && e <= 25 && !addSLA.get()) return "Growth";
    return "Scale";
  };
  const tierMonthly = (tier: TierSpec): number => {
    const s = Math.max(1, seats.get());
    const e = Math.max(1, eventsM.get());
    let total = tier.base + s * tier.seatCost + e * 2.5 + addons();
    if (cadence.get() === "Annual (-20%)") total *= 0.8;
    return total;
  };
  const findTier = (name: string): TierSpec => TIERS.find((tr) => tr.name === name) || TIERS[1];

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Pricing calculator"
        subtitle="Estimate monthly or annual spend by seats, event volume, and compliance add-ons"
        trailing={
          <BlockSegmented label="Billing cadence" items={["Monthly", "Annual (-20%)"]} value={cadence} />
        }
      />

      <BlockMuted padding={14} gap={12} radius={12}>
        <Grid columns={() => "repeat(auto-fit, minmax(180px, 1fr))"} style={{ gap: 16, w: "fill", minW: 0 }}>
          <Column style={{ minW: 180, gap: 6 }}>
            <Row style={{ direction: "horizontal", justify: "spaceBetween", w: "fill" }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>Team seats</Text>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                {() => `${Math.round(seats.get())} seats`}
              </Text>
            </Row>
            <UIArcSlider
              label="Team seats"
              value={seats}
              min={1}
              max={120}
              step={1}
              showLabel={false}
              showValue={false}
              style={{ maxW: "fill", px: 0, gap: 0 }}
            />
          </Column>
          <Column style={{ minW: 180, gap: 6 }}>
            <Row style={{ direction: "horizontal", justify: "spaceBetween", w: "fill" }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>Monthly events</Text>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                {() => `${Math.round(eventsM.get())}M events`}
              </Text>
            </Row>
            <UIArcSlider
              label="Monthly events"
              value={eventsM}
              min={1}
              max={100}
              step={1}
              showLabel={false}
              showValue={false}
              style={{ maxW: "fill", px: 0, gap: 0 }}
            />
          </Column>
        </Grid>
        <BlockSeparator />
        <Row style={{ direction: "horizontal", wrap: true, gap: 16, w: "fill", align: "center" }}>
          <UIArcSwitch label="SAML SSO (+$49/mo)" checked={addSSO} style={{ p: 0, px: 0 }} />
          <UIArcSwitch label="Audit stream (+$79/mo)" checked={addAudit} style={{ p: 0, px: 0 }} />
          <UIArcSwitch label="24/7 SLA (+$99/mo)" checked={addSLA} style={{ p: 0, px: 0 }} />
        </Row>
      </BlockMuted>

      <Grid columns={() => "repeat(auto-fit, minmax(190px, 1fr))"} style={{ gap: 12, w: "fill", minW: 0, align: "stretch" }}>
        {TIERS.map((tier) => {
          const isRec = () => recommendedTier() === tier.name;
          const overCap = () => seats.get() > tier.maxSeats || eventsM.get() > tier.maxEvM;
          return (
            <BlockCard
              key={tier.id}
              title={tier.name}
              description={tier.summary}
              style={{ minW: 190 }}
              trailing={
                <>
                  {isRec() ? <Badge tone="success" size="small" pill>Recommended</Badge> : null}
                </>
              }
            >
              <Row style={{ direction: "horizontal", align: "baseline", gap: 4 }}>
                <Text
                  style={() => ({
                    fg: t().foreground,
                    fontSize: 26,
                    fontWeight: 500,
                    fontFeatures: "tnum",
                    letterSpacing: -0.6,
                    noWrap: true,
                  })}
                >
                  {() => `$${Math.round(tierMonthly(tier))}`}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>/mo</Text>
              </Row>
              <Text style={() => ({ fg: overCap() ? t().warning : t().textSecondary, fontSize: 12, noWrap: false })}>
                {() => (overCap() ? "Exceeds included tier cap" : "Fits current workload")}
              </Text>
              <BlockButton
                label={() => (isRec() ? `Continue with ${tier.name}` : `Choose ${tier.name}`)}
                variant="primary"
                style={{ w: "fill" }}
                onClick={() => {
                  chosenTier.set(tier.name);
                  checkoutOpen.set(true);
                }}
              />
            </BlockCard>
          );
        })}
      </Grid>

      <UIArcDialog
        open={checkoutOpen}
        onOpenChange={(open: boolean) => checkoutOpen.set(open)}
        title="Quote summary"
        label="Pricing quote summary"
        showClose={false}
        style={{ w: 420, maxW: "fill" }}
        actions={
          <ModalActions>
            <BlockButton label="Close" variant="ghost" onClick={() => checkoutOpen.set(false)} />
            <BlockButton
              label="Confirm quote"
              variant="primary"
              onClick={() => {
                const tr = findTier(chosenTier.get());
                const total = Math.round(tierMonthly(tr));
                checkoutOpen.set(false);
                toasts.push(`Locked ${tr.name} quote ($${total}/mo)`, { type: "success" });
              }}
            />
          </ModalActions>
        }
      >
        <BlockPropertyList>
          <BlockKeyValue label="Plan tier" value={() => findTier(chosenTier.get()).name} />
          <BlockSeparator />
          <BlockKeyValue label="Cadence" value={() => (cadence.get() === "Annual (-20%)" ? "Annual (20% off)" : "Monthly")} />
          <BlockSeparator />
          <BlockKeyValue
            label="Seats"
            value={() => `${Math.round(seats.get())} × $${findTier(chosenTier.get()).seatCost.toFixed(0)}`}
          />
          <BlockSeparator />
          <BlockKeyValue label="Events" value={() => `${Math.round(eventsM.get())}M × $2.50`} />
          <BlockSeparator />
          <BlockKeyValue label="Estimated total" value={() => `$${Math.round(tierMonthly(findTier(chosenTier.get())))} / mo`} />
        </BlockPropertyList>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
