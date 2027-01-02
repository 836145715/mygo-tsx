import { Column, signal } from "@mygo-tsx/core";
import { UIArcCommentThread } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

type CommentReaction = { emoji: string; count: number; mine?: boolean };
type CommentReply = {
  id: string;
  author: string;
  role?: string;
  text: string;
  time?: string;
  reactions?: CommentReaction[];
};
type CommentItem = {
  id: string;
  author: string;
  role?: string;
  text: string;
  time?: string;
  reactions?: CommentReaction[];
  replies?: CommentReply[];
};

const INITIAL: CommentItem[] = [
  {
    id: "c1",
    author: "Olivia Chen",
    role: "Maintainer",
    time: "2h ago",
    text: "Aligned the surface tokens and 1px hairline guides with TreeTable so nested threads feel native.",
    reactions: [
      { emoji: "👍", count: 4, mine: true },
      { emoji: "🎉", count: 2 },
    ],
    replies: [
      {
        id: "c1-1",
        author: "Nathan Brooks",
        time: "1h ago",
        text: "Checked both light and dark Neutral palettes—contrast on muted timestamps looks sharp.",
        reactions: [{ emoji: "👍", count: 1 }],
      },
    ],
  },
];

export default defineControlPage({
  summary: "Nested discussion thread with 1px vertical guide lines, role badges, toggleable reactions, collapsible replies, and inline reply composers.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcCommentThread } from "mygoui-tsx";',
    "",
    "const comments = signal([",
    '  { id: "c1", author: "Olivia Chen", role: "Maintainer", text: "Aligned the surface tokens..." },',
    "]);",
    "",
    '<UIArcCommentThread comments={comments} title="Component Review" />',
  ].join("\n"),
  api: [
    { name: "comments", type: "Reactive<CommentItem[]>", defaultValue: "[]", description: "Controlled comments with author, role, reactions and nested replies; reactions, replies and collapse state write back to the signal." },
    { name: "title", type: "Reactive<string>", defaultValue: "—", description: "Optional card heading with comment count pill." },
    { name: "onReply / onReact", type: "callbacks", defaultValue: "—", description: "Optional notification hooks after the component updates the comments signal." },
    { name: "hideComposer", type: "Reactive<boolean>", defaultValue: "false", description: "Hide the root comment composer at the bottom." },
  ],
  keyboard: [
    { keys: "Tab, Enter, Space, Escape", description: "Reaction pills, reply toggles and the composer controls are native; Enter submits and Escape cancels inline replies." },
  ],
  accessibility: "Top-level comments sit inside a Comment thread group; replies are nested with a 1px guide rail, reactions are labelled React buttons, and the composer input follows the Add a comment... placeholder.",
  related: ["Chat thread", "Avatar", "Card & Surface"],
}, (_props: ControlPreviewProps): unknown => {
  const comments = signal<CommentItem[]>([...INITIAL]);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcCommentThread
        comments={comments}
        title="Component Review"
        label="Component Review comments"
      />
    </Column>
  );
});
