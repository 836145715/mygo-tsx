import { Box, Column, Grid, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcField } from "../uiarc/field";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import {
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockIcon,
  BlockKeyValue,
  BlockMuted,
  BlockPropertyList,
  BlockSegmented,
  BlockSeparator,
  BlockToastOutlet,
  BlockUsageMeter,
  FieldError,
  ModalActions,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface PlanBillingBlockProps extends CompositionBaseProps {}

interface PlanTier {
  id: string;
  name: string;
  summary: string;
  monthly: number;
  annual: number;
  seatsMax: number;
  eventMax: number;
  features: string[];
}

const PLANS: PlanTier[] = [
  { id: "starter", name: "Starter", summary: "For solo builders and prototypes", monthly: 29, annual: 23, seatsMax: 5, eventMax: 1, features: ["5 team seats", "1M monthly events", "7-day log retention"] },
  { id: "team", name: "Team", summary: "For product teams in production", monthly: 79, annual: 63, seatsMax: 25, eventMax: 15, features: ["25 team seats", "15M monthly events", "90-day log retention"] },
  { id: "enterprise", name: "Enterprise", summary: "Custom limits and SSO controls", monthly: 249, annual: 199, seatsMax: 200, eventMax: 100, features: ["200 team seats", "100M monthly events", "SAML SSO & audit stream"] },
];

interface InvoiceRow {
  id: string;
  date: string;
  amount: string;
  status: string;
  plan: string;
}

const INVOICES: InvoiceRow[] = [
  { id: "INV-2026-09", date: "Sep 01, 2026", amount: "$63.00", status: "Paid", plan: "Team (Annual)" },
  { id: "INV-2026-08", date: "Aug 01, 2026", amount: "$63.00", status: "Paid", plan: "Team (Annual)" },
  { id: "INV-2026-07", date: "Jul 01, 2026", amount: "$79.00", status: "Paid", plan: "Team (Monthly)" },
];

export function PlanBillingBlock(props: PlanBillingBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const billingCycle = signal("Annual (Save 20%)");
  const activePlan = signal("team");
  const billingEmail = signal("finance@acme.dev");
  const cardLast4 = signal("4242");
  const paymentOpen = signal(false);
  const editEmail = signal("finance@acme.dev");
  const editCard = signal("4242");
  const paymentErr = signal("");
  const selectedInvoice = signal<InvoiceRow>(INVOICES[0]);
  const invoiceOpen = signal(false);

  const findPlan = (id: string): PlanTier => PLANS.find((p) => p.id === id) || PLANS[1];
  const priceVal = (plan: PlanTier): number => (billingCycle.get() === "Annual (Save 20%)" ? plan.annual : plan.monthly);

  const saveBilling = () => {
    const em = editEmail.get().trim();
    const digits = editCard.get().trim();
    if (!em.includes("@") || digits.length !== 4) {
      paymentErr.set("Enter a valid billing email and 4-digit card suffix.");
      return;
    }
    paymentErr.set("");
    billingEmail.set(em);
    cardLast4.set(digits);
    paymentOpen.set(false);
    toasts.push("Updated billing details", { type: "success" });
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Subscription & quotas"
        subtitle="Switch billing cadence or compare tier allowances"
        trailing={
          <>
            <BlockButton
              label="Billing details"
              variant="secondary"
              onClick={() => {
                editEmail.set(billingEmail.get());
                editCard.set(cardLast4.get());
                paymentErr.set("");
                paymentOpen.set(true);
              }}
            />
            <BlockSegmented label="Billing interval" items={["Monthly", "Annual (Save 20%)"]} value={billingCycle} />
          </>
        }
      />

      <Grid columns={() => "repeat(auto-fit, minmax(180px, 1fr))"} style={{ gap: 12, w: "fill", minW: 0 }}>
        {PLANS.map((plan) => {
          const isCurrent = () => activePlan.get() === plan.id;
          return (
            <Column
              key={plan.id}
              style={() => ({
                position: "relative",
                w: "fill",
                minW: 180,
                p: 16,
                gap: 12,
                radius: 14,
                borderWidth: 1,
                borderColor: isCurrent() ? t().foreground : t().border,
                bg: isCurrent() ? t().surfaceMuted : t().surface,
                animate: { spring: "snappy", colors: true },
              })}
            >
              <Show when={isCurrent}>
                <Box style={{ position: "absolute", top: 12, right: 12 }}>
                  <Badge tone="neutral" size="small" pill>Current</Badge>
                </Box>
              </Show>
              <Column style={{ gap: 2, pr: 68 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 15, fontWeight: 500, noWrap: true })}>{plan.name}</Text>
                <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>{plan.summary}</Text>
              </Column>
              <Row style={{ direction: "horizontal", align: "baseline", gap: 4 }}>
                <Text
                  style={() => ({
                    fg: t().foreground,
                    fontSize: 28,
                    fontWeight: 500,
                    fontFeatures: "tnum",
                    letterSpacing: -0.5,
                    noWrap: true,
                  })}
                >
                  {() => `$${priceVal(plan)}`}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>/ mo</Text>
              </Row>
              <Column style={{ gap: 6, grow: 1 }}>
                {plan.features.map((feat) => (
                  <Row key={feat} style={{ direction: "horizontal", align: "center", gap: 6 }}>
                    <BlockIcon name="Check" size={13} tone="success" />
                    <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>{feat}</Text>
                  </Row>
                ))}
              </Column>
              <BlockButton
                label={() => (isCurrent() ? "Current plan" : `Select ${plan.name}`)}
                variant="secondary"
                disabled={isCurrent}
                style={{ w: "fill" }}
                onClick={() => {
                  activePlan.set(plan.id);
                  toasts.push(`Switched workspace plan to ${plan.name}`);
                }}
              />
            </Column>
          );
        })}
      </Grid>

      <Grid columns={() => "repeat(auto-fit, minmax(260px, 1fr))"} style={{ gap: 12, w: "fill", minW: 0 }}>
        <BlockMuted padding={14} radius={12} gap={8}>
          <BlockUsageMeter
            label="Active seats"
            value={19}
            max={() => findPlan(activePlan.get()).seatsMax}
            unit="seats"
            warnAt={0.8}
            dangerAt={0.95}
          />
        </BlockMuted>
        <BlockMuted padding={14} radius={12} gap={8}>
          <BlockUsageMeter
            label="Monthly events"
            value={12.6}
            max={() => findPlan(activePlan.get()).eventMax}
            unit="M"
            warnAt={0.8}
            dangerAt={0.95}
          />
        </BlockMuted>
      </Grid>

      <BlockMuted padding={10} gap={8} radius={10} style={{ px: 14 }}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: false })}>
            {() => `Visa ending in ${cardLast4.get()} · Invoices sent to ${billingEmail.get()}`}
          </Text>
          <Badge tone="success" size="small" pill>
            {() => `${findPlan(activePlan.get()).name} active`}
          </Badge>
        </Row>
      </BlockMuted>

      <UIArcScrollArea
        label="Recent invoices viewport"
        style={() => ({
          w: "fill",
          maxW: "fill",
          h: 180,
          minH: 0,
          p: 0,
          gap: 0,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        } as StyleSpec)}
      >
        <UIArcDataTable
          label="Recent invoices"
          columns={[
            {
              id: "invoice",
              header: "Invoice",
              sortable: false,
              accessor: (row: InvoiceRow) => row.id,
              render: (_v: unknown, row: InvoiceRow) => (
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFamily: "monospace", noWrap: true })}>
                  {row.id}
                </Text>
              ),
            },
            {
              id: "date",
              header: "Date",
              width: 120,
              sortable: false,
              accessor: (row: InvoiceRow) => row.date,
              render: (_v: unknown, row: InvoiceRow) => (
                <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>{row.date}</Text>
              ),
            },
            {
              id: "amount",
              header: "Amount",
              width: 90,
              align: "end",
              sortable: false,
              accessor: (row: InvoiceRow) => row.amount,
              render: (_v: unknown, row: InvoiceRow) => (
                <Text style={() => ({ fg: t().foreground, fontSize: 14, fontFeatures: "tnum", noWrap: true })}>{row.amount}</Text>
              ),
            },
            {
              id: "status",
              header: "Status",
              width: 84,
              align: "end",
              sortable: false,
              accessor: (row: InvoiceRow) => row.status,
              render: (_v: unknown, row: InvoiceRow) => (
                <Badge tone="success" size="small" pill>{row.status}</Badge>
              ),
            },
            {
              id: "receipt",
              header: "Receipt",
              width: 108,
              align: "end",
              sortable: false,
              accessor: (row: InvoiceRow) => row.id,
              render: (_v: unknown, row: InvoiceRow) => (
                <UIArcButton
                  label={"Receipt " + row.id}
                  text="Download"
                  variant="ghost"
                  size="small"
                  style={{ minH: 26, h: 26, px: 8, py: 0, radius: 8 }}
                  onClick={() => {
                    selectedInvoice.set(row);
                    invoiceOpen.set(true);
                  }}
                />
              ),
            },
          ]}
          rows={() => INVOICES}
          rowKey={(row: InvoiceRow) => row.id}
          style={{ w: "fill", maxW: "fill" }}
          headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
          headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
          rowStyle={() => ({ h: 42, minH: 42, bg: "#00000000", hover: { bg: t().surfaceHover } })}
          cellStyle={() => ({ px: 10, h: 42, minH: 42, fontSize: 14 })}
        />
      </UIArcScrollArea>

      <UIArcDialog
        open={invoiceOpen}
        onOpenChange={(open: boolean) => invoiceOpen.set(open)}
        title="Invoice receipt"
        label="Invoice receipt preview"
        showClose={false}
        style={{ w: 420, maxW: "fill" }}
        actions={
          <ModalActions>
            <BlockButton
              label="Copy receipt"
              variant="secondary"
              onClick={() => toasts.push("Copied receipt " + selectedInvoice.get().id, { type: "success" })}
            />
            <BlockButton label="Close" variant="primary" onClick={() => invoiceOpen.set(false)} />
          </ModalActions>
        }
      >
        <BlockPropertyList>
          <BlockKeyValue label="Invoice ID" value={() => selectedInvoice.get().id} />
          <BlockSeparator />
          <BlockKeyValue label="Issued" value={() => selectedInvoice.get().date} />
          <BlockSeparator />
          <BlockKeyValue label="Subscription" value={() => selectedInvoice.get().plan} />
          <BlockSeparator />
          <BlockKeyValue label="Payment method" value={() => `Visa •••• ${cardLast4.get()}`} />
          <BlockSeparator />
          <BlockKeyValue label="Billing email" value={() => billingEmail.get()} />
          <BlockSeparator />
          <BlockKeyValue label="Total paid" value={() => selectedInvoice.get().amount} />
        </BlockPropertyList>
      </UIArcDialog>

      <UIArcDialog
        open={paymentOpen}
        onOpenChange={(open: boolean) => paymentOpen.set(open)}
        title="Billing details"
        description="Update invoice recipient email and default payment card."
        label="Billing details dialog"
        showClose={false}
        style={{ w: 400, maxW: "fill" }}
        actions={
          <ModalActions>
            <BlockButton label="Cancel" variant="secondary" onClick={() => paymentOpen.set(false)} />
            <BlockButton label="Save billing" variant="primary" onClick={saveBilling} />
          </ModalActions>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <UIArcField label="Billing email" value={editEmail} />
          <UIArcField label="Card last 4 digits" value={editCard} />
          <FieldError error={paymentErr} />
        </Column>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
