import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcField } from "../uiarc/field";
import {
  type CompositionBaseProps,
  DynamicBadge,
  type MonoLine,
  MonoBlock,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface CodeReviewPanelBlockProps extends CompositionBaseProps {}

const DIFF: MonoLine[] = [
  { text: "packages/ui/sidebar.tsx", tone: "accent" },
  { text: "  42  export function Sidebar(props: SidebarProps) {", tone: "muted" },
  { text: "- 43    const open = signal(false);", tone: "removed" },
  { text: "+ 43    const open = usePersistentSignal(\"sidebar.open\", false);", tone: "added" },
  { text: "+ 44    const width = viewportWidthFor(windowSize());", tone: "added" },
  { text: "  45    return <Column style={{ w: width }}>…</Column>;", tone: "muted" },
];

interface ReviewComment {
  id: string;
  author: string;
  text: string;
}

export function CodeReviewPanelBlock(props: CodeReviewPanelBlockProps = {}) {
  const { t } = useCompositionView();
  const decision = signal("Review pending");
  const comment = signal("");
  const comments = signal<ReviewComment[]>([
    { id: "c0", author: "Devon Ruiz", text: "Nice cleanup on the persisted sidebar state. Add a test for the storage fallback." },
  ]);
  const counter = signal(1);
  const approve = () => decision.set("Approved");
  const requestChanges = () => decision.set("Changes requested");
  const addComment = () => {
    const text = comment.get().trim();
    if (!text) return;
    const id = "c" + counter.get();
    counter.set(counter.get() + 1);
    comments.update((list) => [...list, { id, author: "You", text }]);
    comment.set("");
  };
  const tone = () =>
    decision.get() === "Approved" ? ("success" as const) : decision.get() === "Changes requested" ? ("danger" as const) : ("warning" as const);

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Code review · PR #482"
        subtitle="Persist sidebar state across reloads"
        trailing={<DynamicBadge tone={tone} size="small" dot>{() => decision.get()}</DynamicBadge>}
      />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <Badge tone="success" size="small">+128</Badge>
        <Badge tone="danger" size="small">−42</Badge>
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
          3 files changed · 2 approvals required
        </Text>
      </Row>
      <MonoBlock label="review-diff" lines={() => DIFF} maxH={150} />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Approve pull request" text="Approve" variant="primary" size="small" onClick={approve} />
        <UIArcButton label="Request changes" text="Request changes" variant="secondary" size="small" onClick={requestChanges} />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
          {() => `Status: ${decision.get()}`}
        </Text>
      </Row>
      <Separator />
      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
        <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
          REVIEW COMMENTS
        </Text>
        <For each={() => comments.get()} key={(c: ReviewComment) => c.id}>
          {(item: ReviewComment) => (
            <Column
              style={() => ({
                w: "fill",
                minW: 0,
                p: 9,
                gap: 3,
                radius: 10,
                borderWidth: 1,
                borderColor: t().borderSubtle,
                bg: t().surfaceMuted,
              })}
            >
              <Text style={() => ({ fg: t().textSecondary, fontSize: 11, fontWeight: 600, noWrap: true })}>
                {item.author}
              </Text>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
                {item.text}
              </Text>
            </Column>
          )}
        </For>
        <UIArcField label="Review comment" placeholder="Leave a review comment…" value={comment} />
        <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
          <UIArcButton label="Add review comment" text="Add comment" variant="secondary" size="small" onClick={addComment} />
        </Row>
      </Column>
    </Surface>
  );
}
