import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcCodeBlock } from "../uiarc/code-block";
import { UIArcField } from "../uiarc/field";
import { UIArcNumberField } from "../uiarc/number-field";
import { Badge } from "../components/badge";
import type { BadgeTone } from "../theme";
import {
  DialogButton,
  KeyValue,
  PillOption,
  PropertyList,
  ScreenCard,
  ScreenDialog,
  ScreenField,
  ScreenSelectField,
  ScreenShell,
  ScreenSurface,
  Separator,
  SidebarItem,
  SplitLayout,
  TitleButton,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface InvoiceStudioScreenProps extends CompositionBaseProps {}

interface InvoiceLine {
  id: string;
  desc: string;
  qty: number;
  price: number;
}

interface InvoiceDoc {
  id: string;
  number: string;
  client: string;
  status: string;
  currency: string;
  taxPct: number;
  discount: number;
  lines: InvoiceLine[];
}

const INITIAL_INVOICES: InvoiceDoc[] = [
  {
    id: "inv-104", number: "INV-2026-104", client: "Nordic Freight AB", status: "Draft", currency: "USD", taxPct: 8, discount: 100,
    lines: [
      { id: "li-1", desc: "Enterprise Platform License", qty: 1, price: 1800 },
      { id: "li-2", desc: "Dedicated EU Region Cluster", qty: 2, price: 450 },
      { id: "li-3", desc: "SAML SSO & Audit Stream", qty: 1, price: 149 },
    ],
  },
  {
    id: "inv-103", number: "INV-2026-103", client: "Kestrel Labs Inc.", status: "Sent", currency: "USD", taxPct: 0, discount: 0,
    lines: [
      { id: "li-4", desc: "Growth Plan (25 seats)", qty: 1, price: 490 },
      { id: "li-5", desc: "Overage events (12M)", qty: 12, price: 15 },
    ],
  },
  {
    id: "inv-102", number: "INV-2026-102", client: "Veridian Bio GmbH", status: "Overdue", currency: "EUR", taxPct: 19, discount: 0,
    lines: [{ id: "li-6", desc: "Scale Telemetry Tier", qty: 1, price: 980 }],
  },
  {
    id: "inv-101", number: "INV-2026-101", client: "Aether Robotics", status: "Paid", currency: "USD", taxPct: 8, discount: 50,
    lines: [{ id: "li-7", desc: "Scale Telemetry Tier", qty: 1, price: 1150 }],
  },
];

function currencySym(cur: string): string {
  if (cur === "EUR") return "€";
  if (cur === "GBP") return "£";
  return "$";
}

function calcTotals(inv: InvoiceDoc): { sub: number; tax: number; total: number } {
  let sub = 0;
  for (const l of inv.lines) sub += l.qty * l.price;
  const net = Math.max(0, sub - inv.discount);
  const tax = net * (inv.taxPct / 100);
  return { sub, tax, total: net + tax };
}

function statusTone(st: string): BadgeTone {
  if (st === "Paid") return "success";
  if (st === "Overdue") return "danger";
  if (st === "Sent") return "sky";
  return "neutral";
}

/** Source invoice studio: Invoices billing workspace (screens_commerce_inbox.go). */
export function InvoiceStudioScreen(props: InvoiceStudioScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const statusFilter = signal("All");
  const collapsed = signal(false);
  const activeInvID = signal("inv-104");
  const exportOpen = signal(false);
  const invoices = signal<InvoiceDoc[]>(INITIAL_INVOICES);
  let nextInvSeq = 105;
  let nextLineSeq = 8;

  const filteredIDs = (): string[] => {
    const st = statusFilter.get();
    return invoices
      .get()
      .filter((inv) => st === "All" || inv.status === st)
      .map((inv) => inv.id);
  };
  const findInv = (id: string): InvoiceDoc | undefined => invoices.get().find((inv) => inv.id === id);
  const currentInv = (): InvoiceDoc | undefined => {
    const direct = findInv(activeInvID.get());
    if (direct) return direct;
    const vis = filteredIDs();
    if (vis.length > 0) return findInv(vis[0]);
    return undefined;
  };
  const mutateInv = (id: string, fn: (d: InvoiceDoc) => void) => {
    invoices.set(
      invoices.get().map((inv) => {
        if (inv.id !== id) return inv;
        const copy: InvoiceDoc = { ...inv, lines: inv.lines.map((l) => ({ ...l })) };
        fn(copy);
        return copy;
      })
    );
  };

  const addDraft = () => {
    const id = `inv-${nextInvSeq}`;
    const number = `INV-2026-${nextInvSeq}`;
    nextInvSeq += 1;
    nextLineSeq += 1;
    const doc: InvoiceDoc = {
      id,
      number,
      client: "Acme Workspace",
      status: "Draft",
      currency: "USD",
      taxPct: 8,
      discount: 0,
      lines: [{ id: `li-${nextLineSeq}`, desc: "Platform Subscription", qty: 1, price: 299 }],
    };
    invoices.set([doc, ...invoices.get()]);
    activeInvID.set(id);
    statusFilter.set("All");
  };

  const cur = () => currentInv();

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={660}
        sidebarWidth={194}
        collapseSignal={collapsed}
        toggleLabel="Toggle inbox sidebar"
        brandIcon="Receipt"
        brandName="Invoices"
        scrollContent
        scrollLabel="Invoice studio workspace"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        sidebarFooter={
          <UIArcButton text="+ New draft" variant="secondary" size="small" onClick={addDraft} style={{ w: "fill" }} />
        }
        titleLeading={
          <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
            {() => {
              const inv = currentInv();
              return inv ? inv.number : "Invoice studio";
            }}
          </Text>
        }
        trailing={
          <>
            <TitleButton text="Export" disabled={() => !currentInv()} onClick={() => exportOpen.set(true)} />
            <TitleButton
              text={() => (currentInv() && currentInv()!.status === "Paid" ? "Paid ✓" : "Mark paid")}
              variant="primary"
              disabled={() => !currentInv() || currentInv()!.status === "Paid"}
              onClick={() => {
                const inv = currentInv();
                if (!inv) return;
                mutateInv(inv.id, (d) => {
                  d.status = "Paid";
                });
                toasts.push({ title: "Recorded payment for " + inv.number, tone: "success" });
              }}
            />
          </>
        }
        sidebar={
          <>
            <SidebarItem label="All" text="All invoices" icon="Layers" active={() => statusFilter.get() === "All"} onClick={() => statusFilter.set("All")} />
            <SidebarItem label="Draft" icon="FilePen" active={() => statusFilter.get() === "Draft"} onClick={() => statusFilter.set("Draft")} />
            <SidebarItem label="Sent" icon="Send" active={() => statusFilter.get() === "Sent"} onClick={() => statusFilter.set("Sent")} />
            <SidebarItem label="Overdue" icon="TriangleAlert" active={() => statusFilter.get() === "Overdue"} onClick={() => statusFilter.set("Overdue")} />
            <SidebarItem label="Paid" icon="CircleCheck" active={() => statusFilter.get() === "Paid"} onClick={() => statusFilter.set("Paid")} />
          </>
        }
        content={
          <Column style={{ w: "fill", minW: 0, p: 12, px: 14, gap: 12 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 6 }}>
              <For each={() => filteredIDs()} key={(invID: string) => invID}>
                {(invID: string) => {
                  const inv = findInv(invID);
                  if (!inv) return null;
                  return (
                    <PillOption
                      label={`${inv.number} · ${inv.client}`}
                      active={() => currentInv()?.id === invID}
                      onClick={() => activeInvID.set(invID)}
                    />
                  );
                }}
              </For>
            </Row>

            <Show when={() => !!currentInv()}>
              <SplitLayout
                padding={16}
                gap={14}
                mainBasis={350}
                inspectorBasis={260}
                main={
                  <For
                    each={() => {
                      const inv = currentInv();
                      if (!inv) return [""];
                      return [`${inv.id}:${inv.currency}:${Math.round(inv.taxPct)}:${Math.round(inv.discount)}:${inv.lines.length}`];
                    }}
                    key={(k: string) => k}
                  >
                    {(_k: string) => {
                      const inv = currentInv();
                      if (!inv) return null;
                      return (
                        <InvoiceEditor
                          inv={inv}
                          getInv={() => findInv(inv.id)}
                          mutate={(fn) => mutateInv(inv.id, fn)}
                          addLine={() => {
                            nextLineSeq += 1;
                            mutateInv(inv.id, (d) => {
                              d.lines = [
                                ...d.lines,
                                { id: `li-${nextLineSeq}`, desc: "Custom engineering hours", qty: 2, price: 180 },
                              ];
                            });
                          }}
                        />
                      );
                    }}
                  </For>
                }
                inspector={
                  <ScreenCard
                    title="Live invoice preview"
                    trailing={
                      <For each={() => [currentInv()?.status || ""]} key={(st: string) => st}>
                        {(st: string) => (
                          <Badge tone={statusTone(st)} size="small" pill>{st}</Badge>
                        )}
                      </For>
                    }
                  >
                    <PropertyList>
                      <KeyValue label="Invoice #" value={() => currentInv()?.number || ""} />
                      <Separator />
                      <KeyValue label="Billed to" value={() => currentInv()?.client || ""} />
                      <Separator />
                      <KeyValue
                        label="Subtotal"
                        value={() => {
                          const inv = cur();
                          if (!inv) return "";
                          const { sub } = calcTotals(inv);
                          return `${currencySym(inv.currency)}${sub.toFixed(2)}`;
                        }}
                      />
                      <Separator />
                      <KeyValue
                        label="Discount"
                        value={() => {
                          const inv = cur();
                          if (!inv) return "";
                          return `-${currencySym(inv.currency)}${inv.discount.toFixed(2)}`;
                        }}
                      />
                      <Separator />
                      <KeyValue
                        label="Tax"
                        value={() => {
                          const inv = cur();
                          if (!inv) return "";
                          const { tax } = calcTotals(inv);
                          return `${currencySym(inv.currency)}${tax.toFixed(2)} (${Math.round(inv.taxPct)}%)`;
                        }}
                      />
                    </PropertyList>
                    <ScreenSurface muted padding={10} gap={0} radius={10} style={{ px: 12 }}>
                      <Row style={{ w: "fill", direction: "horizontal", align: "baseline", justify: "spaceBetween" }}>
                        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
                          Total due
                        </Text>
                        <Text style={() => ({ fg: t().foreground, fontSize: 20, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                          {() => {
                            const inv = cur();
                            if (!inv) return "";
                            const { total } = calcTotals(inv);
                            return `${currencySym(inv.currency)}${total.toFixed(2)} ${inv.currency}`;
                          }}
                        </Text>
                      </Row>
                    </ScreenSurface>
                  </ScreenCard>
                }
              />
            </Show>
          </Column>
        }
      />

      <ScreenDialog open={exportOpen} title="Invoice summary" label="Invoice export summary" width={400}>
        <For
          each={() => {
            const inv = currentInv();
            if (!inv) return [""];
            return [`${inv.id}:${inv.lines.length}:${Math.round(inv.taxPct)}:${Math.round(inv.discount)}`];
          }}
          key={(k: string) => k}
        >
          {(_k: string) => {
            const inv = currentInv();
            if (!inv) return null;
            const { sub, tax, total } = calcTotals(inv);
            const sym = currencySym(inv.currency);
            const summary = `${inv.number} · ${inv.client}\nSubtotal: ${sym}${sub.toFixed(2)}\nDiscount: -${sym}${inv.discount.toFixed(2)}\nTax (${Math.round(inv.taxPct)}%): ${sym}${tax.toFixed(2)}\nTotal due: ${sym}${total.toFixed(2)} ${inv.currency}`;
            return (
              <Column style={{ w: "fill", minW: 0, gap: 12 }}>
                <UIArcCodeBlock
                  code={summary}
                  filename={inv.number + ".txt"}
                  language="text"
                  showLineNumbers={false}
                />
                <Row style={{ w: "fill", direction: "horizontal", justify: "end" }}>
                  <DialogButton text="Done" variant="primary" onClick={() => exportOpen.set(false)} />
                </Row>
              </Column>
            );
          }}
        </For>
      </ScreenDialog>
    </>
  );
}

function InvoiceEditor(props: {
  inv: InvoiceDoc;
  getInv: () => InvoiceDoc | undefined;
  mutate: (fn: (d: InvoiceDoc) => void) => void;
  addLine: () => void;
}) {
  const { t } = useScreenKit();
  const inv0 = props.inv;
  const live = () => props.getInv() || inv0;
  const clientSig = signal(inv0.client);
  const curSig = signal(inv0.currency);
  const taxSig = signal(inv0.taxPct);
  const discSig = signal(inv0.discount);
  return (
    <ScreenCard title="Invoice editor">
      <ScreenField
        label="Customer"
        value={clientSig}
        onSubmit={() =>
          props.mutate((d) => {
            d.client = clientSig.get();
          })
        }
      />
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 8 }}>
        <Column style={{ grow: 110, minW: 90 }}>
          <ScreenSelectField
            label="Currency"
            options={["USD", "EUR", "GBP"]}
            value={curSig}
            onChange={(v) =>
              props.mutate((d) => {
                d.currency = v;
              })
            }
          />
        </Column>
        <Column style={{ grow: 136, minW: 110 }}>
          <UIArcField label="Tax rate">
            <UIArcNumberField
              label="Tax rate"
              value={taxSig}
              min={0}
              max={25}
              step={1}
              onChange={(v) =>
                props.mutate((d) => {
                  d.taxPct = v;
                })
              }
              style={{ w: "fill", maxW: "fill", h: 34, minH: 34 }}
            />
          </UIArcField>
        </Column>
        <Column style={{ grow: 148, minW: 110 }}>
          <UIArcField label="Discount">
            <UIArcNumberField
              label="Discount amount"
              value={discSig}
              min={0}
              max={500}
              step={25}
              onChange={(v) =>
                props.mutate((d) => {
                  d.discount = v;
                })
              }
              style={{ w: "fill", maxW: "fill", h: 34, minH: 34 }}
            />
          </UIArcField>
        </Column>
      </Row>

      <Separator />
      <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
          Line items
        </Text>
        <UIArcButton
          text="+ Add item"
          variant="secondary"
          size="small"
          onClick={props.addLine}
          style={{ minH: 28, h: 28, px: 9, radius: 8, fontSize: 12 }}
        />
      </Row>

      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <For each={() => live().lines} key={(line: InvoiceLine) => line.id}>
          {(line: InvoiceLine) => (
            <InvoiceLineRow line={line} currency={live().currency} mutate={props.mutate} />
          )}
        </For>
      </Column>
    </ScreenCard>
  );
}

function InvoiceLineRow(props: {
  line: InvoiceLine;
  currency: string;
  mutate: (fn: (d: InvoiceDoc) => void) => void;
}) {
  const { t } = useScreenKit();
  const line = props.line;
  const qtySig = signal(line.qty);
  const sym = currencySym(props.currency);
  return (
    <ScreenSurface muted padding={8} gap={0} radius={8} style={{ px: 10 }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
        <Column style={{ grow: 140, minW: 0 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
            {line.desc}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
            {`${Math.round(line.qty)} × ${sym}${line.price.toFixed(2)}`}
          </Text>
        </Column>
        <UIArcNumberField
          label="Quantity"
          value={qtySig}
          min={1}
          max={99}
          step={1}
          onChange={(v) =>
            props.mutate((d) => {
              d.lines = d.lines.map((l) => (l.id === line.id ? { ...l, qty: v } : l));
            })
          }
          style={{ w: 116, maxW: 116, shrink: 0, h: 32, minH: 32 }}
        />
        <UIArcButton
          text="Remove"
          variant="ghost"
          size="small"
          onClick={() =>
            props.mutate((d) => {
              d.lines = d.lines.filter((l) => l.id !== line.id);
            })
          }
          style={{ minH: 28, h: 28, px: 8, radius: 8, fontSize: 12 }}
        />
      </Row>
    </ScreenSurface>
  );
}
