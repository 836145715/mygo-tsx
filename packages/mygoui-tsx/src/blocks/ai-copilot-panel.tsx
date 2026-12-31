import { Box, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcCodeBlock } from "../uiarc/code-block";
import { UIArcDiffViewer } from "../uiarc/diff-viewer";
import { UIArcInput } from "../uiarc/input";
import { UIArcMarkdownView } from "../uiarc/markdown-view";
import { UIArcScrollArea } from "../uiarc/scroll-area";
import { UIArcSelect } from "../uiarc/select";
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

export function AiCopilotPanelBlock(props: AiCopilotPanelBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const model = signal("Hydrogen 4");
  const mode = signal("Ask");
  const messages = signal<ChatMsg[]>(SEEDED_MESSAGES.map((m) => ({ ...m })));
  const draft = signal("");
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
          w: "fill",
          minW: 0,
          h: 268,
          minH: 268,
          gap: 0,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          overflow: "clip",
        })}
      >
        <UIArcScrollArea
          label="Copilot messages"
          style={() => ({
            w: "fill",
            maxW: "fill",
            h: "fill",
            minH: 0,
            grow: 1,
            p: 12,
            gap: 10,
            radius: 0,
            borderWidth: 0,
            bg: "#00000000",
          })}
        >
          <Column style={{ w: "fill", minW: 0, gap: 10 }}>
            <For each={() => messages.get()} key={(m: ChatMsg) => m.id}>
              {(m: ChatMsg) => (
                <Show when={() => m.role === "user"} fallback={
                  <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 8 }}>
                    <UIArcAvatar name="Copilot" size="small" />
                    <Column style={{ grow: 1, minW: 0, gap: 4 }}>
                      <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                        <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>
                          {m.model ? `Copilot · ${m.model}` : "Copilot"}
                        </Text>
                      </Row>
                      <Show when={() => Boolean(m.reasoning)}>
                        <Text style={() => ({ fg: t().textMuted, fontSize: 12, lineHeight: 1.4, noWrap: false, italic: true })}>
                          {m.reasoning || ""}
                        </Text>
                      </Show>
                      <Text style={() => ({ fg: t().foreground, fontSize: 14, lineHeight: 1.45, noWrap: false })}>
                        {m.text}
                      </Text>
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
                      <Show when={() => Boolean(m.usage)}>
                        <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
                          {m.usage || ""}
                        </Text>
                      </Show>
                    </Column>
                  </Row>
                }>
                  <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", justify: "end", gap: 8 }}>
                    <Column style={{ maxW: 320, minW: 0, gap: 3, align: "end" }}>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>You</Text>
                      <Row
                        style={() => ({
                          px: 12,
                          py: 8,
                          radius: 14,
                          bg: t().accent,
                          fg: t().accentForeground,
                        })}
                      >
                        <Text style={() => ({ fg: t().accentForeground, fontSize: 14, lineHeight: 1.45, noWrap: false })}>
                          {m.text}
                        </Text>
                      </Row>
                    </Column>
                  </Row>
                </Show>
              )}
            </For>
          </Column>
        </UIArcScrollArea>
        <Box style={() => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, p: 8, px: 10, shrink: 0, bg: t().surface }}>
          <UIArcInput
            label="Copilot message"
            placeholder="Ask about logs, traces, or code..."
            value={draft}
            onChange={(v: string) => draft.set(v)}
            onSubmit={() => submitDraft()}
            style={{ grow: 1, minW: 0 }}
          />
          <BlockButton
            label="Send"
            labelProp="Send message"
            variant="primary"
            onClick={submitDraft}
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
