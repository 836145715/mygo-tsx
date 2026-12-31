import { Box, ButtonBase, Column, For, Input, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcCodeBlock } from "../uiarc/code-block";
import { UIArcDiffViewer } from "../uiarc/diff-viewer";
import { UIArcJsonViewer } from "../uiarc/json-viewer";
import { UIArcMarkdownView } from "../uiarc/markdown-view";
import { Badge } from "../components/badge";
import {
  DialogButton,
  EmptyState,
  KeyValue,
  PropertyList,
  ScreenDialog,
  ScreenField,
  ScreenSelect,
  ScreenShell,
  ScreenSurface,
  SearchInput,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  SplitLayout,
  TabsUnderline,
  TitleButton,
  TogglePill,
  UsageMeter,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";
import { ScreenIcon } from "./icons";

export interface AiWorkbenchScreenProps extends CompositionBaseProps {}

interface ToolStep {
  id: string;
  tool: string;
  state: "ok" | "awaiting_approval" | "denied" | "error";
  durationMs: number;
  args: string;
  output?: string;
}

interface WbMessage {
  id: string;
  rev: number;
  role: "user" | "assistant";
  reasoning?: string;
  steps: ToolStep[];
  text: string;
  model?: string;
  usage?: WbUsage;
}

interface WbUsage {
  input: number;
  output: number;
  cached: number;
  total: number;
}

interface WbThread {
  id: string;
  title: string;
  time: string;
  filename: string;
  contextMD: string;
  beforeCode: string;
  snippet: string;
  candidate: string;
  messages: WbMessage[];
  usage: WbUsage;
  patchState: "none" | "staged" | "applied" | "rejected";
}

const MODELS = ["Hydrogen 4", "Neon 4", "Flash Lite"];

function seedStep(id: string, tool: string, durationMs: number, args: string, output: string): ToolStep {
  return { id, tool, state: "ok", durationMs, args, output };
}

function initialThreads(): WbThread[] {
  const th1Snippet = `func probePool(ctx context.Context) error {\n\tctx, cancel := context.WithTimeout(ctx, 50*time.Millisecond)\n\tdefer cancel()\n\treturn db.PingContext(ctx)\n}`;
  const th1Candidate = `func probePool(ctx context.Context) error {\n\tctx, cancel := context.WithTimeout(ctx, 50*time.Millisecond)\n\tdefer cancel()\n\tif err := ctx.Err(); err != nil {\n\t\treturn err\n\t}\n\treturn db.PingContext(ctx)\n}`;
  const th2Snippet = `db.SetMaxOpenConns(1)\n_, err := db.Exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;")`;
  const th2Candidate = `db.SetMaxOpenConns(1)\ndb.SetMaxIdleConns(1)\n_, err := db.Exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;")`;
  const th3Snippet = `GOOS=js GOARCH=wasm go build -ldflags="-s -w" -o dist/app.wasm ./cmd/gallery`;
  const th3Candidate = `GOOS=js GOARCH=wasm CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o dist/app.wasm ./cmd/gallery\nbrotli -f -q 11 dist/app.wasm`;
  const th4Snippet = `ed.FocusRing(false)\nshell.Style(s.FocusWithin(s.BorderColor(t.Foreground)))`;
  const th4Candidate = `ed.FocusRing(false)\nshell.Style(s.FocusWithin(s.BorderColor(t.Foreground), s.BorderWidth(1)))`;
  return [
    {
      id: "th-1",
      title: "Checkout latency trace",
      time: "2m",
      filename: "pool_guard.go",
      contextMD: "**Root cause:** Health probes bypassed the shared connection pool after `Cache-Control` was omitted.",
      beforeCode: `func probePool(ctx context.Context) error {\n\treturn db.PingContext(ctx)\n}`,
      snippet: th1Snippet,
      candidate: th1Candidate,
      usage: { input: 28400, output: 14200, cached: 23900, total: 42600 },
      patchState: "none",
      messages: [
        { id: "m-1", rev: 1, role: "user", text: "Why did p95 latency jump to 94ms on api-prod?", steps: [] },
        {
          id: "m-2",
          rev: 1,
          role: "assistant",
          model: "Hydrogen 4",
          reasoning: "Correlating api-prod p95 jump with unpooled /health probe traffic.",
          steps: [
            seedStep("t1-c1", "trace_query", 42, `{"service":"api-prod"}`, `{"p95_ms":94,"probes_unpooled":true}`),
            seedStep("t1-c2", "read_file", 14, `{"path":"pool_guard.go"}`, `{"lines":18}`),
          ],
          text: "Health-check probes bypassed edge pooling. Adding Cache-Control: no-store and a 50ms context timeout restores steady p95 at 34ms.",
          usage: { input: 28400, output: 14200, cached: 23900, total: 42600 },
        },
      ],
    },
    {
      id: "th-2",
      title: "SQLite WAL lock audit",
      time: "1h",
      filename: "store.go",
      contextMD: "**Recommendation:** Set `PRAGMA busy_timeout = 5000` and serialize writer goroutines through one channel.",
      beforeCode: `_, err := db.Exec("PRAGMA journal_mode=DELETE;")`,
      snippet: th2Snippet,
      candidate: th2Candidate,
      usage: { input: 19200, output: 9200, cached: 15400, total: 28400 },
      patchState: "none",
      messages: [
        { id: "m-3", rev: 1, role: "user", text: "Audit SQLITE_BUSY spikes during concurrent telemetry ingestion.", steps: [] },
        {
          id: "m-4",
          rev: 1,
          role: "assistant",
          model: "Hydrogen 4",
          steps: [
            seedStep("t2-c1", "grep_search", 19, `{"pattern":"SQLITE_BUSY"}`, `{"matches":7}`),
            seedStep("t2-c2", "inspect_schema", 23, `{"tables":4}`, `{"journal_mode":"WAL"}`),
          ],
          text: "Multiple pooled connections raced on WAL checkpointing. Pinning MaxOpenConns(1) for the write DB eliminates SQLITE_BUSY.",
          usage: { input: 19200, output: 9200, cached: 15400, total: 28400 },
        },
      ],
    },
    {
      id: "th-3",
      title: "Wasm bundle size pass",
      time: "3h",
      filename: "build.sh",
      contextMD: "**Result:** Switching icons to lazy tree-shaken imports trims 380 KB gzipped from the Wasm binary.",
      beforeCode: `GOOS=js GOARCH=wasm go build -o dist/app.wasm ./cmd/gallery`,
      snippet: th3Snippet,
      candidate: th3Candidate,
      usage: { input: 12800, output: 6400, cached: 10800, total: 19200 },
      patchState: "none",
      messages: [
        { id: "m-5", rev: 1, role: "user", text: "How can we trim the gallery Wasm output size?", steps: [] },
        {
          id: "m-6",
          rev: 1,
          role: "assistant",
          model: "Hydrogen 4",
          steps: [seedStep("t3-c1", "size_profile", 61, `{"target":"./cmd/gallery"}`, `{"saved_kb":380}`)],
          text: 'Strip DWARF tables with -ldflags="-s -w" and pre-compress with Brotli level 11 for a 62% transfer reduction.',
          usage: { input: 12800, output: 6400, cached: 10800, total: 19200 },
        },
      ],
    },
    {
      id: "th-4",
      title: "Sidebar focus ring fix",
      time: "1d",
      filename: "sidebar.go",
      contextMD: "**Fix:** Keep `FocusWithin` border on container while suppressing duplicate inner text ring.",
      beforeCode: `shell.Style(s.FocusWithin(s.BorderColor(t.Foreground)))`,
      snippet: th4Snippet,
      candidate: th4Candidate,
      usage: { input: 10400, output: 5400, cached: 8900, total: 15800 },
      patchState: "none",
      messages: [
        { id: "m-7", rev: 1, role: "user", text: "Sidebar search input draws a double focus outline on Tab.", steps: [] },
        {
          id: "m-8",
          rev: 1,
          role: "assistant",
          model: "Hydrogen 4",
          steps: [seedStep("t4-c1", "ui_inspect", 12, `{"node":"SearchInput"}`, `{"double_ring":true}`)],
          text: "Disable the inner TextInputBase ring with ed.FocusRing(false) and paint focus on the outer pill shell.",
          usage: { input: 10400, output: 5400, cached: 8900, total: 15800 },
        },
      ],
    },
  ];
}

/** Source AI workbench: three-pane AI engineering studio (screens_workspace.go). */
export function AiWorkbenchScreen(props: AiWorkbenchScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const collapsed = signal(false);
  const model = signal("Hydrogen 4");
  const inspectorTab = signal(0);
  const traceViewMode = signal(0);
  const sessionQuery = signal("");
  const showDiff = signal(false);
  const renameOpen = signal(false);
  const renameDraft = signal("");
  const activeThreadID = signal("th-1");
  const threads = signal<WbThread[]>(initialThreads());
  let threadSeq = 4;
  let messageSeq = 100;
  const draftMessage = signal("");

  const findThread = (id: string): WbThread | undefined => threads.get().find((th) => th.id === id);
  const liveThread = (): WbThread | undefined => findThread(activeThreadID.get()) || threads.get()[0];
  const updateThread = (id: string, fn: (th: WbThread) => void) => {
    threads.set(
      threads.get().map((th) => {
        if (th.id !== id) return th;
        const copy: WbThread = { ...th, messages: th.messages.slice(), usage: { ...th.usage } };
        fn(copy);
        return copy;
      })
    );
  };
  const filteredThreads = (): WbThread[] => {
    const q = sessionQuery.get().trim().toLowerCase();
    const all = threads.get();
    if (q === "") return all;
    return all.filter((th) => `${th.title} ${th.filename}`.toLowerCase().includes(q));
  };
  const markThreadNow = (id: string) => {
    updateThread(id, (th) => {
      th.time = "Now";
    });
  };
  const applyPatch = (id: string) => {
    updateThread(id, (th) => {
      th.patchState = "applied";
      th.messages = th.messages.map((m) => ({
        ...m,
        rev: m.rev + 1,
        steps: m.steps.map((s) =>
          s.state === "awaiting_approval" ? { ...s, state: "ok" } : s
        ),
      }));
      th.messages.push({
        id: `${id}-apply-${th.messages.length}`,
        rev: 1,
        role: "assistant",
        model: model.get(),
        steps: [],
        text: `[${model.get()}] Applied approved patch to ${th.filename} and verified clean diagnostics.`,
      });
    });
    const th = findThread(id);
    if (th) toasts.push({ title: "Applied patch to " + th.filename, tone: "success" });
  };
  const rejectPatch = (id: string) => {
    updateThread(id, (th) => {
      th.patchState = "rejected";
      th.messages = th.messages.map((m) => ({
        ...m,
        rev: m.rev + 1,
        steps: m.steps.map((s) =>
          s.state === "awaiting_approval" ? { ...s, state: "denied" } : s
        ),
      }));
      th.messages.push({
        id: `${id}-reject-${th.messages.length}`,
        rev: 1,
        role: "assistant",
        model: model.get(),
        steps: [],
        text: `[${model.get()}] Discarded candidate patch for ${th.filename}; workspace baseline unchanged.`,
      });
    });
    const th = findThread(id);
    if (th) toasts.push({ title: "Discarded patch for " + th.filename });
  };

  const sendPrompt = (prompt: string) => {
    const trimmed = prompt.trim();
    if (trimmed === "") return;
    const th = liveThread();
    if (!th) return;
    const id = th.id;
    messageSeq += 1;
    const seqKey = messageSeq;
    const userMsg: WbMessage = {
      id: `u-${seqKey}`,
      rev: 1,
      role: "user",
      text: trimmed,
      steps: [],
    };
    markThreadNow(id);
    updateThread(id, (cur) => {
      cur.messages = [...cur.messages, userMsg];
    });
    const lower = trimmed.toLowerCase();
    const m = model.get();
    const fname = th.filename;
    const replyId = `a-${seqKey}`;
    if (lower.includes("patch")) {
      updateThread(id, (cur) => {
        const snippet = cur.candidate || cur.snippet;
        cur.patchState = "staged";
        cur.usage = {
          input: cur.usage.input + 2100,
          output: cur.usage.output + 1600,
          cached: cur.usage.cached + 1500,
          total: cur.usage.total + 3700,
        };
        cur.messages = [
          ...cur.messages,
          {
            id: replyId,
            rev: 1,
            role: "assistant",
            model: m,
            reasoning: `Synthesizing minimal patch for ${fname} and gating on operator approval.`,
            steps: [
              {
                id: "wb-patch-" + seqKey,
                tool: "apply_workspace_patch",
                state: "awaiting_approval",
                durationMs: 0,
                args: JSON.stringify({ filename: fname, summary: "Applied bounded guard to " + fname, snippet }),
              },
            ],
            text: `[${m}] Staged candidate patch for ${fname} — approve to commit.`,
          },
        ];
      });
      return;
    }
    if (lower.includes("benchmark")) {
      updateThread(id, (cur) => {
        cur.usage = {
          input: cur.usage.input + 1600,
          output: cur.usage.output + 1100,
          cached: cur.usage.cached + 1100,
          total: cur.usage.total + 2700,
        };
        cur.messages = [
          ...cur.messages,
          {
            id: replyId,
            rev: 1,
            role: "assistant",
            model: m,
            steps: [
              {
                id: "wb-bench-" + seqKey,
                tool: "run_benchmark",
                state: "ok",
                durationMs: 412,
                args: JSON.stringify({ target: fname }),
                output: JSON.stringify({ target: fname, ns_per_op: 412, allocs_per_op: 0 }),
              },
            ],
            text: `[${m}] Benchmark on ${fname} settled at 412 ns/op with 0 allocs/op.`,
          },
        ];
      });
      return;
    }
    updateThread(id, (cur) => {
      cur.usage = {
        input: cur.usage.input + 1900,
        output: cur.usage.output + 1300,
        cached: cur.usage.cached + 1400,
        total: cur.usage.total + 3200,
      };
      cur.messages = [
        ...cur.messages,
        {
          id: replyId,
          rev: 1,
          role: "assistant",
          model: m,
          reasoning: `Correlating span latency with ${fname} execution path.`,
          steps: [
            {
              id: "wb-trace-" + seqKey,
              tool: "inspect_trace",
              state: "ok",
              durationMs: 34,
              args: JSON.stringify({ target: trimmed, file: fname }),
              output: JSON.stringify({ target: trimmed, file: fname, p95_ms: 34, spans: 18 }),
            },
          ],
          text: `[${m}] Inspecting trace telemetry for "${trimmed}" on ${fname}...`,
        },
      ];
    });
  };

  const createNewThread = () => {
    threadSeq += 1;
    const id = `th-${threadSeq}`;
    const fresh: WbThread = {
      id,
      title: `New session #${threadSeq - 4}`,
      time: "Now",
      filename: "notes.go",
      contextMD: "**Fresh session:** Ask a question or run a workspace diagnostic below.",
      beforeCode: "// Initial workspace buffer.",
      snippet: "// Ready for code context or patch generation.",
      candidate: "// Ready for code context or patch generation.\nfunc checkWorkspace() error { return nil }",
      usage: { input: 1600, output: 800, cached: 1200, total: 2400 },
      patchState: "none",
      messages: [
        {
          id: `${id}-m1`,
          rev: 1,
          role: "assistant",
          model: model.get(),
          steps: [
            seedStep(`${id}-init`, "session_init", 6, `{"workspace":"mygoui"}`, `{"ready":true}`),
          ],
          text: "New workbench session ready. Share a file path, error log, or design question.",
        },
      ],
    };
    threads.set([fresh, ...threads.get()]);
    activeThreadID.set(id);
    toasts.push("Started " + fresh.title);
  };

  const deleteActiveThread = () => {
    const id = activeThreadID.get();
    const remaining = threads.get().filter((th) => th.id !== id);
    threads.set(remaining);
    activeThreadID.set(remaining.length > 0 ? remaining[0].id : "");
    toasts.push("Deleted session");
  };

  const traceSteps = (): ToolStep[] => {
    const th = liveThread();
    if (!th) return [];
    const out: ToolStep[] = [];
    for (const m of th.messages) for (const s of m.steps) out.push(s);
    return out;
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={680}
        sidebarWidth={216}
        sidebarLimits={{ firstMin: 170, firstMax: 260, secondMin: 260 }}
        collapseSignal={collapsed}
        toggleLabel="Toggle AI workbench sidebar"
        fullWidthTitleBar
        scrollContent
        scrollLabel="AI workbench body"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        titleLeading={
          <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
            AI Workbench
          </Text>
        }
        trailing={
          <>
            <ScreenSelect
              label="Workbench model"
              options={MODELS}
              value={model}
              style={{ w: 134, maxW: 134 }}
              triggerStyle={{ minH: 30, h: 30, minW: 124, px: 9, radius: 9, fontSize: 12 }}
            />
            <TitleButton text="New thread" leading="Plus" onClick={createNewThread} />
          </>
        }
        sidebarHeader={
          <Box style={{ w: "fill", p: 8, px: 10, pb: 4 }}>
            <SearchInput label="Search sessions" placeholder="Search sessions..." value={sessionQuery} height={30} />
          </Box>
        }
        sidebarFooter={
          <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
              {() => `${threads.get().length} sessions`}
            </Text>
            <Badge tone="success" size="small" pill>Local</Badge>
          </Row>
        }
        sidebar={
          <>
            <SidebarHeading text="Sessions" />
            <Show
              when={() => filteredThreads().length > 0}
              fallback={
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, p: 8, px: 10, noWrap: true })}>
                  No matching sessions
                </Text>
              }
            >
              <For each={() => filteredThreads()} key={(th: WbThread) => th.id}>
                {(th: WbThread) => (
                  <SidebarItem
                    label={th.id}
                    text={th.title}
                    icon="MessageSquare"
                    active={() => activeThreadID.get() === th.id}
                    onClick={() => activeThreadID.set(th.id)}
                    trailing={
                      <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true, shrink: 0 })}>
                        {() => findThread(th.id)?.time || th.time}
                      </Text>
                    }
                  />
                )}
              </For>
            </Show>
          </>
        }
        content={
          <Show
            when={() => threads.get().length > 0}
            fallback={
              <Box style={{ w: "fill", p: 32 }}>
                <EmptyState
                  title="No active sessions"
                  description="Start a new AI workbench thread to inspect traces and code artifacts."
                  action={
                    <UIArcButton
                      text="New thread"
                      variant="primary"
                      onClick={createNewThread}
                    />
                  }
                />
              </Box>
            }
          >
            <Show when={() => !!liveThread()}>
              <For each={() => [activeThreadID.get()]} key={(tid: string) => tid}>
                {(tid: string) => (
                  <ActiveThread
                    tid={tid}
                    findThread={findThread}
                    showDiff={showDiff}
                    model={model}
                    draftMessage={draftMessage}
                    sendPrompt={sendPrompt}
                    onRename={() => {
                      renameDraft.set(liveThread()?.title || "");
                      renameOpen.set(true);
                    }}
                    onDelete={deleteActiveThread}
                    onApply={() => applyPatch(tid)}
                    onReject={() => rejectPatch(tid)}
                    inspectorTab={inspectorTab}
                    traceViewMode={traceViewMode}
                    traceSteps={traceSteps}
                  />
                )}
              </For>
            </Show>
          </Show>
        }
      />

      <ScreenDialog
        open={renameOpen}
        title="Rename session"
        label="Rename session dialog"
        width={360}
        footer={
          <>
            <DialogButton text="Cancel" onClick={() => renameOpen.set(false)} />
            <DialogButton
              text="Save title"
              variant="primary"
              onClick={() => {
                const title = renameDraft.get().trim();
                if (title === "") return;
                const id = activeThreadID.get();
                updateThread(id, (th) => {
                  th.title = title;
                });
                renameOpen.set(false);
              }}
            />
          </>
        }
      >
        <ScreenField label="Session title" value={renameDraft} />
      </ScreenDialog>
    </>
  );
}

