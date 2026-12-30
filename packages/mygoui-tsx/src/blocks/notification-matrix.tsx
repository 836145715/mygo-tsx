import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcSelect } from "../uiarc/select";
import {
  BlockButton,
  BlockDirtyBar,
  BlockFrame,
  BlockHeaderBar,
  BlockHScroll,
  BlockIcon,
  BlockMuted,
  BlockToastOutlet,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface NotificationMatrixBlockProps extends CompositionBaseProps {}

interface NotifRule {
  id: string;
  event: string;
  category: string;
  inApp: boolean;
  email: boolean;
  slack: boolean;
  webhook: boolean;
  muted: boolean;
}

const DEFAULT_RULES: NotifRule[] = [
  { id: "dep-fail", event: "Deployment failed", category: "Releases", inApp: true, email: true, slack: true, webhook: true, muted: false },
  { id: "dep-ok", event: "Deployment succeeded", category: "Releases", inApp: true, email: false, slack: true, webhook: false, muted: false },
  { id: "sec-alert", event: "New SSH key or token", category: "Security", inApp: true, email: true, slack: true, webhook: true, muted: false },
  { id: "quota-warn", event: "Usage crossed 85%", category: "Billing", inApp: true, email: true, slack: false, webhook: true, muted: false },
  { id: "pr-review", event: "PR review requested", category: "Workflow", inApp: true, email: false, slack: true, webhook: false, muted: false },
  { id: "digest", event: "Weekly summary digest", category: "Workflow", inApp: false, email: true, slack: false, webhook: false, muted: true },
];
const CHANNELS = ["In-app", "Email", "Slack", "Webhook"];

function cloneRules(list: NotifRule[]): NotifRule[] {
  return list.map((r) => ({ ...r }));
}

function ruleChannel(r: NotifRule, ch: number): boolean {
  if (ch === 0) return r.inApp;
  if (ch === 1) return r.email;
  if (ch === 2) return r.slack;
  return r.webhook;
}

function setRuleChannel(r: NotifRule, ch: number, on: boolean): NotifRule {
  if (ch === 0) return { ...r, inApp: on };
  if (ch === 1) return { ...r, email: on };
  if (ch === 2) return { ...r, slack: on };
  return { ...r, webhook: on };
}

function rulesEqual(a: NotifRule[], b: NotifRule[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.event !== y.event ||
      x.category !== y.category ||
      x.inApp !== y.inApp ||
      x.email !== y.email ||
      x.slack !== y.slack ||
      x.webhook !== y.webhook ||
      x.muted !== y.muted
    ) return false;
  }
  return true;
}

