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
    '<UIArcCommentThread comments={comments} title="Component Review" onReply={(parentID, text) => comments.set(comments.get().concat({ id: "c2", author: "You", text }))} />',
  ].join("\n"),
  api: [
    { name: "comments", type: "Reactive<CommentItem[]>", defaultValue: "[]", description: "Root comments with author, role, reactions and nested replies." },
    { name: "title", type: "Reactive<string>", defaultValue: "—", description: "Optional card heading with comment count pill." },
    { name: "onReply / onReact", type: "callbacks", defaultValue: "—", description: "Hooks when the user submits a reply or toggles a reaction." },
    { name: "hideComposer", type: "Reactive<boolean>", defaultValue: "false", description: "Hide the root comment composer at the bottom." },
  ],
  keyboard: [
    { keys: "Tab, Enter, Space", description: "Reaction pills, reply toggles and the composer Reply button are native controls." },
  ],
  accessibility: "Top-level comments form a list; replies are nested with a 1px guide rail, roles and reactions are labelled buttons, and the composer input is labelled Add a comment.",
  related: ["Chat thread", "Avatar", "Card & Surface"],
}, (_props: ControlPreviewProps): unknown => {
  const comments = signal<CommentItem[]>([...INITIAL]);
  const toggleReaction = (commentID: string, emoji: string) => {
    const toggle = (list?: CommentReaction[]): CommentReaction[] | undefined => {
      if (!list) return list;
      return list.map((reaction) => {
        if (reaction.emoji !== emoji) return reaction;
        const mine = !reaction.mine;
        return { ...reaction, mine, count: Math.max(0, reaction.count + (mine ? 1 : -1)) };
      });
    };
    comments.set(
      comments.get().map((comment) => {
        if (comment.id === commentID) return { ...comment, reactions: toggle(comment.reactions) };
        if ((comment.replies || []).some((reply) => reply.id === commentID)) {
          return {
            ...comment,
            replies: (comment.replies || []).map((reply) =>
              reply.id === commentID ? { ...reply, reactions: toggle(reply.reactions) } : reply
            ),
          };
        }
        return comment;
      })
    );
  };
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <UIArcCommentThread
        comments={comments}
        title="Component Review"
        label="Component Review comments"
        onReply={(_parentID: string, text: string) => {
          const n = comments.get().length + 1;
          comments.set(
            comments.get().concat([
              { id: "c" + n, author: "You", time: "now", text },
            ])
          );
        }}
        onReact={toggleReaction}
      />
    </Column>
  );
});
