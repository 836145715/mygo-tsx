import { Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcAvatar } from "./avatar";
import { uiarcTheme } from "./styles";

interface ChatMessage {
  id?: string;
  author: string;
  text: string;
  time?: string;
  own?: boolean;
  avatarSrc?: string;
}

export interface UIArcChatThreadProps {
  messages: Reactive<ChatMessage[]>;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asMessages(raw: unknown): ChatMessage[] {
  return Array.isArray(raw) ? (raw as ChatMessage[]) : [];
}

/** Conversation thread with grouped bubbles, avatars and optional own-side alignment. */
export function UIArcChatThread(props: UIArcChatThreadProps): unknown {
  const { t } = uiarcTheme();
  const messages = () => asMessages(readReactive<ChatMessage[]>(props.messages, []));
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 12,
    }),
    props.style
  );
  return (
    <Column
      role="log"
      label={props.label || (() => "Chat thread")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={messages} key={(msg: ChatMessage) => msg.id || msg.author + ":" + msg.text}>
        {(msg: ChatMessage) => (
          <Row
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "start",
              justify: msg.own ? "end" : "start",
              gap: 8,
            })}
          >
            <Show when={() => !msg.own}>
              <UIArcAvatar name={msg.author} src={msg.avatarSrc} size="small" />
            </Show>
            <Column style={{ maxW: 300, minW: 0, gap: 3, align: msg.own ? "end" : "start" }}>
              <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>
                  {msg.own ? "You" : msg.author}
                </Text>
                <Show when={() => Boolean(msg.time)}>
                  <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                    {msg.time || ""}
                  </Text>
                </Show>
              </Row>
              <Row
                style={(): StyleSpec => ({
                  px: 12,
                  py: 8,
                  radius: 14,
                  bg: msg.own ? t().accent : t().surfaceMuted,
                  fg: msg.own ? t().accentForeground : t().foreground,
                  borderWidth: msg.own ? 0 : 1,
                  borderColor: t().border,
                })}
              >
                <Text
                  style={(): StyleSpec => ({
                    fg: msg.own ? t().accentForeground : t().foreground,
                    fontSize: TypeScale.sm,
                    lineHeight: 1.45,
                    noWrap: false,
                  })}
                >
                  {msg.text}
                </Text>
              </Row>
            </Column>
          </Row>
        )}
      </For>
    </Column>
  );
}
