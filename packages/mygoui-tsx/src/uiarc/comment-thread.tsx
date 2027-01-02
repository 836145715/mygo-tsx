import { Box, ButtonBase, Column, For, Input, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, Radii, TypeScale, mixOklab } from "../theme";
import { UIArcAvatar } from "./avatar";
import { UIArcBadge } from "./badge";
import { UIArcButton } from "./button";
import { UIArcIcon } from "./icons";
import { uiarcInputFaceLocal } from "./inputs-helpers";
import { uiarcSpring, uiarcTheme } from "./styles";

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
  collapsed?: boolean;
  replies?: CommentReply[];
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
  collapsed?: boolean;
}

export interface UIArcCommentThreadProps {
  comments: Reactive<CommentItem[]>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  placeholder?: Reactive<string>;
  onReply?: (parentID: string, text: string) => void;
  onReact?: (commentID: string, emoji: string) => void;
  hideComposer?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface CommentTreeItem extends CommentItem {
  reactions?: CommentReaction[];
  replies?: CommentTreeItem[];
}

function asComments(raw: unknown): CommentTreeItem[] {
  return Array.isArray(raw) ? (raw as CommentTreeItem[]) : [];
}

function cloneComments(list: CommentTreeItem[]): CommentTreeItem[] {
  return list.map((item) => ({
    ...item,
    reactions: item.reactions ? item.reactions.map((r) => ({ ...r })) : undefined,
    replies: item.replies ? cloneComments(item.replies as CommentTreeItem[]) : undefined,
  }));
}

function countCommentsTree(list: CommentTreeItem[]): number {
  let total = 0;
  for (const item of list) {
    total += 1 + countCommentsTree((item.replies || []) as CommentTreeItem[]);
  }
  return total;
}

function findCommentInTree(list: CommentTreeItem[], id: string): CommentTreeItem | null {
  for (const item of list) {
    if ((item.id || "") === id) return item;
    const found = findCommentInTree((item.replies || []) as CommentTreeItem[], id);
    if (found) return found;
  }
  return null;
}

function toggleCommentReaction(
  list: CommentTreeItem[],
  id: string,
  emoji: string
): CommentTreeItem[] {
  return list.map((item) => {
    if ((item.id || "") === id) {
      let found = false;
      const reactions = (item.reactions || []).map((reaction) => {
        if (reaction.emoji !== emoji || found) return { ...reaction };
        found = true;
        const mine = !reaction.mine;
        return {
          ...reaction,
          mine,
          count: Math.max(0, reaction.count + (mine ? 1 : -1)),
        };
      });
      if (!found) reactions.push({ emoji, count: 1, mine: true });
      return { ...item, reactions };
    }
    if ((item.replies || []).length > 0) {
      return {
        ...item,
        replies: toggleCommentReaction((item.replies || []) as CommentTreeItem[], id, emoji),
      };
    }
    return { ...item };
  });
}

function appendCommentReply(
  list: CommentTreeItem[],
  parentID: string,
  reply: CommentTreeItem
): CommentTreeItem[] {
  if (parentID === "") return list.concat([reply]);
  return list.map((item) => {
    if ((item.id || "") === parentID) {
      return {
        ...item,
        collapsed: false,
        replies: ((item.replies || []) as CommentTreeItem[]).concat([reply]),
      };
    }
    if ((item.replies || []).length > 0) {
      return {
        ...item,
        replies: appendCommentReply((item.replies || []) as CommentTreeItem[], parentID, reply),
      };
    }
    return { ...item };
  });
}

function setCommentCollapsed(
  list: CommentTreeItem[],
  id: string,
  collapsed: boolean
): CommentTreeItem[] {
  return list.map((item) => {
    if ((item.id || "") === id) return { ...item, collapsed };
    if ((item.replies || []).length > 0) {
      return {
        ...item,
        replies: setCommentCollapsed((item.replies || []) as CommentTreeItem[], id, collapsed),
      };
    }
    return { ...item };
  });
}

interface ReplyBoxProps {
  placeholder: string;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
  style?: StyleSpec | (() => StyleSpec);
}

/** Reference renderInlineReplyBox: input (Enter/Escape) + Reply Primary Small (+ Cancel Ghost). */
function CommentReplyBox(props: ReplyBoxProps): unknown {
  const { t, reduce } = uiarcTheme();
  const draft = signal("");
  const submit = () => {
    const body = String(draft.get()).trim();
    if (!body) return;
    draft.set("");
    props.onSubmit(body);
  };
  const onKeyDown = (event: EventPayload): boolean | void => {
    const mods = event.mods;
    if (mods && ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "string" && mods !== ""))) {
      return false;
    }
    const key = String(event.key || "").toLowerCase();
    if (key === "enter") {
      submit();
      return true;
    }
    if (key === "escape" && props.onCancel) {
      props.onCancel();
      return true;
    }
    return false;
  };
  return (
    <Row
      style={{
        direction: "horizontal",
        align: "center",
        gap: 8,
        w: "fill",
        minW: 0,
        pt: 6,
        pb: 2,
        pl: 0,
        pr: 0,
      }}
    >
      <Input
        label={props.placeholder}
        placeholder={props.placeholder}
        value={draft}
        onKeyDown={onKeyDown}
        onChange={(e: EventPayload) => draft.set(e.value === undefined ? "" : String(e.value))}
        style={(): StyleSpec => ({
          ...uiarcInputFaceLocal(t(), reduce(), false),
          grow: 1,
          minW: 0,
          w: "auto",
          h: 36,
          minH: 36,
        })}
      />
      <UIArcButton
        label="Reply"
        text="Reply"
        variant="primary"
        size="small"
        disabled={() => draft.get().trim() === ""}
        style={() => ({ minH: 36, h: 36 })}
        onClick={submit}
      />
      {props.onCancel ? (
        <UIArcButton
          label="Cancel"
          text="Cancel"
          variant="ghost"
          size="small"
          style={() => ({ minH: 36, h: 36 })}
          onClick={props.onCancel}
        />
      ) : null}
    </Row>
  );
}

