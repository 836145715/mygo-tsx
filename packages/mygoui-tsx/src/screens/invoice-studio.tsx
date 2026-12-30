import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcField } from "../uiarc/field";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  LabelValue,
  SectionHeader,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface InvoiceStudioScreenProps extends CompositionBaseProps {}

interface LineItem {
  id: string;
  description: string;
  qty: number;
  price: number;
}

const INITIAL_ITEMS: LineItem[] = [
  { id: "l1", description: "Design system audit", qty: 1, price: 2400 },
  { id: "l2", description: "Dashboard implementation", qty: 3, price: 850 },
];

export function InvoiceStudioScreen(props: InvoiceStudioScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const client = signal("Northwind Traders");
  const email = signal("billing@northwind.test");
  const items = signal<LineItem[]>(INITIAL_ITEMS);
  const status = signal("Draft");
  const notice = signal("Invoice #INV-2048 ready to edit");
  const counter = signal(INITIAL_ITEMS.length);
  const subtotal = () => items.get().reduce((sum, item) => sum + item.qty * item.price, 0);
  const tax = () => Math.round(subtotal() * 0.08);
  const total = () => subtotal() + tax();
  const money = (value: number) => "$" + value.toLocaleString("en-US");
  const addItem = () => {
    const next = counter.get() + 1;
    counter.set(next);
    items.update((list) => [
      ...list,
      { id: "l" + next, description: "Support retainer", qty: 1, price: 650 },
    ]);
    notice.set("Added Support retainer line item");
  };
  const removeItem = (id: string) => {
    items.update((list) => list.filter((item) => item.id !== id));
    notice.set("Removed line item from invoice");
  };

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Invoice studio"
      subtitle="Invoice #INV-2048 · Acme Studio"
      badge="Draft"
      trailing={
        <UIArcToggleGroup
          label="Invoice status"
          items={[
            { value: "Draft", label: "Draft" },
            { value: "Sent", label: "Sent" },
            { value: "Paid", label: "Paid" },
          ]}
          value={status}
          style={{ w: "fit" }}
        />
      }
    >
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <SectionHeader
            title="Bill to"
            subtitle="Customer and contact details"
            trailing={<DynamicBadge tone={() => (status.get() === "Paid" ? "success" : status.get() === "Sent" ? "info" : "warning")} size="small">{() => status.get()}</DynamicBadge>}
          />
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              gap: 8,
              align: "end",
              direction: compact() ? "vertical" : "horizontal",
            })}
          >
            <UIArcField label="Client" value={client} style={{ w: "fill", minW: 0, grow: 1 }} />
            <UIArcField label="Billing email" value={email} style={{ w: "fill", minW: 0, grow: 1 }} />
          </Row>
          <Inset style={() => ({ gap: 8, p: 10 })}>
            <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
              <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
                LINE ITEMS
              </Text>
              <Badge tone="neutral" size="small">{() => `${items.get().length} items`}</Badge>
            </Row>
            <For each={() => items.get()} key={(item: LineItem) => item.id}>
              {(item: LineItem) => (
                <Row
                  style={() => ({
                    w: "fill",
                    minW: 0,
                    gap: 8,
                    align: "center",
                    justify: "spaceBetween",
                    p: 8,
                    radius: 9,
                    borderWidth: 1,
                    borderColor: t().borderSubtle,
                    bg: t().surface,
                    wrap: true,
                  })}
                >
                  <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                    <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false }}>
                      {item.description}
                    </Text>
                    <Text style={{ fg: t().textMuted, fontSize: 10, fontFeatures: "tnum", noWrap: true }}>
                      {`${item.qty} × ${money(item.price)}`}
                    </Text>
                  </Column>
                  <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 600, fontFeatures: "tnum", noWrap: true }}>
                    {money(item.qty * item.price)}
                  </Text>
                  <UIArcButton
                    label={`Remove ${item.description}`}
                    text="Remove"
                    variant="ghost"
                    size="small"
                    onClick={() => removeItem(item.id)}
                  />
                </Row>
              )}
            </For>
            <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
              <UIArcButton label="Add invoice line item" text="Add line item" variant="secondary" size="small" onClick={addItem} />
            </Row>
          </Inset>
          <Text style={{ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false }}>
            {() => notice.get()}
          </Text>
        </Column>
        <Column
          style={() => ({
            w: compact() ? "fill" : 210,
            minW: 0,
            p: 12,
            gap: 8,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surfaceMuted,
          })}
        >
          <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
            SUMMARY
          </Text>
          <LabelValue label="Subtotal" value={() => money(subtotal())} />
          <LabelValue label="Tax (8%)" value={() => money(tax())} />
          <Separator />
          <LabelValue label="Total due" value={() => money(total())} />
          <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", justify: "spaceBetween", wrap: true }}>
            <Text style={{ fg: t().textMuted, fontSize: 11, noWrap: true }}>Due date</Text>
            <Text style={{ fg: t().foreground, fontSize: 11, fontWeight: 500, noWrap: true }}>Apr 15, 2026</Text>
          </Row>
          <UIArcButton
            label="Download invoice PDF"
            text="Download PDF"
            variant="primary"
            size="small"
            style={{ w: "fill" }}
            onClick={() => {
              status.set("Sent");
              notice.set("Exported invoice #INV-2048 as PDF and marked Sent");
            }}
          />
          <Badge tone="success" size="small" dot>Net 30 terms</Badge>
        </Column>
      </Row>
    </ScreenFrame>
  );
}
