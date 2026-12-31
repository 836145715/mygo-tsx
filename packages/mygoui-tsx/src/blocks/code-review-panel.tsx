import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcDiffViewer } from "../uiarc/diff-viewer";
import { UIArcInput } from "../uiarc/input";
import { UIArcProgressWith } from "../uiarc/progress";
import {
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockMuted,
  BlockSegmented,
  BlockToastOutlet,
  PillOption,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface CodeReviewPanelBlockProps extends CompositionBaseProps {}

interface ReviewFile {
  name: string;
  added: number;
  removed: number;
  oldCode: string;
  newCode: string;
}

const FILES: ReviewFile[] = [
  {
    name: "router.go",
    added: 6,
    removed: 2,
    oldCode: `func routeRequest(ctx context.Context, req *Request) error {
	if req.Path == "" {
		return errors.New("empty path")
	}
	return dispatch(ctx, req)
}`,
    newCode: `func routeRequest(ctx context.Context, req *Request) error {
	ctx, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	if req.Path == "" {
		return ErrEmptyPath
	}
	return dispatch(ctx, req)
}`,
  },
  {
    name: "pool.go",
    added: 4,
    removed: 1,
    oldCode: `func acquireConn(p *Pool) (*Conn, error) {
	return p.idle.Pop()
}`,
    newCode: `func acquireConn(ctx context.Context, p *Pool) (*Conn, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return p.idle.Pop()
}`,
  },
  {
    name: "router_test.go",
    added: 5,
    removed: 0,
    oldCode: `func TestRouteRequest(t *testing.T) {
	err := routeRequest(t.Context(), &Request{Path: "/ok"})
	if err != nil { t.Fatal(err) }
}`,
    newCode: `func TestRouteRequest(t *testing.T) {
	if err := routeRequest(t.Context(), &Request{Path: "/ok"}); err != nil {
		t.Fatal(err)
	}
	if err := routeRequest(t.Context(), &Request{}); !errors.Is(err, ErrEmptyPath) {
		t.Fatalf("got %v, want ErrEmptyPath", err)
	}
}`,
  },
];

interface ReviewThread {
  id: string;
  file: string;
  line: string;
  author: string;
  body: string;
  replies: string[];
  resolved: boolean;
}

const INITIAL_THREADS: ReviewThread[] = [
  {
    id: "th-1",
    file: "router.go",
    line: "L2",
    author: "Neon Reviewer",
    body: "Should the 50ms timeout be configurable via RequestOptions instead of hardcoded?",
    replies: ["Good catch — kept default 50ms and documented it as fallback."],
    resolved: false,
  },
  {
    id: "th-2",
    file: "pool.go",
    line: "L2",
    author: "Maya Lin",
    body: "Checking ctx.Err() before Pop avoids acquiring a dead connection under cancellation.",
    replies: [],
    resolved: true,
  },
  {
    id: "th-3",
    file: "router_test.go",
    line: "L5",
    author: "Neon Reviewer",
    body: "Add a canceled-context assertion for acquireConn as well.",
    replies: [],
    resolved: false,
  },
];

export function CodeReviewPanelBlock(props: CodeReviewPanelBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const activeFileIdx = signal(0);
  const layout = signal("Unified");
  const replyDraft = signal("");
  const prApproved = signal(false);
  const reviewedFiles = signal<Record<string, boolean>>({ "router.go": true });
  const threads = signal<ReviewThread[]>(INITIAL_THREADS.map((th) => ({ ...th, replies: th.replies.slice() })));

  const activeFile = (): ReviewFile => FILES[Math.max(0, Math.min(FILES.length - 1, activeFileIdx.get()))];
  const openThreadCount = (): number => threads.get().filter((th) => !th.resolved).length;
  const reviewedCount = (): number => {
    const m = reviewedFiles.get();
    let n = 0;
    for (const f of FILES) if (m[f.name]) n++;
    return (n * 100) / FILES.length;
  };
  const fileThreads = (): ReviewThread[] => {
    const fname = activeFile().name;
    return threads.get().filter((th) => th.file === fname);
  };

  const toggleReviewed = () => {
    const fname = activeFile().name;
    reviewedFiles.update((m) => ({ ...m, [fname]: !m[fname] }));
  };

  const toggleThread = (id: string) => {
    threads.update((list) => list.map((th) => (th.id === id ? { ...th, resolved: !th.resolved } : th)));
  };

  const postComment = () => {
    const txt = replyDraft.get().trim();
    if (txt === "") return;
    const list = fileThreads();
    if (list.length === 0) return;
    const firstId = list[0].id;
    threads.update((all) =>
      all.map((th) => (th.id === firstId ? { ...th, replies: [...th.replies, txt] } : th))
    );
    replyDraft.set("");
  };

  const threadsForActive = (): ReviewThread[] => fileThreads();

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Code review"
        subtitle="Inspect multi-file diffs, reply inline, resolve review threads, and approve PR #418"
        trailing={
          <>
            <Badge tone="warning" pill>
              {() => (openThreadCount() > 0 ? `${openThreadCount()} open threads` : "All threads resolved")}
            </Badge>
            <BlockButton
              label={() => (prApproved.get() ? "Approved" : "Approve PR")}
              variant="primary"
              disabled={() => prApproved.get() || openThreadCount() > 0}
              onClick={() => {
                prApproved.set(true);
                toasts.push("Approved PR #418", { type: "success" });
              }}
            />
          </>
        }
      />

      <UIArcProgressWith
        label="Files reviewed"
        showValue
        value={() => reviewedCount() / 100}
        style={{ maxW: "fill" }}
      />

      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
        <Row style={{ direction: "horizontal", wrap: true, gap: 6, grow: 1, minW: 0 }}>
          {FILES.map((file, idx) => (
            <PillOption
              key={file.name}
              label={`${file.name} (+${file.added}/-${file.removed})`}
              active={() => activeFileIdx.get() === idx}
              onClick={() => activeFileIdx.set(idx)}
            />
          ))}
        </Row>
        <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
          <BlockButton
            label={() => (reviewedFiles.get()[activeFile().name] ? "Reviewed ✓" : "Mark reviewed")}
            variant="secondary"
            onClick={toggleReviewed}
          />
          <BlockSegmented label="Diff layout" items={["Unified", "Split"]} value={layout} />
        </Row>
      </Row>

      <UIArcDiffViewer
        label={() => "Diff for " + activeFile().name}
        filename={() => activeFile().name}
        language="go"
        oldText={() => activeFile().oldCode}
        newText={() => activeFile().newCode}
        layoutSignal={() => (layout.get() === "Split" ? "split" : "unified")}
        hideLayoutToggle={true}
        maxHeight={190}
      />

      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        <For each={threadsForActive} key={(th: ReviewThread) => th.id}>
          {(th: ReviewThread) => (
            <BlockMuted padding={10} gap={6} radius={10} style={{ px: 12 }}>
              <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: false })}>
                  {`${th.author} · ${th.file} (${th.line})`}
                </Text>
                <BlockButton
                  label={() => (th.resolved ? "Reopen" : "Resolve")}
                  variant="ghost"
                  onClick={() => toggleThread(th.id)}
                />
              </Row>
              <Text style={() => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.45, noWrap: false })}>
                {th.body}
              </Text>
              <Show when={() => th.replies.length > 0}>
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: false })}>
                  {() => "Reply: " + th.replies[th.replies.length - 1]}
                </Text>
              </Show>
            </BlockMuted>
          )}
        </For>

        <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill" }}>
          <UIArcInput
            label="Inline comment"
            placeholder="Reply to active file thread..."
            value={replyDraft}
            onChange={(v: string) => replyDraft.set(v)}
            style={{ grow: 1, minW: 0 }}
          />
          <BlockButton label="Post comment" variant="secondary" onClick={postComment} />
        </Row>
      </Column>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
