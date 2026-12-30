import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcCommentThread } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const INITIAL = [
  {
    id: "c1",
    author: "Grace Hopper",
    time: "2h ago",
    text: "Should the diff viewer keep dual line numbers?",
    replies: [
      { id: "r1", author: "Linus Torvalds", time: "1h ago", text: "Yes — it matches our review tooling." },
    ],
  },
  {
    id: "c2",
    author: "Ada Lovelace",
    time: "45m ago",
    text: "I will check the contrast ratios in dark mode.",
  },
];

export default defineControlPage({
  summary: "Thread comments with nested replies and author avatars.",
  code: [
    'import { UIArcCommentThread } from "mygoui-tsx";',
    "",
    'const comments = [{ author: "Grace", text: "Looks good", replies: [{ author: "Ada", text: "Agreed" }] }];',
    "",
    "<UIArcCommentThread comments={comments} />",
  ].join("\n"),
  api: [
    { name: "comments", type: "Reactive<CommentItem[]>", defaultValue: "[]", description: "Top-level comments with optional nested replies." },
    { name: "label", type: "Reactive<string>", defaultValue: "Comments", description: "Accessible list name." },
  ],
  keyboard: [{ keys: "Tab", description: "Comments are read-only content." }],
  accessibility: "Top-level comments form a list; replies are nested inside each comment card with author names.",
  related: ["Chat thread", "Avatar", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const comments = signal([...INITIAL]);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <UIArcCommentThread comments={comments} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Add comment"
          text="Add comment"
          variant="secondary"
          size="small"
          onClick={() => {
            const n = comments.get().length + 1;
            comments.set(
              comments.get().concat([{ id: "c" + n, author: "You", time: "now", text: "Looks ready to merge from my side." }])
            );
          }}
        />
        <UIArcButton label="Reset comments" text="Reset comments" variant="ghost" size="small" onClick={() => comments.set([...INITIAL])} />
        <Text style={stateStyle}>{() => "comments: " + comments.get().length}</Text>
      </Row>
    </Column>
  );
});
