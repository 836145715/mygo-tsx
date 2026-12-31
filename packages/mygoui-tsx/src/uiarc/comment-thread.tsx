import { Box, ButtonBase, Column, For, Input, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcAvatar } from "./avatar";
import { UIArcButton } from "./button";
import { UIArcSurface } from "./surface";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface CommentReaction {
  emoji: string;
  count: number;
  mine?: boolean;
}

export interface CommentReply {
  id?: string;
  author: string;
  text: string;
  time?: string;
  avatarSrc?: string;
  role?: string;
  reactions?: CommentReaction[];
}

export interface CommentItem {
  id?: string;
  author: string;
  text: string;
  time?: string;
  avatarSrc?: string;
  role?: string;
  reactions?: CommentReaction[];
  replies?: CommentReply[];
}

export interface UIArcCommentThreadProps {
  comments: Reactive<CommentItem[]>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  onReply?: (parentID: string, text: string) => void;
  onReact?: (commentID: string, emoji: string) => void;
  hideComposer?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asComments(raw: unknown): CommentItem[] {
  return Array.isArray(raw) ? (raw as CommentItem[]) : [];
}

/** Nested discussion thread with guide rails, role badges, reactions and reply composer. */
export function UIArcCommentThread(props: UIArcCommentThreadProps): unknown {
  const { t, reduce } = uiarcTheme();
  const comments = () => asComments(readReactive<CommentItem[]>(props.comments, []));
  const draft = signal("");
  const hideComposer = () => Boolean(readReactive(props.hideComposer, false));
  const title = () => (props.title !== undefined ? strOf(props.title) : "");
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 12 }),
    props.style
  );
  const reactionPill = (reaction: CommentReaction, commentID?: string) => (
    <ButtonBase
      label={reaction.emoji + " " + reaction.count}
      accessSelected={() => Boolean(reaction.mine)}
      style={(): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        gap: 5,
        w: "fit",
        h: 26,
        minH: 26,
        px: 9,
        py: 0,
        radius: 9999,
        borderWidth: 1,
        borderColor: reaction.mine ? t().accentBorder : t().border,
        bg: reaction.mine ? t().accentSubtle : t().surfaceMuted,
        fg: reaction.mine ? t().accent : t().textSecondary,
        fontSize: 12,
        fontFeatures: "tnum",
        cursor: "pointer",
        hover: { borderColor: t().borderStrong },
        animate: uiarcMotion(reduce()),
      })}
      onClick={() => {
        if (commentID && props.onReact) props.onReact(commentID, reaction.emoji);
      }}
    >
      <Text style={{ noWrap: true }}>{reaction.emoji + " " + reaction.count}</Text>
    </ButtonBase>
  );
  const roleBadge = (role?: string) => (
    <Show when={() => Boolean(role)}>
      <Box
        style={(): StyleSpec => ({
          px: 6,
          py: 2,
          radius: 9999,
          bg: t().surfaceMuted,
          borderWidth: 1,
          borderColor: t().borderSubtle,
        })}
      >
        <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 10.5, fontWeight: 600, noWrap: true })}>
          {role || ""}
        </Text>
      </Box>
    </Show>
  );
  const replyRow = (reply: CommentReply, idx: number) => (
    <Row
      key={reply.id || idx + ":" + reply.author + ":" + reply.text}
      style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 8 }}
    >
      <UIArcAvatar name={reply.author} src={reply.avatarSrc} size="small" />
      <Column style={{ w: "fill", minW: 0, gap: 4 }}>
        <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 600, noWrap: true })}>
            {reply.author}
          </Text>
          {roleBadge(reply.role)}
          <Show when={() => Boolean(reply.time)}>
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
              {reply.time || ""}
            </Text>
          </Show>
        </Row>
        <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
          {reply.text}
        </Text>
        <Show when={() => Array.isArray(reply.reactions) && (reply.reactions || []).length > 0}>
          <Row style={{ direction: "horizontal", gap: 6, wrap: true }}>
            {(reply.reactions || []).map((reaction) => reactionPill(reaction))}
          </Row>
        </Show>
      </Column>
    </Row>
  );
  const commentBlock = (comment: CommentItem) => {
    const expanded = signal(true);
    const id = comment.id || "";
    const replies = comment.replies || [];
    return (
      <Column style={{ w: "fill", minW: 0, gap: 10 }}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 10 }}>
          <UIArcAvatar name={comment.author} src={comment.avatarSrc} size="medium" />
          <Column style={{ w: "fill", minW: 0, gap: 4 }}>
            <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: 600, noWrap: true })}>
                {comment.author}
              </Text>
              {roleBadge(comment.role)}
              <Show when={() => Boolean(comment.time)}>
                <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
                  {comment.time || ""}
                </Text>
              </Show>
            </Row>
            <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.sm, lineHeight: 1.5, noWrap: false })}>
              {comment.text}
            </Text>
            <Show when={() => Array.isArray(comment.reactions) && (comment.reactions || []).length > 0}>
              <Row style={{ direction: "horizontal", gap: 6, wrap: true, pt: 2 }}>
                {(comment.reactions || []).map((reaction) => reactionPill(reaction, id))}
              </Row>
            </Show>
          </Column>
        </Row>
        <Show when={() => replies.length > 0}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 10 }}>
            <Box style={(): StyleSpec => ({ w: 1, minW: 1, bg: t().borderSubtle, shrink: 0 })} />
            <Column style={{ w: "fill", minW: 0, gap: 10 }}>
              <Row style={{ direction: "horizontal", gap: 10, align: "center" }}>
                <ButtonBase
                  label={expanded.get() ? "Hide replies" : "Show replies"}
                  style={(): StyleSpec => ({
                    direction: "horizontal",
                    align: "center",
                    gap: 2,
                    w: "fit",
                    h: 24,
                    minH: 24,
                    px: 4,
                    py: 0,
                    radius: 6,
                    borderWidth: 0,
                    bg: "#00000000",
                    fg: t().textMuted,
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: "pointer",
                    hover: { fg: t().foreground },
                  })}
                  onClick={() => expanded.set(!expanded.get())}
                >
                  <Text style={{ noWrap: true }}>{() => (expanded.get() ? "Hide replies" : "Show replies")}</Text>
                </ButtonBase>
              </Row>
              <Show when={() => expanded.get()}>
                <Column style={{ w: "fill", minW: 0, gap: 10 }}>
                  {replies.map((reply, idx) => replyRow(reply, idx))}
                </Column>
              </Show>
            </Column>
          </Row>
        </Show>
      </Column>
    );
  };
  const content = (
    <Column style={{ w: "fill", minW: 0, gap: 14 }}>
      <For each={comments} key={(c: CommentItem) => c.id || c.author + ":" + c.text}>
        {(comment: CommentItem) => commentBlock(comment)}
      </For>
      <Show when={() => !hideComposer()}>
        <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
          <Box style={{ grow: 1, minW: 0 }}>
            <Input
              label="Add a comment"
              placeholder="Add a comment..."
              value={draft}
              onChange={(e: EventPayload) => draft.set(e.value === undefined ? "" : String(e.value))}
              style={(): StyleSpec => ({
                w: "fill",
                minW: 0,
                h: 34,
                minH: 34,
                px: 10,
                radius: 10,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
                fg: t().foreground,
                placeholderColor: t().textMuted,
                fontSize: TypeScale.sm,
              })}
            />
          </Box>
          <UIArcButton
            label="Reply"
            text="Reply"
            variant="secondary"
            size="small"
            onClick={() => {
              const text = String(draft.get()).trim();
              if (!text) return;
              draft.set("");
              if (props.onReply) props.onReply("", text);
            }}
          />
        </Row>
      </Show>
    </Column>
  );
  return (
    <Column
      role="list"
      label={props.label || (() => "Comments")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show
        when={() => title() !== ""}
        fallback={content}
      >
        <UIArcSurface variant="surface" padding={14} style={{ w: "fill", gap: 12 }}>
          <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
            <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}>
              {title()}
            </Text>
            <Box style={(): StyleSpec => ({ px: 8, py: 2, radius: 9999, bg: t().surfaceMuted, borderWidth: 1, borderColor: t().borderSubtle })}>
              <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                {() => String(comments().length)}
              </Text>
            </Box>
          </Row>
          {content}
        </UIArcSurface>
      </Show>
    </Column>
  );
}