/** Nested discussion thread with guide rails, role badges, reactions, collapsible replies and inline composers. */
export function UIArcCommentThread(props: UIArcCommentThreadProps): unknown {
  const { t, reduce } = uiarcTheme();
  const externalSignal = isSignalLike<CommentItem[]>(props.comments) ? props.comments : null;
  const local = signal<CommentTreeItem[]>(
    cloneComments(asComments(readReactive<CommentItem[]>(props.comments, [])))
  );
  const comments = (): CommentTreeItem[] =>
    externalSignal ? cloneComments(asComments(externalSignal.get())) : local.get();
  const writeComments = (next: CommentTreeItem[]) => {
    local.set(next);
    if (externalSignal) externalSignal.set(next as unknown as CommentItem[]);
  };
  const replyTarget = signal("");
  let nextSeq = 0;
  const hideComposer = () => Boolean(readReactive(props.hideComposer, false));
  const title = () => strOf(props.title);
  const placeholder = () => strOf(props.placeholder) || "Add a comment...";
  const label = () => strOf(props.label) || "Comment thread";
  const inputMotion = (): StyleSpec["animate"] =>
    reduce()
      ? { duration: -1, colors: true }
      : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true };

  const handleReact = (id: string, emoji: string) => {
    writeComments(toggleCommentReaction(comments(), id, emoji));
    if (props.onReact) props.onReact(id, emoji);
  };
  const handleReply = (parentID: string, text: string) => {
    let replyID = "";
    do {
      nextSeq += 1;
      replyID = "reply-" + String(nextSeq);
    } while (findCommentInTree(comments(), replyID));
    const reply: CommentTreeItem = {
      id: replyID,
      author: "You",
      time: "Just now",
      text,
    };
    writeComments(appendCommentReply(comments(), parentID, reply));
    if (props.onReply) props.onReply(parentID, text);
  };
  const handleToggleCollapse = (id: string, collapsed: boolean) => {
    writeComments(setCommentCollapsed(comments(), id, collapsed));
  };

  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 18,
      gap: 8,
      radius: Radii.panel,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      shrink: 0,
    }),
    props.style
  );

  const actionButtonStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    gap: 4,
    h: 24,
    minH: 24,
    px: 8,
    py: 0,
    radius: Radii.pill,
    borderWidth: 0,
    bg: "#00000000",
    fg: t().textMuted,
    cursor: "pointer",
    hover: { bg: t().surfaceMuted, fg: t().foreground },
    pressed: { bg: t().surfaceMuted, fg: t().foreground },
    animate: reduce()
      ? { duration: -1, colors: true }
      : { duration: MotionTokens.duration.standard, easing: MotionTokens.ease.standard, colors: true },
  });

  const replyBox = (
    boxPlaceholder: string,
    onSubmit: (text: string) => void,
    onCancel?: () => void
  ) => (
    <CommentReplyBox placeholder={boxPlaceholder} onSubmit={onSubmit} onCancel={onCancel} />
  );

  const renderReaction = (id: string, reaction: CommentReaction) => {
    const emoji = reaction.emoji;
    const mine = Boolean(reaction.mine);
    return (
      <ButtonBase
        label={"React " + emoji + " " + String(reaction.count)}
        role="button"
        checked={() => Boolean(reaction.mine)}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 4,
          h: 24,
          minH: 24,
          px: 8,
          py: 0,
          radius: Radii.pill,
          borderWidth: 1,
          borderColor: mine ? t().accentBorder : t().borderSubtle,
          bg: mine ? t().accentSubtle : t().surfaceMuted,
          fg: mine ? t().foreground : t().textSecondary,
          hover: mine
            ? { bg: mixOklab(t().accentSubtle, t().foreground, 0.04) }
            : { borderColor: t().borderStrong, fg: t().foreground },
          pressed: mine
            ? { bg: mixOklab(t().accentSubtle, t().foreground, 0.07) }
            : { borderColor: t().borderStrong, fg: t().foreground },
          cursor: "pointer",
          animate: inputMotion(),
        })}
        onClick={() => handleReact(id, emoji)}
      >
        <Text style={{ fontSize: 12, noWrap: true }}>{emoji}</Text>
        <Text style={(): StyleSpec => ({ fontSize: 11, fontWeight: TypeScale.labelWeight, fontFeatures: "tnum", noWrap: true })}>
          {String(reaction.count)}
        </Text>
      </ButtonBase>
    );
  };

  const renderItem = (itemInit: CommentTreeItem, depth: number): unknown => {
    const id = itemInit.id || "";
    const replies = (itemInit.replies || []) as CommentTreeItem[];
    const hasReplies = replies.length > 0;
    const expanded = () => !Boolean(itemInit.collapsed);
    const replyOpen = () => replyTarget.get() === id;
    const toggleText = () => {
      if (expanded()) return "Hide replies";
      const n = replies.length;
      return n === 1 ? "Show 1 reply" : "Show " + String(n) + " replies";
    };
    const panelStyle = (): StyleSpec =>
      reduce()
        ? {
            w: "fill",
            minW: 0,
            pt: 6,
            pb: 0,
            pl: 0,
            pr: 0,
            gap: 4,
            animate: { duration: -1, opacity: true, height: true },
            enter: { collapse: true, opacity: 0 },
            exit: { collapse: true, opacity: 0 },
          }
        : {
            w: "fill",
            minW: 0,
            pt: 6,
            pb: 0,
            pl: 0,
            pr: 0,
            gap: 4,
            animate: { spring: uiarcSpring("smooth"), opacity: true, height: true },
            enter: { collapse: true, opacity: 0 },
            exit: { collapse: true, opacity: 0 },
          };
    return (
      <Row
        style={{
          direction: "horizontal",
          align: "stretch",
          gap: 10,
          w: "fill",
          minW: 0,
        }}
      >
        <Column style={{ w: 28, minW: 28, align: "center", shrink: 0 }}>
          <UIArcAvatar name={itemInit.author} src={itemInit.avatarSrc} size="sm" />
          <Show when={() => hasReplies && expanded()}>
            <Box
              accessHidden
              style={(): StyleSpec => ({
                w: 1,
                minW: 1,
                grow: 1,
                minH: 12,
                mt: 6,
                mb: 2,
                bg: t().border,
                shrink: 0,
              })}
            />
          </Show>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 6, pt: 2, pb: 8, pl: 0, pr: 0 }}>
          <Row style={{ direction: "horizontal", align: "center", gap: 8, wrap: true }}>
            <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: true })}>
              {itemInit.author}
            </Text>
            <Show when={() => Boolean(itemInit.role)}>
              <UIArcBadge text={itemInit.role || ""} size="small" pill />
            </Show>
            <Show when={() => Boolean(itemInit.time)}>
              <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: TypeScale.xs, fontFeatures: "tnum", noWrap: true })}>
                {itemInit.time || ""}
              </Text>
            </Show>
          </Row>
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              lineHeight: 1.5,
              noWrap: false,
              selectable: true,
            })}
          >
            {itemInit.text}
          </Text>
          <Row style={{ direction: "horizontal", align: "center", gap: 6, wrap: true }}>
            {(itemInit.reactions || []).map((reaction) => renderReaction(id, reaction))}
            <Show when={() => depth < 3}>
              <ButtonBase
                label={"Reply to " + itemInit.author}
                role="button"
                style={actionButtonStyle}
                onClick={() => replyTarget.set(replyOpen() ? "" : id)}
              >
                <UIArcIcon name="CornerDownRight" size={12} tone="muted" accessHidden />
                <Text style={{ fontSize: 11, fontWeight: TypeScale.labelWeight, noWrap: true }}>Reply</Text>
              </ButtonBase>
              <Show when={() => hasReplies}>
                <ButtonBase
                  label={toggleText}
                  role="button"
                  accessExpanded={expanded}
                  style={actionButtonStyle}
                  onClick={() => handleToggleCollapse(id, expanded())}
                >
                  <UIArcIcon
                    name="ChevronDown"
                    size={12}
                    tone="muted"
                    accessHidden
                    style={(): StyleSpec => ({
                      shrink: 0,
                      rotate: expanded() ? 180 : 0,
                      animate: reduce()
                        ? { duration: -1, pose: true, colors: true }
                        : { spring: uiarcSpring("snappy"), pose: true, colors: true },
                    })}
                  />
                  <Text style={{ fontSize: 11, fontWeight: TypeScale.labelWeight, noWrap: true }}>{toggleText()}</Text>
                </ButtonBase>
              </Show>
            </Show>
          </Row>
          <Show when={() => depth < 3}>
            <Show when={replyOpen}>
              {replyBox(
                "Reply to " + itemInit.author + "...",
                (text: string) => {
                  replyTarget.set("");
                  handleReply(id, text);
                },
                () => replyTarget.set("")
              )}
            </Show>
            <Show when={() => hasReplies && expanded()}>
              <Column style={panelStyle}>
                <For each={() => replies} key={(child: CommentTreeItem) => child.id || child.author + ":" + child.text}>
                  {(child: CommentTreeItem) => renderItem(child, depth + 1)}
                </For>
              </Column>
            </Show>
          </Show>
        </Column>
      </Row>
    );
  };

  const content = (
    <Column style={{ w: "fill", minW: 0, gap: 6, pt: 8, pb: 0, pl: 0, pr: 0 }}>
      <For each={comments} key={(item: CommentTreeItem) => item.id || item.author + ":" + item.text}>
        {(item: CommentTreeItem) => renderItem(item, 0)}
      </For>
    </Column>
  );

  return (
    <Column
      role="group"
      label={label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => title() !== ""}>
        <Row
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            justify: "spaceBetween",
            w: "fill",
            pt: 0,
            pb: 10,
            pl: 0,
            pr: 0,
            borderBottomWidth: 1,
            borderColor: t().borderSubtle,
          })}
        >
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: TypeScale.headingWeight, noWrap: true })}>
            {title()}
          </Text>
          <UIArcBadge
            text={() => {
              const n = countCommentsTree(comments());
              return n === 1 ? "1 comment" : String(n) + " comments";
            }}
            size="small"
            pill
          />
        </Row>
      </Show>
      {content}
      <Show when={() => !hideComposer()}>
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            pt: 8,
            pb: 0,
            pl: 0,
            pr: 0,
            borderTopWidth: 1,
            borderColor: t().borderSubtle,
          })}
        >
          {replyBox(placeholder(), (text: string) => handleReply("", text))}
        </Box>
      </Show>
    </Column>
  );
}
