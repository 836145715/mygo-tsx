import { Box, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcAvatar } from "./avatar";
import { UIArcSurface } from "./surface";
import { uiarcTheme } from "./styles";

interface CommentReply {
  id?: string;
  author: string;
  text: string;
  time?: string;
  avatarSrc?: string;
}

interface CommentItem {
  id?: string;
  author: string;
  text: string;
  time?: string;
  avatarSrc?: string;
  replies?: CommentReply[];
}

export interface UIArcCommentThreadProps {
  comments: Reactive<CommentItem[]>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asComments(raw: unknown): CommentItem[] {
  return Array.isArray(raw) ? (raw as CommentItem[]) : [];
}

/** Comment thread with avatar rows, nested replies and indentation rails. */
export function UIArcCommentThread(props: UIArcCommentThreadProps): unknown {
  const { t } = uiarcTheme();
  const comments = () => asComments(readReactive<CommentItem[]>(props.comments, []));
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 12 }),
    props.style
  );
  const replyRow = (reply: CommentReply) => (
    <Row
      key={reply.id || reply.author + ":" + reply.text}
      style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 8 }}
    >
      <UIArcAvatar name={reply.author} src={reply.avatarSrc} size="small" />
      <Column style={{ w: "fill", minW: 0, gap: 2 }}>
        <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 600, noWrap: true })}>
            {reply.author}
          </Text>
          <Show when={() => Boolean(reply.time)}>
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
              {reply.time || ""}
            </Text>
          </Show>
        </Row>
        <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
          {reply.text}
        </Text>
      </Column>
    </Row>
  );
  return (
    <Column
      role="list"
      label={props.label || (() => "Comments")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={comments} key={(c: CommentItem) => c.id || c.author + ":" + c.text}>
        {(comment: CommentItem) => (
          <UIArcSurface variant="surface" padding={12} style={{ gap: 10 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 10 }}>
              <UIArcAvatar name={comment.author} src={comment.avatarSrc} size="medium" />
              <Column style={{ w: "fill", minW: 0, gap: 3 }}>
                <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                  <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: 600, noWrap: true })}>
                    {comment.author}
                  </Text>
                  <Show when={() => Boolean(comment.time)}>
                    <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
                      {comment.time || ""}
                    </Text>
                  </Show>
                </Row>
                <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.sm, lineHeight: 1.5, noWrap: false })}>
                  {comment.text}
                </Text>
              </Column>
            </Row>
            <Show when={() => Array.isArray(comment.replies) && (comment.replies || []).length > 0}>
              <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 10 }}>
                <Box style={(): StyleSpec => ({ w: 2, minW: 2, radius: 1, bg: t().borderSubtle, shrink: 0 })} />
                <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                  {(comment.replies || []).map((reply) => replyRow(reply))}
                </Column>
              </Row>
            </Show>
          </UIArcSurface>
        )}
      </For>
    </Column>
  );
}
