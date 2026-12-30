import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { HeadlessCopyButton } from "../headless/controls/index";
import { UIArcCheckbox } from "../uiarc/checkbox";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcField } from "../uiarc/field";
import { UIArcPopconfirm } from "../uiarc/popconfirm";
import { UIArcSwitch } from "../uiarc/switch";
import {
  BlockAlert,
  BlockButton,
  BlockEmptyState,
  BlockFrame,
  BlockHeaderBar,
  BlockIcon,
  BlockMuted,
  BlockSeparator,
  BlockToastOutlet,
  FieldError,
  ModalActions,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface ApiKeysWebhooksBlockProps extends CompositionBaseProps {}

interface ApiKeyItem {
  id: string;
  name: string;
  masked: string;
  full: string;
  lastUsed: string;
  scopes: string;
}

const INITIAL_KEYS: ApiKeyItem[] = [
  { id: "k-1", name: "CI / GitHub Actions", masked: "mgo_live_••••8f2a", full: "mgo_live_91f0c3a2b8f2a", lastUsed: "2m ago", scopes: "read, deploy" },
  { id: "k-2", name: "Telemetry Ingest", masked: "mgo_live_••••4d91", full: "mgo_live_77e1b0a1a4d91", lastUsed: "18m ago", scopes: "write" },
  { id: "k-3", name: "Read-only Billing Sync", masked: "mgo_live_••••1c07", full: "mgo_live_22a8d4e0b1c07", lastUsed: "3d ago", scopes: "read" },
];

export function ApiKeysWebhooksBlock(props: ApiKeysWebhooksBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const keys = signal<ApiKeyItem[]>(INITIAL_KEYS.map((k) => ({ ...k })));
  const createOpen = signal(false);
  const newKeyName = signal("");
  const scopeRead = signal(true);
  const scopeWrite = signal(false);
  const scopeDeploy = signal(false);
  const keyErr = signal("");
  let keySeq = 4;
  const hookBilling = signal(true);
  const hookDeploys = signal(true);
  const hookAudit = signal(false);
  const revealedKeyID = signal("");
  const freshSecretBanner = signal("");
  const deliveries = signal<string[]>([
    "200 OK · 41 ms · billing.invoice.paid -> https://hooks.acme.dev/billing",
  ]);

  const findKey = (id: string): ApiKeyItem => keys.get().find((k) => k.id === id) || INITIAL_KEYS[0];

  const openCreate = () => {
    newKeyName.set("");
    scopeRead.set(true);
    scopeWrite.set(false);
    scopeDeploy.set(false);
    keyErr.set("");
    createOpen.set(true);
  };

  const revokeKey = (id: string, name: string) => {
    keys.update((list) => list.filter((k) => k.id !== id));
    toasts.push("Revoked API key " + name);
  };

  const rotateKey = (id: string) => {
    keySeq++;
    const suffix = (0x4b00 + keySeq * 41).toString(16).padStart(4, "0");
    const full = "mgo_live_rotated_" + suffix;
    keys.update((list) =>
      list.map((k) =>
        k.id === id ? { ...k, masked: "mgo_live_••••" + suffix, full, lastUsed: "Rotated just now" } : k
      )
    );
    freshSecretBanner.set(full);
    toasts.push("Rotated key secret", { type: "success" });
  };

  const generateKey = () => {
    const lbl = newKeyName.get().trim();
    if (lbl === "") {
      keyErr.set("Enter a descriptive key label.");
      return;
    }
    const scopes: string[] = [];
    if (scopeRead.get()) scopes.push("read");
    if (scopeWrite.get()) scopes.push("write");
    if (scopeDeploy.get()) scopes.push("deploy");
    if (scopes.length === 0) {
      keyErr.set("Select at least one permission scope.");
      return;
    }
    keyErr.set("");
    keySeq++;
    const suffix = (0x3a00 + keySeq * 37).toString(16).padStart(4, "0");
    const full = "mgo_live_generated_" + suffix;
    keys.update((list) => [
      {
        id: `k-${keySeq}`,
        name: lbl,
        masked: "mgo_live_••••" + suffix,
        full,
        lastUsed: "Just now",
        scopes: scopes.join(", "),
      },
      ...list,
    ]);
    freshSecretBanner.set(full);
    createOpen.set(false);
    toasts.push("Created API key " + lbl);
  };

  const hooks = [
    { name: "Billing webhook", url: "https://hooks.acme.dev/billing", status: "99.9% delivered", tone: "success" as const, lat: "41 ms", sig: hookBilling },
    { name: "Deploys webhook", url: "https://hooks.acme.dev/deploys", status: "98.4% delivered", tone: "warning" as const, lat: "112 ms", sig: hookDeploys },
    { name: "Audit webhook", url: "https://hooks.acme.dev/audit", status: "99.7% delivered", tone: "success" as const, lat: "36 ms", sig: hookAudit },
  ];

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="API keys"
        subtitle="Scoped credentials with masked display, one-click copy, and guarded revocation"
        trailing={
          <BlockButton
            label="Create key"
            variant="primary"
            leading={<BlockIcon name="Plus" size={14} />}
            onClick={openCreate}
          />
        }
      />

      <Show when={() => freshSecretBanner.get() !== ""}>
        <BlockAlert
          tone="info"
          title="One-time key secret generated"
          description={() => `Copy ${freshSecretBanner.get()} now; full secret is hidden on reload.`}
          dismissible={true}
          onDismiss={() => freshSecretBanner.set("")}
        />
      </Show>

      <Show
        when={() => keys.get().length > 0}
        fallback={
          <BlockEmptyState
            title="No active API keys"
            description="Create a scoped API key to authenticate CI workers or telemetry collectors."
            action={<BlockButton label="Create key" variant="primary" onClick={openCreate} />}
          />
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 8 }}>
          <For each={() => keys.get()} key={(k: ApiKeyItem) => k.id}>
            {(k: ApiKeyItem) => (
              <BlockMuted padding={12} gap={8} radius={12} style={{ px: 14 }}>
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 10 }}>
                  <Column style={{ minW: 180, grow: 1, gap: 3 }}>
                    <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>{k.name}</Text>
                      <Badge tone="neutral" size="small" pill>{k.scopes}</Badge>
                    </Row>
                    <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
                      <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFamily: "monospace", noWrap: true })}>
                        {() => (revealedKeyID.get() === k.id ? findKey(k.id).full : findKey(k.id).masked)}
                      </Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
                        {"Last used " + k.lastUsed}
                      </Text>
                    </Row>
                  </Column>
                  <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
                    <BlockButton
                      label={() => (revealedKeyID.get() === k.id ? "Hide" : "Reveal")}
                      variant="ghost"
                      onClick={() => {
                        if (revealedKeyID.get() === k.id) revealedKeyID.set("");
                        else revealedKeyID.set(k.id);
                      }}
                    />
                    <BlockButton label="Rotate" variant="ghost" onClick={() => rotateKey(k.id)} />
                    <HeadlessCopyButton
                      text={() => findKey(k.id).full}
                      label="Copy"
                      copiedLabel="Copied"
                      onCopy={(txt: string) => toasts.push("Copied key secret: " + txt)}
                      render={(state) => (
                        <BlockButton
                          label={() => state.label()}
                          variant="secondary"
                          onClick={state.copy}
                        />
                      )}
                    />
                    <UIArcPopconfirm
                      triggerLabel="Revoke"
                      title={`Revoke ${k.name}?`}
                      message="Clients using this key will receive HTTP 401 immediately."
                      confirmLabel="Revoke"
                      destructive={true}
                      anchorStyle={() => ({
                        bg: "#00000000",
                        fg: t().textSecondary,
                        borderWidth: 0,
                        fontSize: 12,
                        fontWeight: 500,
                        h: 28,
                        minH: 28,
                        px: 8,
                        py: 0,
                        radius: 8,
                      })}
                      onConfirm={() => revokeKey(k.id, k.name)}
                    />
                  </Row>
                </Row>
              </BlockMuted>
            )}
          </For>
        </Column>
      </Show>

      <BlockSeparator />

      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: false })}>
        Webhook endpoints
      </Text>
      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        {hooks.map((h) => (
          <Column
            key={h.name}
            style={() => ({
              w: "fill",
              minW: 0,
              p: 10,
              px: 14,
              gap: 8,
              radius: 12,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
            })}
          >
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
              <Column style={{ minW: 180, grow: 1, gap: 2 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontFamily: "monospace", noWrap: true })}>{h.url}</Text>
                <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
                  <Show when={() => h.sig.get()} fallback={<Badge tone="neutral" size="small" pill>Paused</Badge>}>
                    <Badge tone={h.tone} size="small" pill>{h.status}</Badge>
                  </Show>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
                    {() => (h.sig.get() ? h.lat : "—")}
                  </Text>
                </Row>
              </Column>
              <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
                <BlockButton
                  label="Test"
                  labelProp={"Test " + h.name}
                  variant="secondary"
                  disabled={() => !h.sig.get()}
                  onClick={() => {
                    const entry = `200 OK · ${h.lat} · ping -> ${h.url}`;
                    deliveries.update((list) => [entry, ...list]);
                    toasts.push("Delivered test event to " + h.name, { type: "success" });
                  }}
                />
                <UIArcSwitch
                  label="Enabled"
                  trackLabel={"Enable " + h.name}
                  checked={h.sig}
                  style={{ p: 0, px: 0 }}
                />
              </Row>
            </Row>
          </Column>
        ))}
      </Column>

      <BlockMuted padding={10} gap={4} radius={10} style={{ px: 14 }}>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
          Recent webhook deliveries
        </Text>
        <For each={() => deliveries.get().slice(0, 3)} key={(line: string) => line}>
          {(line: string) => (
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFamily: "monospace", noWrap: true })}>{line}</Text>
          )}
        </For>
      </BlockMuted>

      <UIArcDialog
        open={createOpen}
        onOpenChange={(open: boolean) => createOpen.set(open)}
        title="Create API key"
        description="Generate a scoped token with explicit capability permissions."
        label="Create API key dialog"
        showClose={false}
        style={{ w: 420, maxW: "fill" }}
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <UIArcField
              label="Key label"
              placeholder="e.g. Staging Worker"
              value={newKeyName}
              onChange={(v: string) => {
                newKeyName.set(v);
                keyErr.set("");
              }}
            />
            <FieldError error={keyErr} />
          </Column>
          <Column style={{ gap: 6 }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>Permissions</Text>
            <UIArcCheckbox label="Read metrics & audit logs" checked={scopeRead} />
            <UIArcCheckbox label="Ingest events & webhooks" checked={scopeWrite} />
            <UIArcCheckbox label="Trigger & rollback deployments" checked={scopeDeploy} />
          </Column>
          <ModalActions>
            <BlockButton label="Cancel" variant="secondary" onClick={() => createOpen.set(false)} />
            <BlockButton label="Generate key" variant="primary" onClick={generateKey} />
          </ModalActions>
        </Column>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
