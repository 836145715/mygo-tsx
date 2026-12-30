import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  Inset,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface HelpCenterScreenProps extends CompositionBaseProps {}

interface Article {
  id: string;
  category: string;
  title: string;
  summary: string;
  body: string;
}

const ARTICLES: Article[] = [
  {
    id: "a1",
    category: "Billing",
    title: "Update your payment method",
    summary: "Change the card used for your workspace subscription.",
    body: "Open Workspace settings, choose Plan & billing, then select Update payment method. Changes take effect on the next invoice cycle and are prorated automatically for annual plans.",
  },
  {
    id: "a2",
    category: "Billing",
    title: "Understand prorated plan changes",
    summary: "How upgrades and downgrades are billed mid-cycle.",
    body: "When you upgrade mid-cycle, we credit unused time on your current plan and charge the difference for the remainder of the billing period.",
  },
  {
    id: "a3",
    category: "Security",
    title: "Enforce two-factor authentication",
    summary: "Require 2FA for every workspace member.",
    body: "Enable Require two-factor auth in Workspace settings. Members without a second factor will be prompted to enroll the next time they sign in.",
  },
  {
    id: "a4",
    category: "API",
    title: "Rotate an API key safely",
    summary: "Create a new key before revoking the old one.",
    body: "From API keys & webhooks, create a new key and deploy it to your services. Once traffic is healthy, revoke the previous key to avoid downtime.",
  },
  {
    id: "a5",
    category: "API",
    title: "Verify webhook signatures",
    summary: "Check the event signature header before processing.",
    body: "Compute an HMAC over the raw request body using your webhook secret and compare it to the signature header in constant time.",
  },
];

export function HelpCenterScreen(props: HelpCenterScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const query = signal("");
  const category = signal("All");
  const selectedId = signal("a1");
  const feedback = signal("");
  const filtered = () => {
    const q = query.get().trim().toLowerCase();
    return ARTICLES.filter((article) => {
      const inCategory = category.get() === "All" || article.category === category.get();
      const matches =
        q === "" ||
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.body.toLowerCase().includes(q);
      return inCategory && matches;
    });
  };
  const active = () => filtered().find((a) => a.id === selectedId.get()) || filtered()[0];

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Help Center"
      subtitle="Guides and troubleshooting for your workspace"
      badge="Docs"
    >
      <UIArcInput
        label="Search help articles"
        placeholder="Search articles…"
        search
        value={query}
        style={{ w: "fill", minW: 0 }}
      />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
        <UIArcToggleGroup
          label="Article category"
          items={[
            { value: "All", label: "All" },
            { value: "Billing", label: "Billing" },
            { value: "Security", label: "Security" },
            { value: "API", label: "API" },
          ]}
          value={category}
          style={{ w: "fit" }}
        />
        <Badge tone="info" size="small">{() => `${filtered().length} articles`}</Badge>
      </Row>
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 230, minW: 0, gap: 6 })}>
          <For each={() => filtered()} key={(article: Article) => article.id}>
            {(article: Article) => (
              <SelectableRow
                label={`article-${article.title}`}
                active={() => selectedId.get() === article.id}
                onClick={() => {
                  selectedId.set(article.id);
                  feedback.set("");
                }}
                padding={8}
              >
                <Row style={{ gap: 6, align: "center", wrap: true }}>
                  <Badge tone="neutral" size="small">{article.category}</Badge>
                </Row>
                <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 500, lineHeight: 1.35, noWrap: false }}>
                  {article.title}
                </Text>
                <Text style={{ fg: t().textMuted, fontSize: 10, lineHeight: 1.35, noWrap: false }}>
                  {article.summary}
                </Text>
              </SelectableRow>
            )}
          </For>
          <Show when={() => filtered().length === 0}>
            <Text style={{ fg: t().textMuted, fontSize: 12, lineHeight: 1.4, noWrap: false }}>
              No articles match that search.
            </Text>
          </Show>
        </Column>
        <Show when={() => filtered().length > 0}>
          <Inset style={() => ({ gap: 8, grow: 1 })}>
            <SectionHeader
              title={() => active()?.title || "Article"}
              subtitle={() => active()?.category || ""}
              trailing={<Badge tone="info" size="small">Guide</Badge>}
            />
            <Text style={{ fg: t().textSecondary, fontSize: 12, fontWeight: 600, lineHeight: 1.45, noWrap: false }}>
              {() => active()?.summary || ""}
            </Text>
            <Text style={{ fg: t().textSecondary, fontSize: 12, lineHeight: 1.55, noWrap: false }}>
              {() => active()?.body || ""}
            </Text>
            <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
              <Text style={{ fg: t().textMuted, fontSize: 11, noWrap: true }}>
                Was this helpful?
              </Text>
              <UIArcButton
                label="Helpful yes"
                text="Yes"
                variant="secondary"
                size="small"
                onClick={() => feedback.set("Thanks — marked as helpful")}
              />
              <UIArcButton
                label="Helpful no"
                text="No"
                variant="ghost"
                size="small"
                onClick={() => feedback.set("Thanks — we will pass this to the docs team")}
              />
              <Text style={{ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 }}>
                {() => feedback.get()}
              </Text>
            </Row>
          </Inset>
        </Show>
      </Row>
    </ScreenFrame>
  );
}
