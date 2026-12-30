import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcField } from "../uiarc/field";
import { UIArcSwitch } from "../uiarc/switch";
import {
  type CompositionBaseProps,
  DynamicBadge,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface ApiKeysWebhooksBlockProps extends CompositionBaseProps {}

interface ApiKey {
  id: string;
  label: string;
  prefix: string;
  secret: string;
  created: string;
}

const INITIAL_KEYS: ApiKey[] = [
  { id: "k1", label: "Production ingest", prefix: "sk_live_7f2a", secret: "sk_live_7f2a9c41d8e2b6", created: "Jan 12, 2026" },
  { id: "k2", label: "Staging integration", prefix: "sk_test_2b81", secret: "sk_test_2b81a7c0f4d9e1", created: "Feb 03, 2026" },
];

export function ApiKeysWebhooksBlock(props: ApiKeysWebhooksBlockProps = {}) {
  const { t } = useCompositionView();
  const keys = signal<ApiKey[]>(INITIAL_KEYS);
  const revealed: Record<string, ReturnType<typeof signal<boolean>>> = {};
  for (const key of INITIAL_KEYS) revealed[key.id] = signal(false);
  const webhookUrl = signal("https://hooks.acme.test/events");
  const webhookEnabled = signal(true);
  const testStatus = signal("Webhook enabled · last delivery 2 min ago");
  const keyCounter = signal(INITIAL_KEYS.length);
  const createKey = () => {
    const next = keyCounter.get() + 1;
    keyCounter.set(next);
    const id = "k" + next;
    const prefix = "sk_live_9c" + next;
    keys.update((list) => [
      ...list,
      {
        id,
        label: "New integration key",
        prefix,
        secret: prefix + "7d4f2a8b1e6c",
        created: "Just now",
      },
    ]);
    revealed[id] = signal(true);
    testStatus.set("New API key created and revealed");
  };
  const toggleReveal = (id: string) => {
    if (!revealed[id]) revealed[id] = signal(true);
    revealed[id].set(!revealed[id].get());
    testStatus.set(revealed[id].get() ? "Secret revealed" : "Secret hidden");
  };
  const sendTest = () => {
    testStatus.set(webhookEnabled.get() ? "Test webhook delivered · 204 No Content" : "Enable the webhook before sending a test");
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="API keys & webhooks"
        subtitle="Rotate credentials and verify event delivery"
        trailing={<DynamicBadge tone={() => (webhookEnabled.get() ? "success" : "warning")} size="small" dot>{() => (webhookEnabled.get() ? "Live" : "Paused")}</DynamicBadge>}
      />
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
          SECRET KEYS
        </Text>
        <For each={() => keys.get()} key={(k: ApiKey) => k.id}>
          {(key: ApiKey) => (
            <Row
              style={() => ({
                w: "fill",
                minW: 0,
                gap: 8,
                align: "center",
                justify: "spaceBetween",
                p: 10,
                radius: 10,
                borderWidth: 1,
                borderColor: t().borderSubtle,
                bg: t().surfaceMuted,
                wrap: true,
              })}
            >
              <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                  {key.label}
                </Text>
                <Text
                  style={() => ({
                    fg: t().textSecondary,
                    fontSize: 11,
                    fontFamily: "monospace",
                    noWrap: true,
                  })}
                >
                  {() => (revealed[key.id]?.get() ? key.secret : key.prefix + "••••••••••••")}
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                  Created {key.created}
                </Text>
              </Column>
              <Row style={{ gap: 6, align: "center", shrink: 0 }}>
                <UIArcButton
                  label={`Reveal ${key.label}`}
                  text={() => (revealed[key.id]?.get() ? "Hide" : "Reveal")}
                  variant="ghost"
                  size="small"
                  onClick={() => toggleReveal(key.id)}
                />
                <Badge tone="neutral" size="small">Read / write</Badge>
              </Row>
            </Row>
          )}
        </For>
        <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
          <UIArcButton label="Create API key" text="Create key" variant="secondary" size="small" onClick={createKey} />
        </Row>
      </Column>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
          <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
            WEBHOOK ENDPOINT
          </Text>
          <Badge tone="info" size="small">POST</Badge>
        </Row>
        <UIArcField label="Endpoint URL" placeholder="https://hooks.example.com/events" value={webhookUrl} />
        <UIArcSwitch
          label="Deliver events"
          description="Send deployment and billing events to this endpoint"
          checked={webhookEnabled}
        />
        <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
          <UIArcButton label="Send test webhook" text="Send test" variant="secondary" size="small" onClick={sendTest} />
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
            {() => testStatus.get()}
          </Text>
        </Row>
      </Column>
    </Surface>
  );
}
