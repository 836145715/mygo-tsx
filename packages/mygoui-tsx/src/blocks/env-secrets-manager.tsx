import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface EnvSecretsManagerBlockProps extends CompositionBaseProps {}

interface EnvVar {
  id: string;
  key: string;
  value: string;
  scope: string;
}

const INITIAL_VARS: EnvVar[] = [
  { id: "db", key: "DATABASE_URL", value: "postgres://prod-db.internal:5432/app", scope: "Production" },
  { id: "stripe", key: "STRIPE_SECRET_KEY", value: "sk_live_51N8xQ2example", scope: "Production" },
  { id: "sentry", key: "SENTRY_DSN", value: "https://key@sentry.acme.test/42", scope: "Preview" },
];

export function EnvSecretsManagerBlock(props: EnvSecretsManagerBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const scope = signal("Production");
  const vars = signal<EnvVar[]>(INITIAL_VARS);
  const revealed: Record<string, Signal<boolean>> = {};
  for (const item of INITIAL_VARS) revealed[item.id] = signal(false);
  const newKey = signal("");
  const newValue = signal("");
  const status = signal("Secrets are encrypted at rest in this preview");
  const counter = signal(INITIAL_VARS.length);
  const toggleReveal = (id: string, key: string) => {
    if (!revealed[id]) revealed[id] = signal(true);
    revealed[id].set(!revealed[id].get());
    status.set(revealed[id].get() ? `Revealed ${key}` : `Hidden ${key}`);
  };
  const addVariable = () => {
    const key = newKey.get().trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    if (!key) {
      status.set("Enter a variable name to add");
      return;
    }
    const id = "v" + (counter.get() + 1);
    counter.set(counter.get() + 1);
    const value = newValue.get() || "••••••••";
    vars.update((list) => [...list, { id, key, value, scope: scope.get() }]);
    revealed[id] = signal(true);
    newKey.set("");
    newValue.set("");
    status.set(`Added ${key} to ${scope.get()}`);
  };
  const visibleVars = () => vars.get().filter((v) => v.scope === scope.get() || scope.get() === "All");

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Environment variables"
        subtitle="Encrypted secrets scoped per deployment environment"
        trailing={<Badge tone="info" size="small">{() => `${vars.get().length} variables`}</Badge>}
      />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcToggleGroup
          label="Environment scope"
          items={[
            { value: "Production", label: "Production" },
            { value: "Preview", label: "Preview" },
            { value: "All", label: "All" },
          ]}
          value={scope}
          style={{ w: "fit" }}
        />
      </Row>
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 4,
          p: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().borderSubtle,
          bg: t().surfaceMuted,
        })}
      >
        <For each={() => visibleVars()} key={(v: EnvVar) => v.id + ":" + v.scope}>
          {(item: EnvVar) => (
            <Row
              style={() => ({
                w: "fill",
                minW: 0,
                gap: 8,
                align: "center",
                justify: "spaceBetween",
                p: 8,
                radius: 8,
                bg: t().surface,
                wrap: false,
              })}
            >
              <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFamily: "monospace", noWrap: true })}>
                  {item.key}
                </Text>
                <Text
                  style={() => ({
                    fg: t().textMuted,
                    fontSize: 11,
                    fontFamily: "monospace",
                    noWrap: true,
                  })}
                >
                  {() => (revealed[item.id]?.get() ? item.value : "••••••••••••••••")}
                </Text>
              </Column>
              <Row style={{ gap: 6, align: "center", shrink: 0 }}>
                <Show when={() => !compact()}>
                  <Badge tone="neutral" size="small">{item.scope}</Badge>
                </Show>
                <UIArcButton
                  label={`Reveal ${item.key}`}
                  text={() => (revealed[item.id]?.get() ? "Hide" : "Reveal")}
                  variant="ghost"
                  size="small"
                  onClick={() => toggleReveal(item.id, item.key)}
                />
              </Row>
            </Row>
          )}
        </For>
      </Column>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
          ADD VARIABLE
        </Text>
        <Row
          style={() => ({
            w: "fill",
            minW: 0,
            gap: 8,
            align: "center",
            direction: compact() ? "vertical" : "horizontal",
            wrap: true,
          })}
        >
          <UIArcInput
            label="Variable name"
            placeholder="API_BASE_URL"
            value={newKey}
            style={() => ({ w: compact() ? "fill" : 180, minW: 0 })}
          />
          <UIArcInput
            label="Variable value"
            placeholder="https://api.acme.test"
            value={newValue}
            style={() => ({ w: compact() ? "fill" : 200, minW: 0, grow: 1 })}
          />
          <UIArcButton label="Add environment variable" text="Add variable" variant="secondary" size="small" onClick={addVariable} />
        </Row>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
          {() => status.get()}
        </Text>
      </Column>
    </Surface>
  );
}