export function NotificationMatrixBlock(props: NotificationMatrixBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const filterCat = signal("All");
  const rules = signal<NotifRule[]>(cloneRules(DEFAULT_RULES));
  const saved = signal<NotifRule[]>(cloneRules(DEFAULT_RULES));
  const undoVisible = signal(false);
  const undoPrev = signal<NotifRule[] | null>(null);

  const visibleRules = (): NotifRule[] => {
    const cat = filterCat.get();
    return cat === "All" ? rules.get() : rules.get().filter((r) => r.category === cat);
  };

  const isDirty = (): boolean => !rulesEqual(rules.get(), saved.get());

  const toggleCell = (id: string, ch: number) => {
    rules.update((list) =>
      list.map((r) => {
        if (r.id !== id) return r;
        if (ch === 4) return { ...r, muted: !r.muted };
        return setRuleChannel(r, ch, !ruleChannel(r, ch));
      })
    );
  };

  const toggleColumn = (ch: number) => {
    const visible = visibleRules();
    const allOn = visible.every((r) => ruleChannel(r, ch));
    const ids = new Set(visible.map((r) => r.id));
    rules.update((list) => list.map((r) => (ids.has(r.id) ? setRuleChannel(r, ch, !allOn) : r)));
  };

  const save = () => {
    const prev = cloneRules(saved.get());
    undoPrev.set(prev);
    saved.set(cloneRules(rules.get()));
    toasts.push("Notification preferences saved");
    undoVisible.set(true);
  };

  const undo = () => {
    const prev = undoPrev.get();
    if (prev) {
      rules.set(cloneRules(prev));
      saved.set(cloneRules(prev));
    }
    undoVisible.set(false);
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Notification matrix"
        subtitle="Configure delivery channels per event and bulk-toggle columns"
        trailing={
          <>
            <UIArcSelect
              label="Event category"
              options={["All", "Releases", "Security", "Billing", "Workflow"]}
              value={filterCat}
              style={{ maxW: 170 }}
              triggerStyle={{ minW: 130, h: 30, minH: 30 }}
            />
            <BlockButton
              label="Mute non-critical"
              variant="secondary"
              onClick={() => {
                rules.update((list) => list.map((r) => (r.category !== "Security" ? { ...r, muted: true } : r)));
              }}
            />
            <BlockButton
              label="Reset defaults"
              variant="ghost"
              onClick={() => {
                rules.set(cloneRules(DEFAULT_RULES));
                undoVisible.set(false);
              }}
            />
          </>
        }
      />

      <BlockHScroll label="Notification permission matrix">
        <Column
          style={() => ({
            minW: 600,
            w: "fill",
            radius: 12,
            borderWidth: 1,
            borderColor: t().border,
            overflow: "clip",
            gap: 0,
          })}
        >
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "center",
              p: 8,
              px: 12,
              gap: 8,
              bg: t().surfaceMuted,
              shrink: 0,
            })}
          >
            <Text style={() => ({ grow: 1, minW: 200, fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
              Event
            </Text>
            {CHANNELS.map((ch, ci) => (
              <BlockButton
                key={ch}
                label={ch}
                labelProp={"Toggle all " + ch}
                variant="ghost"
                style={{ w: 80, minH: 24, h: 24, px: 4, py: 0, fontSize: 12, radius: 18 }}
                onClick={() => toggleColumn(ci)}
              />
            ))}
            <Row style={{ w: 76, minW: 76, shrink: 0, justify: "end" }}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>Status</Text>
            </Row>
          </Row>
          <Box style={() => ({ w: "fill", h: 1, minH: 1, bg: t().border, shrink: 0 })} />
          <For each={visibleRules} key={(rule: NotifRule) => rule.id}>
            {(rule: NotifRule) => (
              <Column style={{ w: "fill", minW: 0, gap: 0 }}>
                <Row
                  style={{
                    w: "fill",
                    minW: 0,
                    direction: "horizontal",
                    align: "center",
                    p: 8,
                    px: 12,
                    gap: 8,
                  }}
                >
                  <Column style={{ grow: 1, minW: 200, gap: 2 }}>
                    <Text style={() => ({ fg: rule.muted ? t().textMuted : t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
                      {rule.event}
                    </Text>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>{rule.category}</Text>
                  </Column>
                  {CHANNELS.map((_ch, ci) => {
                    const on = ruleChannel(rule, ci);
                    return (
                      <Box key={rule.id + "-ch-" + ci} style={{ w: 80, minW: 80, shrink: 0, align: "center", justify: "center" }}>
                        <ButtonBase
                          role="checkbox"
                          label={`${rule.event} channel ${ci}`}
                          checked={on}
                          style={() => ({
                            w: 20,
                            h: 20,
                            minW: 20,
                            minH: 20,
                            radius: 5,
                            borderWidth: 1,
                            align: "center",
                            justify: "center",
                            cursor: "pointer",
                            borderColor: on && !rule.muted ? t().foreground : on && rule.muted ? t().borderStrong : t().border,
                            bg: on && !rule.muted ? t().foreground : on && rule.muted ? t().surfaceMuted : t().surface,
                            fg: on && !rule.muted ? t().background : t().textMuted,
                          })}
                          onClick={() => toggleCell(rule.id, ci)}
                        >
                          <Show when={() => on}>
                            <BlockIcon name="Check" size={12} tone="inherit" />
                          </Show>
                        </ButtonBase>
                      </Box>
                    );
                  })}
                  <Box style={{ w: 76, minW: 76, shrink: 0, align: "end", justify: "end" }}>
                    <BlockButton
                      label={() => (rule.muted ? "Muted" : "Active")}
                      variant="ghost"
                      style={{ minH: 24, h: 24, px: 8, py: 0, radius: 999 }}
                      onClick={() => toggleCell(rule.id, 4)}
                    />
                  </Box>
                </Row>
                <Box style={() => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
              </Column>
            )}
          </For>
        </Column>
      </BlockHScroll>

      <Show when={() => undoVisible.get()}>
        <BlockMuted padding={8} gap={8} radius={10} style={{ px: 12 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>Notification preferences saved</Text>
            <BlockButton label="Undo" variant="ghost" onClick={undo} />
          </Row>
        </BlockMuted>
      </Show>

      <BlockDirtyBar
        dirty={isDirty}
        cleanText="Notification preferences synced"
        dirtyText="Pending matrix updates"
        onDiscard={() => {
          rules.set(cloneRules(saved.get()));
          undoVisible.set(false);
        }}
        onSave={save}
      />
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