function ActiveThread(props: {
  tid: string;
  findThread: (id: string) => WbThread | undefined;
  showDiff: Signal<boolean>;
  model: Signal<string>;
  draftMessage: Signal<string>;
  sendPrompt: (prompt: string) => void;
  onRename: () => void;
  onDelete: () => void;
  onApply: () => void;
  onReject: () => void;
  inspectorTab: Signal<number>;
  traceViewMode: Signal<number>;
  traceSteps: () => ToolStep[];
}) {
  const { t } = useScreenKit();
  const liveTh = () => props.findThread(props.tid);
  const th0 = liveTh();
  if (!th0) return null;
  const pendingPatch = () => liveTh()?.patchState === "staged";
  const patchState = () => liveTh()?.patchState || "none";
  const effectiveCode = () => {
    const th = liveTh() || th0;
    if (th.patchState === "staged" || th.patchState === "applied") return th.candidate;
    return th.snippet;
  };
  const diffText = () => {
    const th = liveTh() || th0;
    const before = th.patchState === "staged" ? th.snippet : th.beforeCode;
    const after = effectiveCode();
    const oldLines = before.split("\n");
    const newLines = after.split("\n");
    const body: string[] = [`--- ${th.filename}`, `+++ ${th.filename}`, `@@ -1,${oldLines.length} +1,${newLines.length} @@`];
    for (const line of oldLines) body.push("-" + line);
    for (const line of newLines) body.push("+" + line);
    return body.join("\n");
  };
  const usage = () => liveTh()?.usage || th0.usage;

  return (
    <SplitLayout
      padding={16}
      gap={14}
      mainBasis={380}
      inspectorBasis={248}
      main={
        <>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 15, fontWeight: 500, noWrap: true })}>
              {() => liveTh()?.title || th0.title}
            </Text>
            <Row style={{ direction: "horizontal", gap: 6, wrap: true, align: "center" }}>
              <For each={() => ["Run benchmark", "Explain trace"]} key={(p: string) => p}>
                {(p: string) => (
                  <ButtonBase
                    role="button"
                    label={p}
                    onClick={() => props.sendPrompt(p)}
                    style={() => ({
                      direction: "horizontal",
                      align: "center",
                      gap: 5,
                      h: 26,
                      minH: 26,
                      px: 10,
                      radius: 999,
                      borderWidth: 1,
                      borderColor: t().border,
                      bg: t().surface,
                      cursor: "pointer",
                      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
                    })}
                  >
                    <ScreenIcon name="Sparkles" size={12} />
                    <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                      {p}
                    </Text>
                  </ButtonBase>
                )}
              </For>
              <UIArcButton
                text="Rename"
                variant="ghost"
                size="small"
                onClick={props.onRename}
                style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 12 }}
              />
              <UIArcButton
                text="Delete"
                variant="ghost"
                size="small"
                onClick={props.onDelete}
                style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 12 }}
              />
            </Row>
          </Row>

          <AIChatPanel
            thread={liveTh}
            fallback={th0}
            model={() => props.model.get()}
            draft={props.draftMessage}
            onSend={() => {
              const msg = props.draftMessage.get();
              props.sendPrompt(msg);
              props.draftMessage.set("");
            }}
          />

          <ScreenSurface muted padding={12} gap={8} radius={12}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
              <Box style={{ grow: 1, minW: 160 }}>
                <UIArcMarkdownView source={() => liveTh()?.contextMD || th0.contextMD} />
              </Box>
              <Row style={{ direction: "horizontal", gap: 6, shrink: 0, align: "center" }}>
                <TogglePill
                  label="Diff"
                  icon="GitCompareArrows"
                  height={26}
                  active={() => props.showDiff.get()}
                  onToggle={() => props.showDiff.set(!props.showDiff.get())}
                />
                <Show when={pendingPatch}>
                  <UIArcButton
                    text="Reject"
                    variant="ghost"
                    size="small"
                    onClick={props.onReject}
                    style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 12 }}
                  />
                </Show>
                <UIArcButton
                  text={() => (pendingPatch() ? "Apply patch" : patchState() === "applied" ? "Applied" : "Stage patch")}
                  variant="primary"
                  size="small"
                  disabled={() => !pendingPatch() && patchState() === "applied"}
                  onClick={() => {
                    if (pendingPatch()) props.onApply();
                    else props.sendPrompt("Stage patch for " + (liveTh()?.filename || th0.filename));
                  }}
                  style={{ minH: 26, h: 26, px: 9, radius: 8, fontSize: 12 }}
                />
              </Row>
            </Row>
            <Show
              when={() => props.showDiff.get() || pendingPatch()}
              fallback={
                <UIArcCodeBlock
                  code={effectiveCode}
                  filename={() => liveTh()?.filename || th0.filename}
                  language="go"
                  showLineNumbers
                  maxHeight={200}
                />
              }
            >
              <UIArcDiffViewer
                diff={diffText}
                filename={() => liveTh()?.filename || th0.filename}
                label="Patch diff"
                maxHeight={200}
              />
            </Show>
          </ScreenSurface>
        </>
      }
      inspector={
        <ScreenSurface padding={14} gap={12} radius={12}>
          <TabsUnderline
            label="Workbench inspector tabs"
            items={["Tool trace", "Token budget"]}
            value={props.inspectorTab}
            style={{ gap: 14 }}
            fontSize={12.5}
          />
          <Show when={() => props.inspectorTab.get() === 0}>
            <SegmentedControl label="Trace view mode" items={["Steps", "Raw JSON"]} value={props.traceViewMode} />
            <Show when={() => props.traceViewMode.get() === 0}>
              <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                <For each={() => props.traceSteps()} key={(s: ToolStep) => `${s.id}:${s.state}`}>
                  {(step: ToolStep) => (
                    <ScreenSurface muted padding={8} gap={4} radius={9} style={{ px: 10 }}>
                      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 6 }}>
                        <Text style={() => ({ fg: t().foreground, fontSize: 12, fontFamily: "monospace", fontWeight: 500, noWrap: true })}>
                          {step.tool}
                        </Text>
                        <StepBadge step={step} />
                      </Row>
                      {step.args ? (
                        <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, fontFamily: "monospace", noWrap: true, minW: 0 })}>
                          {step.args}
                        </Text>
                      ) : null}
                    </ScreenSurface>
                  )}
                </For>
              </Column>
            </Show>
            <Show when={() => props.traceViewMode.get() === 1}>
              <UIArcJsonViewer
                label="Tool call trace"
                json={() =>
                  JSON.stringify(
                    {
                      thread: props.tid,
                      model: props.model.get(),
                      usage: usage(),
                      steps: props.traceSteps(),
                    },
                    null,
                    2
                  )
                }
                maxHeight={320}
              />
            </Show>
          </Show>
          <Show when={() => props.inspectorTab.get() === 1}>
            <Column style={{ w: "fill", minW: 0, gap: 14 }}>
              <UsageMeter label="Context window" value={() => Math.min(128, usage().total / 1000)} max={128} unit="K" warnAt={0.75} dangerAt={0.92} />
              <UsageMeter label="Tool call budget" value={() => Math.min(32, props.traceSteps().length)} max={32} unit="calls" warnAt={0.75} dangerAt={0.9} />
              <PropertyList padding={10} gap={8} radius={10} style={{ px: 12 }}>
                <KeyValue label="Active model" value={() => props.model.get()} />
                <Separator />
                <KeyValue label="Input / Output" value={() => `${usage().input} / ${usage().output}`} />
                <Separator />
                <KeyValue label="Cached tokens" value={() => String(usage().cached)} />
                <Separator />
                <KeyValue label="Trace steps" value={() => String(props.traceSteps().length)} />
              </PropertyList>
            </Column>
          </Show>
        </ScreenSurface>
      }
    />
  );
}

