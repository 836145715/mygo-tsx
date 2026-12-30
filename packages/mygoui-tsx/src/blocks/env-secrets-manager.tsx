import { Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessCopyButton } from "../headless/controls/index";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcDialog } from "../uiarc/dialog";
import { UIArcField } from "../uiarc/field";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSearchInput } from "../uiarc/search-input";
import { UIArcTextArea } from "../uiarc/text-area";
import {
  BlockButton,
  BlockEmptyState,
  BlockFrame,
  BlockHeaderBar,
  BlockMuted,
  BlockSegmented,
  BlockToastOutlet,
  FieldError,
  ModalActions,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface EnvSecretsManagerBlockProps extends CompositionBaseProps {}

interface EnvVar {
  id: string;
  env: string;
  key: string;
  value: string;
  updated: string;
}

const ENVS = ["Development", "Staging", "Production"];
const INITIAL_VARS: EnvVar[] = [
  { id: "e-1", env: "Development", key: "DATABASE_URL", value: "postgres://localhost:5432/app_dev", updated: "2d ago" },
  { id: "e-2", env: "Development", key: "STRIPE_KEY", value: "sk_test_51P9xDemoDev", updated: "5d ago" },
  { id: "e-3", env: "Development", key: "LOG_LEVEL", value: "debug", updated: "1w ago" },
  { id: "e-4", env: "Staging", key: "DATABASE_URL", value: "postgres://stg-db.internal/app", updated: "1d ago" },
  { id: "e-5", env: "Staging", key: "STRIPE_KEY", value: "sk_test_51P9xDemoStg", updated: "3d ago" },
  { id: "e-6", env: "Staging", key: "FEATURE_FLAGS_URL", value: "https://flags.staging.internal", updated: "6h ago" },
  { id: "e-7", env: "Production", key: "DATABASE_URL", value: "postgres://prod-rw.internal/app", updated: "4h ago" },
  { id: "e-8", env: "Production", key: "STRIPE_KEY", value: "sk_live_51P9xDemoProd", updated: "12d ago" },
  { id: "e-9", env: "Production", key: "JWT_SIGNING_KEY", value: "ed25519_prod_key_91b2c", updated: "30d ago" },
];

function maskVal(val: string): string {
  if (val.length <= 6) return "••••••••";
  return val.slice(0, 4) + "••••••••" + val.slice(-2);
}

interface ParsedPair {
  k: string;
  v: string;
}

function parseDotenv(raw: string): { parsed: ParsedPair[]; dups: number; invalid: number } {
  const parsed: ParsedPair[] = [];
  let dups = 0;
  let invalid = 0;
  const seen: Record<string, boolean> = {};
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    const key = eq >= 0 ? trimmed.slice(0, eq).trim() : trimmed.trim();
    if (eq < 0 || key === "" || /[ \t-]/.test(key)) {
      invalid++;
      continue;
    }
    if (seen[key]) dups++;
    seen[key] = true;
    parsed.push({ k: key, v: trimmed.slice(eq + 1).trim() });
  }
  return { parsed, dups, invalid };
}

