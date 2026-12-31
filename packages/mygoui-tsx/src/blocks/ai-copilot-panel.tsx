import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcCodeBlock } from "../uiarc/code-block";
import { UIArcDiffViewer } from "../uiarc/diff-viewer";
import { UIArcInput } from "../uiarc/input";
import { UIArcMarkdownView } from "../uiarc/markdown-view";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSelect } from "../uiarc/select";
import { ViewerCopyButton, viewerPanelStyle } from "../uiarc/viewers-parts";
import {
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockIcon,
  BlockMuted,
  BlockSegmented,
  BlockToastOutlet,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface AiCopilotPanelBlockProps extends CompositionBaseProps {}

const BASE_HEALTH_CODE = `func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
}`;
const INITIAL_HEALTH_CODE = `func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
}`;
const CANDIDATE_PATCH_CODE = `func healthHandler(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 50*time.Millisecond)
	defer cancel()
	w.Header().Set("Cache-Control", "no-store")
	if err := probePool(ctx); err != nil {
		http.Error(w, "degraded", http.StatusServiceUnavailable)
		return
	}
	w.WriteHeader(http.StatusOK)
}`;
const TEST_SNIPPET_CODE = `func TestPoolTimeout(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 50*time.Millisecond)
	defer cancel()
	if err := probePool(ctx); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}`;

type ToolStatus = "pending" | "done" | "denied";

interface ToolCallInfo {
  name: string;
  status: ToolStatus;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  model?: string;
  reasoning?: string;
  text: string;
  usage?: string;
  toolCall?: ToolCallInfo;
}

interface PendingPatch {
  filename: string;
  note: string;
  snippet: string;
}

const SEEDED_MESSAGES: ChatMsg[] = [
  {
    id: "c-1",
    role: "user",
    text: "Why did p95 latency rise on api-prod after the 14:20 rollout?",
  },
  {
    id: "c-2",
    role: "assistant",
    model: "Hydrogen 4",
    reasoning: "1. Inspected edge-router cache-control rules.\n2. Correlated 14:20 deploy diff with connection pool saturation.\n3. Synthesized 50ms context timeout + no-store header.",
    text: "P95 climbed from 38 ms to 94 ms after health-check probes bypassed edge pooling. Adding Cache-Control: no-store isolates probe traffic and restores steady worker reuse.",
    usage: "18 in · 32 out",
  },
];

const DEFAULT_NOTE = "**Diagnosis:** Edge cache misses jumped after the 14:20 deploy because `/health` responses lacked explicit `Cache-Control` headers.";

/** Reference AIChatThread surfaces only the assistant output-token count. */
function formatUsage(raw: string): string {
  const match = raw.match(/(\d+)\s*out/);
  return match ? `${match[1]} tok` : raw;
}

export function AiCopilotPanelBlock(props: AiCopilotPanelBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const model = signal("Hydrogen 4");
  const mode = signal("Ask");
  const messages = signal<ChatMsg[]>(SEEDED_MESSAGES.map((m) => ({ ...m })));
  const draft = signal("");
  const reasoningOpen = signal<Record<string, boolean>>({});
  const appliedSnippet = signal(INITIAL_HEALTH_CODE);
  const latestNote = signal(DEFAULT_NOTE);
  const pending = signal<PendingPatch | null>(null);
  const lastOutcome = signal<"none" | "ok" | "denied">("none");
  let seq = 2;

  const nextId = (): string => {
    seq++;
    return "c-" + seq;
  };

  const approvePatch = (notify: boolean) => {
    const p = pending.get();
    if (!p) return;
    if (p.snippet !== "") appliedSnippet.set(p.snippet);
    if (p.note !== "") latestNote.set(p.note);
    pending.set(null);
    lastOutcome.set("ok");
    messages.update((list) => [
      ...list.map((m) =>
        m.toolCall && m.toolCall.status === "pending" ? { ...m, toolCall: { ...m.toolCall, status: "done" as ToolStatus } } : m
      ),
      {
        id: nextId(),
        role: "assistant",
        model: model.get(),
        text: "Applied bounded 50ms probe timeout and explicit Cache-Control: no-store guard to health.go.",
        usage: "42 in · 24 out",
      },
    ]);
    if (notify) toasts.push("Applied patch to health.go", { type: "success" });
  };

  const denyPatch = (notify: boolean) => {
    const p = pending.get();
    if (!p) return;
    pending.set(null);
    lastOutcome.set("denied");
    latestNote.set("**Patch discarded:** Retained current `health.go` handler without timeout changes.");
    messages.update((list) => [
      ...list.map((m) =>
        m.toolCall && m.toolCall.status === "pending" ? { ...m, toolCall: { ...m.toolCall, status: "denied" as ToolStatus } } : m
      ),
      {
        id: nextId(),
        role: "assistant",
        model: model.get(),
        text: "Discarded proposed patch; keeping current health.go handler unchanged.",
        usage: "42 in · 24 out",
      },
    ]);
    if (notify) toasts.push("Discarded proposed patch");
  };

  const sendPrompt = (raw: string) => {
    const prompt = raw.trim();
    if (prompt === "") return;
    const curModel = model.get();
    const curMode = mode.get();
    messages.update((list) => [
      ...list,
      { id: nextId(), role: "user", text: prompt },
    ]);
    if (curMode === "Patch") {
      latestNote.set("**Patch proposal:** Staged bounded 50ms request timeout and `Cache-Control: no-store` guard — awaiting approval.");
      pending.set({
        filename: "health.go",
        note: "**Patch proposal:** Added bounded 50ms request timeout and explicit `Cache-Control: no-store` guard.",
        snippet: CANDIDATE_PATCH_CODE,
      });
      messages.update((list) => [
        ...list,
        {
          id: nextId(),
          role: "assistant",
          model: curModel,
          reasoning: "1. Parsed healthHandler AST.\n2. Bounded probePool call with 50ms context deadline.\n3. Staging propose_patch for operator approval.",
          text: `[${curModel} · Patch] Staged a candidate diff for "${prompt}" on health.go — approve below to apply.`,
          usage: "36 in · 48 out",
          toolCall: { name: "propose_patch", status: "pending" },
        },
      ]);
      return;
    }
    if (curMode === "Review") {
      latestNote.set("**Review findings:** Zero blocking issues in handler path; recommend asserting `503` fallback under timeout.");
      messages.update((list) => [
        ...list,
        {
          id: nextId(),
          role: "assistant",
          model: curModel,
          reasoning: "Auditing lock scope, context cancellation propagation, and HTTP 503 fallback path.",
          text: `[${curModel} · Review] Checked "${prompt}": 0 concurrency hazards found; verify error propagation on upstream timeouts.`,
          usage: "30 in · 32 out",
        },
      ]);
      return;
    }
    const lower = prompt.toLowerCase();
    let reply = `[${curModel} · Ask] Analyzed "${prompt}": suggested guarding the worker pool with a bounded context timeout.`;
    if (lower.includes("test")) {
      reply = `[${curModel} · Ask] Generated a deterministic Go test covering nominal and timeout paths.`;
      latestNote.set("**Test note:** Added `TestPoolTimeout` using deterministic clock advancement.");
      appliedSnippet.set(TEST_SNIPPET_CODE);
    } else if (lower.includes("diff")) {
      reply = `[${curModel} · Ask] Summarized 2 modified files: reduced lock contention in scheduler.go and eliminated a redundant slice copy.`;
      latestNote.set("**Diff summary:** `-24 / +11` lines across `scheduler.go` and `pool_test.go`. Zero API changes.");
    }
    messages.update((list) => [
      ...list,
      {
        id: nextId(),
        role: "assistant",
        model: curModel,
        reasoning: "Correlating 14:20 rollout diff against edge-router connection pool metrics.",
        text: reply,
        usage: "28 in · 34 out",
      },
    ]);
  };

  const showDiffSection = (): boolean => mode.get() === "Patch" || pending.get() !== null;
  const diffBadgeLabel = (): string => {
    if (pending.get() !== null) return "Needs approval";
    if (lastOutcome.get() === "ok") return "Applied";
    if (lastOutcome.get() === "denied") return "Rejected";
    return "Ready";
  };
  const activeDiffSnippet = (): string => {
    const p = pending.get();
    if (p && p.snippet !== "") return p.snippet;
    if (mode.get() === "Patch" && lastOutcome.get() === "none") return CANDIDATE_PATCH_CODE;
    return appliedSnippet.get();
  };

  const submitDraft = () => {
    const txt = draft.get();
    draft.set("");
    sendPrompt(txt);
  };
  const isReasoningOpen = (id: string): boolean => Boolean(reasoningOpen.get()[id]);
  const toggleReasoning = (id: string) => {
    reasoningOpen.update((cur) => ({ ...cur, [id]: !cur[id] }));
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="AI Copilot"
        subtitle="Model-aware assistant thread with prompt chips, tool approval gates, and code context"
        trailing={
          <>
            <UIArcSelect
              label="Copilot model"
              options={["Hydrogen 4", "Neon 4", "Flash Lite"]}
              value={model}
              style={{ maxW: 200 }}
              triggerStyle={{ minW: 136 }}
            />
            <BlockSegmented label="Copilot mode" items={["Ask", "Patch", "Review"]} value={mode} />
            <BlockButton
              label="Clear chat"
              variant="ghost"
              onClick={() => {
                messages.set([]);
                pending.set(null);
                latestNote.set(DEFAULT_NOTE);
                toasts.push("Cleared Copilot conversation");
              }}
            />
          </>
        }
      />

      <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        {["Explain latency spike", "Draft Go test", "Summarize diff"].map((prompt) => (
          <BlockButton
            key={prompt}
            label={prompt}
            variant="secondary"
            leading={<BlockIcon name="Sparkles" size={13} />}
            style={{ minH: 28, h: 28, radius: 999, px: 10, py: 0 }}
            onClick={() => sendPrompt(prompt)}
          />
        ))}
      </Row>

      <Column
        label="Copilot chat thread"
        role="log"
        style={() => ({
          ...viewerPanelStyle(t()),
          h: 268,
          minH: 268,
        })}
      >
        <UIArcScrollArea
          label="Copilot chat thread messages"
          followEnd={true}
          fadeEdges={true}
          fadeColor={t().surface}
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: "fill",
            minH: 0,
            grow: 1,
            p: 16,
            gap: 14,
            radius: 0,
            borderWidth: 0,
            bg: "#00000000",
          })}
        >
          <Column style={{ w: "fill", minW: 0, gap: 14 }}>
            <For each={() => messages.get()} key={(m: ChatMsg) => m.id}>
              {(m: ChatMsg) => (
                <Show
                  when={() => m.role === "user"}
                  fallback={
                    <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 10 }}>
                      <UIArcAvatar name={m.model || "Copilot"} size="small" />
                      <Column style={{ align: "start", gap: 6, maxW: 584, minW: 0 }}>
                        <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
                          <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                            {m.model ? m.model : "Copilot"}
                          </Text>
                          <Show when={() => Boolean(m.usage)}>
                            <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
                              {formatUsage(m.usage || "")}
                            </Text>
                          </Show>
                        </Row>
                        <Show when={() => Boolean(m.reasoning)}>
                          <Column style={{ minW: 0, gap: 4 }}>
                            <ButtonBase
                              role="button"
                              label="Toggle reasoning"
                              accessExpanded={() => isReasoningOpen(m.id)}
                              style={() => ({
                                direction: "horizontal",
                                align: "center",
                                gap: 5,
                                h: 24,
                                minH: 24,
                                px: 9,
                                py: 0,
                                radius: 9999,
                                borderWidth: 1,
                                alignSelf: "start",
                                cursor: "pointer",
                                bg: t().surfaceMuted,
                                borderColor: t().borderSubtle,
                                fg: t().textSecondary,
                                hover: { borderColor: t().borderStrong, fg: t().foreground },
                              })}
                              onClick={() => toggleReasoning(m.id)}
                            >
                              <BlockIcon name="BrainCircuit" size={12} />
                              <Text style={() => ({ fg: t().textSecondary, fontSize: 11, fontWeight: 500, noWrap: true })}>
                                Reasoning
                              </Text>
                              <BlockIcon
                                name="ChevronDown"
                                size={12}
                                style={() => ({ rotate: isReasoningOpen(m.id) ? 180 : 0 })}
                              />
                            </ButtonBase>
                            <Show when={() => isReasoningOpen(m.id)}>
                              <Box
                                style={() => ({
                                  py: 8,
                                  px: 11,
                                  radius: 12,
                                  borderWidth: 1,
                                  borderColor: t().borderSubtle,
                                  bg: t().surfaceMuted,
                                  minW: 0,
                                })}
                              >
                                <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
                                  {m.reasoning || ""}
                                </Text>
                              </Box>
                            </Show>
                          </Column>
                        </Show>
                        <Row style={{ direction: "horizontal", align: "end", gap: 6, minW: 0 }}>
                          <Box
                            style={() => ({
                              py: 10,
                              px: 14,
                              radius: 16,
                              borderWidth: 1,
                              borderColor: t().borderSubtle,
                              bg: t().surfaceMuted,
                              minW: 0,
                            })}
                          >
                            <Text style={() => ({ fg: t().foreground, fontSize: 14, lineHeight: 1.48, noWrap: false })}>
                              {m.text}
                            </Text>
                          </Box>
                          <ViewerCopyButton text={() => m.text} label="Copy message" size={26} radius={8} />
                        </Row>
                        <Show when={() => Boolean(m.toolCall)}>
                          <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
                            <Badge tone="neutral" size="small" pill>{m.toolCall ? m.toolCall.name : ""}</Badge>
                            <Badge
                              tone={m.toolCall && m.toolCall.status === "done" ? "success" : m.toolCall && m.toolCall.status === "denied" ? "danger" : "info"}
                              size="small"
                              pill
                            >
                              {m.toolCall && m.toolCall.status === "pending" ? "Approval required" : m.toolCall && m.toolCall.status === "done" ? "Done" : "Denied"}
                            </Badge>
                            <Show when={() => Boolean(m.toolCall && m.toolCall.status === "pending")}>
                              <BlockButton label="Approve" variant="primary" onClick={() => approvePatch(true)} />
                              <BlockButton label="Reject" variant="ghost" onClick={() => denyPatch(true)} />
                            </Show>
                          </Row>
                        </Show>
                      </Column>
                    </Row>
                  }
                >
                  <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", justify: "end", gap: 10 }}>
                    <Column style={{ align: "end", gap: 6, maxW: 584, minW: 0 }}>
                      <Row style={{ direction: "horizontal", align: "end", gap: 6, minW: 0 }}>
                        <ViewerCopyButton text={() => m.text} label="Copy message" size={26} radius={8} />
                        <Box
                          style={() => ({
                            py: 10,
                            px: 14,
                            radius: 16,
                            borderWidth: 1,
                            borderColor: t().foreground,
                            bg: t().foreground,
                            minW: 0,
                          })}
                        >
                          <Text style={() => ({ fg: t().background, fontSize: 14, lineHeight: 1.48, noWrap: false })}>
                            {m.text}
                          </Text>
                        </Box>
                      </Row>
                    </Column>
                    <UIArcAvatar name="You" size="small" />
                  </Row>
                </Show>
              )}
            </For>
          </Column>
        </UIArcScrollArea>
        <Row
          style={() => ({
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            gap: 8,
            py: 10,
            px: 12,
            borderWidth: 0,
            borderTopWidth: 1,
            borderColor: t().borderSubtle,
            shrink: 0,
            bg: t().surface,
          })}
        >
          <UIArcInput
            label="Chat message"
            placeholder="Ask about logs, traces, or code..."
            value={draft}
            onChange={(v: string) => draft.set(v)}
            onSubmit={() => submitDraft()}
            style={{ grow: 1, minW: 0, minH: 36, h: 36 }}
          />
          <BlockButton
            label=""
            labelProp="Send message"
            variant="primary"
            leading={<BlockIcon name="ArrowUp" size={15} />}
            onClick={submitDraft}
            style={{ w: 36, h: 36, minW: 36, minH: 36, p: 0, px: 0, py: 0, gap: 0, radius: 9999, shrink: 0 }}
          />
        </Row>
      </Column>

      <BlockMuted padding={14} gap={10} radius={12}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>
            Context artifact · health.go
          </Text>
          <Show when={showDiffSection}>
            <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
              <Badge tone="info" size="small" pill>{() => diffBadgeLabel()}</Badge>
              <BlockButton
                label="Apply patch"
                variant="primary"
                disabled={() => pending.get() === null}
                onClick={() => approvePatch(true)}
              />
              <BlockButton
                label="Reject"
                variant="ghost"
                disabled={() => pending.get() === null}
                onClick={() => denyPatch(true)}
              />
            </Row>
          </Show>
        </Row>
        <UIArcMarkdownView source={() => latestNote.get()} />
        <Show
          when={showDiffSection}
          fallback={
            <For each={() => [appliedSnippet.get()]} key={(code: string) => code}>
              {(code: string) => (
                <UIArcCodeBlock
                  code={code}
                  filename="health.go"
                  language="go"
                  showLineNumbers={true}
                  notifyToast={true}
                />
              )}
            </For>
          }
        >
          <UIArcDiffViewer
            filename="health.go"
            language="go"
            oldText={BASE_HEALTH_CODE}
            newText={() => activeDiffSnippet()}
            maxHeight={190}
          />
        </Show>
      </BlockMuted>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
