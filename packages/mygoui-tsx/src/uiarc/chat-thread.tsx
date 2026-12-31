import { Box, ButtonBase, Column, For, Input, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcAvatar } from "./avatar";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";
import { UIArcTextShimmer } from "./text-shimmer";

interface ChatMessage {
  id?: string;
  author: string;
  text: string;
  time?: string;
  own?: boolean;
  avatarSrc?: string;
  system?: boolean;
  day?: string;
}

export interface UIArcChatThreadProps {
  messages: Reactive<ChatMessage[]>;
  label?: Reactive<string>;
  height?: number;
  typing?: Reactive<boolean>;
  typingLabel?: Reactive<string>;
  onSend?: (text: string) => void;
  hideComposer?: Reactive<boolean>;
  hideCopy?: Reactive<boolean>;
  placeholder?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asMessages(raw: unknown): ChatMessage[] {
  return Array.isArray(raw) ? (raw as ChatMessage[]) : [];
}

/** Conversation thread with day/system rows, copy actions, typing shimmer and composer. */
export function UIArcChatThread(props: UIArcChatThreadProps): unknown {
  const { t, reduce } = uiarcTheme();
  const messages = () => asMessages(readReactive<ChatMessage[]>(props.messages, []));
  const draft = signal("");
  const typing = () => Boolean(readReactive(props.typing, false));
  const hideComposer = () => Boolean(readReactive(props.hideComposer, false));
  const hideCopy = () => Boolean(readReactive(props.hideCopy, false));
  const typingLabel = () => (props.typingLabel !== undefined ? strOf(props.typingLabel) : "Assistant is thinking...");
  const placeholder = () => (props.placeholder !== undefined ? strOf(props.placeholder) : "Type a message...");
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 10,
    }),
    props.style
  );
  const send = () => {
    const text = String(draft.get()).trim();
    if (!text) return;
    draft.set("");
    if (props.onSend) props.onSend(text);
  };
  const dayFor = (msg: ChatMessage, index: number): string => {
    if (!msg.day) return "";
    if (index === 0) return msg.day;
    return messages()[index - 1]?.day === msg.day ? "" : msg.day;
  };
  const copyButton = () => (
    <Show when={() => !hideCopy()}>
      <ButtonBase
        label="Copy message"
        style={(): StyleSpec => ({
          w: 22,
          h: 22,
          minW: 22,
          minH: 22,
          p: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textMuted,
          cursor: "pointer",
          hover: { bg: t().surfaceMuted, fg: t().foreground },
          animate: uiarcMotion(reduce()),
        })}
        onClick={() => undefined}
      >
        <UIArcIcon name="Copy" size={12} tone="inherit" accessHidden />
      </ButtonBase>
    </Show>
  );
  return (
    <Column
      role="log"
      label={props.label || (() => "Chat thread")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <ScrollView
        fadeEdges
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          maxH: props.height || 310,
          h: props.height || "fit",
        })}
      >
        <Column style={{ w: "fill", minW: 0, gap: 12, p: 2 }}>
          <For each={messages} key={(msg: ChatMessage) => msg.id || msg.author + ":" + msg.text}>
            {(msg: ChatMessage) => {
              const index = () => messages().indexOf(msg);
              const day = () => dayFor(msg, index());
              return (
                <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                  <Show when={() => day() !== ""}>
                    <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>
                      {day()}
                    </Text>
                  </Show>
                  <Show when={() => Boolean(msg.system)}>
                    <Row style={{ w: "fill", minW: 0, direction: "horizontal", justify: "center" }}>
                      <Box
                        style={(): StyleSpec => ({
                          px: 10,
                          py: 4,
                          radius: 9999,
                          bg: t().surfaceMuted,
                          borderWidth: 1,
                          borderColor: t().borderSubtle,
                        })}
                      >
                        <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 11.5, noWrap: true })}>
                          {msg.text}
                        </Text>
                      </Box>
                    </Row>
                  </Show>
                  <Show when={() => !msg.system}>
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
                      <Show when={() => Boolean(msg.own)}>
                        <Column style={{ maxW: 420, minW: 0, grow: 1, gap: 3, align: "end" }}>
                          <Row style={{ direction: "horizontal", align: "center", gap: 4 }}>
                            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>
                              {msg.author}
                            </Text>
                            <Show when={() => Boolean(msg.time)}>
                              <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                                {msg.time || ""}
                              </Text>
                            </Show>
                            {copyButton()}
                          </Row>
                          <Row
                            style={(): StyleSpec => ({
                              px: 12,
                              py: 8,
                              radius: 14,
                              bg: t().foreground,
                              fg: t().background,
                              borderWidth: 0,
                            })}
                          >
                            <Text style={(): StyleSpec => ({ fg: t().background, fontSize: TypeScale.sm, lineHeight: 1.45, noWrap: false })}>
                              {msg.text}
                            </Text>
                          </Row>
                        </Column>
                        <UIArcAvatar name={msg.author} src={msg.avatarSrc} size="small" />
                      </Show>
                      <Show when={() => !Boolean(msg.own)}>
                        <UIArcAvatar name={msg.author} src={msg.avatarSrc} size="small" />
                        <Column style={{ maxW: 420, minW: 0, grow: 1, gap: 3, align: "start" }}>
                          <Row style={{ direction: "horizontal", align: "center", gap: 4 }}>
                            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>
                              {msg.author}
                            </Text>
                            <Show when={() => Boolean(msg.time)}>
                              <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                                {msg.time || ""}
                              </Text>
                            </Show>
                            {copyButton()}
                          </Row>
                          <Row
                            style={(): StyleSpec => ({
                              px: 12,
                              py: 8,
                              radius: 14,
                              bg: t().surfaceMuted,
                              fg: t().foreground,
                              borderWidth: 1,
                              borderColor: t().border,
                            })}
                          >
                            <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.sm, lineHeight: 1.45, noWrap: false })}>
                              {msg.text}
                            </Text>
                          </Row>
                        </Column>
                      </Show>
                    </Row>
                  </Show>
                </Column>
              );
            }}
          </For>
          <Show when={typing}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 8 }}>
              <UIArcAvatar name="Copilot" size="small" />
              <Column style={{ gap: 3, minW: 0 }}>
                <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 11.5, fontWeight: 500, noWrap: true })}>Copilot</Text>
                <Box
                  style={(): StyleSpec => ({
                    px: 12,
                    py: 8,
                    radius: 14,
                    bg: t().surfaceMuted,
                    borderWidth: 1,
                    borderColor: t().border,
                  })}
                >
                  <UIArcTextShimmer text={typingLabel} size={12} />
                </Box>
              </Column>
            </Row>
          </Show>
        </Column>
      </ScrollView>
      <Show when={() => !hideComposer()}>
        <Row
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            gap: 8,
            p: 4,
            radius: 14,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          })}
        >
          <Box style={{ grow: 1, minW: 0 }}>
            <Input
              label="Message"
              placeholder={placeholder}
              value={draft}
              onSubmit={() => send()}
              onChange={(e: EventPayload) => draft.set(e.value === undefined ? "" : String(e.value))}
              style={(): StyleSpec => ({
                w: "fill",
                minW: 0,
                h: 34,
                minH: 34,
                px: 10,
                borderWidth: 0,
                bg: "#00000000",
                fg: t().foreground,
                placeholderColor: t().textMuted,
                fontSize: TypeScale.sm,
              })}
            />
          </Box>
          <ButtonBase
            label="Send message"
            style={(): StyleSpec => ({
              w: 32,
              h: 32,
              minW: 32,
              minH: 32,
              p: 0,
              radius: 9999,
              borderWidth: 0,
              bg: t().accent,
              fg: t().accentForeground,
              cursor: "pointer",
              animate: uiarcMotion(reduce()),
            })}
            onClick={send}
          >
            <UIArcIcon name="ArrowUp" size={15} tone="inherit" accessHidden />
          </ButtonBase>
        </Row>
      </Show>
    </Column>
  );
}