export function EnvSecretsManagerBlock(props: EnvSecretsManagerBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const envTab = signal("Production");
  const query = signal("");
  const revealed = signal<Record<string, boolean>>({});
  const addOpen = signal(false);
  const importOpen = signal(false);
  const newKey = signal("");
  const newVal = signal("");
  const newErr = signal("");
  const dotenvRaw = signal("REDIS_URL=redis://cache.internal:6379\nWEBHOOK_SECRET=whsec_9a8f1c2d\nSTRIPE_KEY=sk_live_new_override");
  const vars = signal<EnvVar[]>(INITIAL_VARS.map((v) => ({ ...v })));
  const undoKey = signal("");
  const undoPrev = signal<EnvVar[] | null>(null);
  let nextSeq = 10;

  const filteredIds = (): string[] => {
    const env = envTab.get();
    const q = query.get().trim().toLowerCase();
    return vars
      .get()
      .filter((v) => v.env === env && (q === "" || v.key.toLowerCase().includes(q)))
      .map((v) => v.id);
  };

  const filteredRows = (): EnvVar[] => {
    const ids = filteredIds();
    const list = vars.get();
    return ids.map((id) => list.find((v) => v.id === id) || list[0]);
  };

  const findVar = (id: string): EnvVar => vars.get().find((v) => v.id === id) || INITIAL_VARS[0];

  const addVariable = () => {
    const k = newKey.get().trim().toUpperCase();
    if (k === "" || /[ \t-]/.test(k)) {
      newErr.set("Enter a valid UPPER_SNAKE_CASE key.");
      return;
    }
    nextSeq++;
    const env = envTab.get();
    const item: EnvVar = { id: `e-${nextSeq}`, env, key: k, value: newVal.get(), updated: "Just now" };
    vars.update((list) => [item, ...list]);
    addOpen.set(false);
    toasts.push(`Added ${k} to ${env}`, { type: "success" });
  };

  const removeVar = (id: string) => {
    const row = findVar(id);
    const prev = vars.get().slice();
    vars.update((list) => list.filter((v) => v.id !== id));
    undoKey.set(row.key);
    undoPrev.set(prev);
    toasts.push("Removed " + row.key);
  };

  const importKeys = () => {
    const { parsed } = parseDotenv(dotenvRaw.get());
    if (parsed.length === 0) return;
    const env = envTab.get();
    const cur = vars.get().slice();
    for (const kv of parsed) {
      let replaced = false;
      for (let i = 0; i < cur.length; i++) {
        if (cur[i].env === env && cur[i].key === kv.k) {
          cur[i] = { ...cur[i], value: kv.v, updated: "Just now" };
          replaced = true;
          break;
        }
      }
      if (!replaced) {
        nextSeq++;
        cur.push({ id: `e-${nextSeq}`, env, key: kv.k, value: kv.v, updated: "Just now" });
      }
    }
    vars.set(cur);
    importOpen.set(false);
    toasts.push(`Imported ${parsed.length} keys into ${env}`, { type: "success" });
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Environment variables"
        subtitle="Manage scoped secrets across Development, Staging, and Production with .env import"
        trailing={
          <BlockSegmented label="Target environment" items={ENVS} value={envTab} />
        }
      />

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, align: "center", justify: "spaceBetween", gap: 8 }}>
        <UIArcSearchInput
          label="Filter variables"
          placeholder="Filter by key..."
          value={query}
          clearable={true}
          style={{ grow: 1, minW: 160, maxW: 360 }}
          onChange={(v: string) => query.set(v)}
        />
        <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
          <BlockButton label="Import .env" variant="secondary" onClick={() => importOpen.set(true)} />
          <BlockButton
            label="Add variable"
            variant="primary"
            onClick={() => {
              newKey.set("");
              newVal.set("");
              newErr.set("");
              addOpen.set(true);
            }}
          />
        </Row>
      </Row>

      <Show when={() => undoPrev.get() !== null}>
        <BlockMuted padding={8} gap={8} radius={10} style={{ px: 12 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>
              {() => "Removed " + undoKey.get()}
            </Text>
            <BlockButton
              label="Undo"
              variant="ghost"
              onClick={() => {
                const prev = undoPrev.get();
                if (prev) vars.set(prev.slice());
                undoPrev.set(null);
              }}
            />
          </Row>
        </BlockMuted>
      </Show>

      <Show
        when={() => filteredRows().length > 0}
        fallback={
          <BlockEmptyState
            title="No variables in scope"
            description="Clear your filter or add a new environment secret."
            action={<BlockButton label="Clear search" variant="primary" onClick={() => query.set("")} />}
          />
        }
      >
        <UIArcScrollArea
          label="Environment variables viewport"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: 210,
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
            label="Environment variables table"
            columns={[
              {
                id: "key",
                header: "Key",
                sortable: true,
                accessor: (row: EnvVar) => row.key,
                render: (_v: unknown, row: EnvVar) => (
                  <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFamily: "monospace", noWrap: true })}>
                    {row.key}
                  </Text>
                ),
              },
              {
                id: "value",
                header: "Value",
                sortable: false,
                accessor: () => "••••••••",
                render: (_v: unknown, row: EnvVar) => (
                  <Text style={() => ({ fg: t().textSecondary, fontSize: 11.5, fontFamily: "monospace", noWrap: true })}>
                    {() => (revealed.get()[row.id] ? findVar(row.id).value : maskVal(findVar(row.id).value))}
                  </Text>
                ),
              },
              {
                id: "updated",
                header: "Updated",
                width: 88,
                align: "end",
                sortable: false,
                accessor: (row: EnvVar) => row.updated,
                render: (_v: unknown, row: EnvVar) => (
                  <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>{row.updated}</Text>
                ),
              },
              {
                id: "actions",
                header: "Actions",
                width: 228,
                align: "end",
                sortable: false,
                accessor: (row: EnvVar) => row.key,
                render: (_v: unknown, row: EnvVar) => (
                  <Row style={{ direction: "horizontal", align: "center", justify: "end", gap: 4 }}>
                    <UIArcButton
                      label={"Toggle reveal " + row.key}
                      text={() => (revealed.get()[row.id] ? "Hide" : "Show")}
                      variant="ghost"
                      size="small"
                      style={{ minH: 24, h: 24, px: 6, py: 0 }}
                      onClick={() => {
                        revealed.update((m) => ({ ...m, [row.id]: !m[row.id] }));
                      }}
                    />
                    <HeadlessCopyButton
                      text={() => findVar(row.id).value}
                      label="Copy"
                      copiedLabel="Copied"
                      onCopy={(txt: string) => toasts.push("Copied " + row.key + ": " + txt)}
                      render={(state) => (
                        <BlockButton
                          label={() => state.label()}
                          variant="ghost"
                          style={{ minH: 24, h: 24, px: 6, py: 0 }}
                          onClick={state.copy}
                        />
                      )}
                    />
                    <BlockButton
                      label="Delete"
                      labelProp={"Delete " + row.key}
                      variant="ghost"
                      style={{ minH: 24, h: 24, px: 6, py: 0 }}
                      onClick={() => removeVar(row.id)}
                    />
                  </Row>
                ),
              },
            ]}
            rows={filteredRows}
            rowKey={(row: EnvVar) => row.id}
            style={{ w: "fill", maxW: "fill" }}
            headerStyle={() => ({ h: 36, minH: 36, bg: t().surfaceMuted })}
            headerCellStyle={() => ({ px: 10, h: 36, minH: 36, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
            rowStyle={() => ({ h: 44, minH: 44, bg: "#00000000", hover: { bg: t().surfaceHover } })}
            cellStyle={() => ({ px: 10, h: 44, minH: 44, fontSize: 14 })}
          />
        </UIArcScrollArea>
      </Show>

      <UIArcDialog
        open={addOpen}
        onOpenChange={(open: boolean) => addOpen.set(open)}
        title="Add environment variable"
        label="Add environment variable dialog"
        showClose={false}
        style={{ w: 400, maxW: "fill" }}
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <UIArcField label="Key" placeholder="API_SECRET" value={newKey} />
          <UIArcField label="Value" placeholder="sk_live_..." value={newVal} />
          <FieldError error={newErr} />
          <ModalActions>
            <BlockButton label="Cancel" variant="ghost" onClick={() => addOpen.set(false)} />
            <BlockButton label="Save variable" variant="primary" onClick={addVariable} />
          </ModalActions>
        </Column>
      </UIArcDialog>

      <UIArcDialog
        open={importOpen}
        onOpenChange={(open: boolean) => importOpen.set(open)}
        title="Import .env snippet"
        label="Import dotenv dialog"
        showClose={false}
        style={{ w: 440, maxW: "fill" }}
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <Column style={{ w: "fill", minW: 0, gap: 6 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
              Paste KEY=VALUE lines
            </Text>
            <UIArcTextArea label="Dotenv paste input" value={dotenvRaw} rows={4} style={{ minH: 92 }} />
          </Column>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>
            {() => {
              const res = parseDotenv(dotenvRaw.get());
              return `Preview: ${res.parsed.length} valid keys · ${res.dups} duplicates · ${res.invalid} invalid lines`;
            }}
          </Text>
          <ModalActions>
            <BlockButton label="Cancel" variant="ghost" onClick={() => importOpen.set(false)} />
            <BlockButton label="Import into environment" variant="primary" onClick={importKeys} />
          </ModalActions>
        </Column>
      </UIArcDialog>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