function StepBadge(props: { step: ToolStep }) {
  const s = props.step;
  let tone: "success" | "warning" | "danger" | "info" = "success";
  let text = `${Math.max(1, s.durationMs)}ms`;
  if (s.state === "awaiting_approval") {
    tone = "warning";
    text = "Needs approval";
  } else if (s.state === "denied") {
    tone = "warning";
    text = "Denied";
  } else if (s.state === "error") {
    tone = "danger";
    text = "Failed";
  }
  return <Badge tone={tone} size="small" pill>{text}</Badge>;
}

function AIChatPanel(props: {
  thread: () => WbThread | undefined;
  fallback: WbThread;
  model: () => string;
  draft: { get: () => string; set: (v: string) => void };
  onSend: () => void;
}) {
  const { t } = useScreenKit();
  const messages = () => props.thread()?.messages || props.fallback.messages;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8 }}>
      <ScrollView
        label="Workbench conversation"
        keepScrollbars={false}
        style={() => ({
          w: "fill",
          minW: 0,
          h: 292,
          overflow: "scroll",
          p: 10,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 12 }}>
          <For each={messages} key={(m: WbMessage) => `${m.id}:${m.rev}`}>
            {(m: WbMessage) => (
              <Show
                when={() => m.role === "user"}
                fallback={
                  <Column style={{ w: "fill", minW: 0, gap: 6 }}>
                    <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                      <ScreenAvatarSmall />
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
                        {m.model || props.model()}
                      </Text>
                    </Row>
                    {m.reasoning ? (
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, lineHeight: 1.4, noWrap: false, pl: 26 })}>
                        {m.reasoning}
                      </Text>
                    ) : null}
                    <For each={() => m.steps} key={(s: ToolStep) => s.id}>
                      {(s: ToolStep) => (
                        <Column style={{ pl: 26, w: "fill", minW: 0 }}>
                          <ScreenSurface muted padding={8} gap={4} radius={9} style={{ px: 10 }}>
                            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 6 }}>
                              <Text style={() => ({ fg: t().foreground, fontSize: 11.5, fontFamily: "monospace", fontWeight: 500, noWrap: true })}>
                                {s.tool}
                              </Text>
                              <StepBadge step={s} />
                            </Row>
                            {s.args ? (
                              <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, fontFamily: "monospace", noWrap: true })}>
                                {s.args}
                              </Text>
                            ) : null}
                            {s.output ? (
                              <Text style={() => ({ fg: t().textSecondary, fontSize: 10.5, fontFamily: "monospace", noWrap: true })}>
                                {s.output}
                              </Text>
                            ) : null}
                          </ScreenSurface>
                        </Column>
                      )}
                    </For>
                    {m.text ? (
                      <Row style={{ pl: 26, w: "fill", minW: 0 }}>
                        <Text style={() => ({ fg: t().foreground, fontSize: 13, lineHeight: 1.45, noWrap: false, grow: 1 })}>
                          {m.text}
                        </Text>
                      </Row>
                    ) : null}
                  </Column>
                }
              >
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", justify: "end" }}>
                  <Row
                    style={() => ({
                      px: 11,
                      py: 8,
                      radius: 12,
                      bg: t().surfaceMuted,
                      borderWidth: 1,
                      borderColor: t().borderSubtle,
                      maxW: 340,
                    })}
                  >
                    <Text style={() => ({ fg: t().foreground, fontSize: 12.5, lineHeight: 1.45, noWrap: false })}>
                      {m.text}
                    </Text>
                  </Row>
                </Row>
              </Show>
            )}
          </For>
        </Column>
      </ScrollView>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", gap: 6 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            grow: 1,
            minW: 0,
            h: 34,
            minH: 34,
            px: 9,
            radius: 9,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          })}
        >
          <Input
            label="Message assistant"
            placeholder="Ask about traces, diffs, or benchmarks..."
            value={() => props.draft.get()}
            onChange={(e: { value?: unknown }) => props.draft.set(String(e.value === undefined ? "" : e.value))}
            onSubmit={props.onSend}
            style={() => ({
              w: "fill",
              minW: 0,
              grow: 1,
              h: 28,
              minH: 28,
              px: 0,
              py: 0,
              borderWidth: 0,
              bg: "#00000000",
              fg: t().foreground,
              placeholderColor: t().textMuted,
              fontSize: 12.5,
              cursor: "text",
            })}
          />
        </Row>
        <UIArcButton
          text="Send"
          variant="primary"
          size="small"
          onClick={props.onSend}
          style={{ minH: 34, h: 34, px: 11, radius: 9, fontSize: 12 }}
        />
      </Row>
    </Column>
  );
}

function ScreenAvatarSmall() {
  return (
    <Box
      style={() => ({
        w: 18,
        h: 18,
        radius: 999,
        shrink: 0,
        align: "center",
        justify: "center",
        bg: "#00000000",
      })}
    >
      <ScreenIcon name="Sparkles" size={13} />
    </Box>
  );
}
