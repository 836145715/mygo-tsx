import { Box, Column, For, Input, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, TypeScale } from "../theme";
import { UIArcAvatar } from "./avatar";
import { UIArcButton } from "./button";
import { UIArcIcon } from "./icons";
import { uiarcInputFaceLocal } from "./inputs-helpers";
import { uiarcTheme } from "./styles";
import { UIArcTextShimmer } from "./text-shimmer";
import { ViewerCopyButton, viewerPanelStyle } from "./viewers-parts";

interface ChatMessage {
  id?: string;
  author: string;
  text: string;
  time?: string;
  own?: boolean;
  avatarSrc?: string;
  system?: boolean;
  day?: string;
  streaming?: boolean;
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

/** Reference avatar initials: first letter of the first and last words. */
function chatInitials(name: string): string {
  let first = "";
  let last = "";
  let inWord = false;
  for (const raw of name) {
    const letter = /[\p{L}\p{N}]/u.test(raw);
    if (letter && !inWord) {
      const ch = raw.toUpperCase();
      if (first === "") first = ch;
      else last = ch;
    }
    inWord = letter;
  }
  return first + last;
}

function ChatAvatar(props: { name: string; src?: string }): unknown {
  const { t } = uiarcTheme();
  const src = props.src || "";
  if (src !== "") {
    return <UIArcAvatar name={props.name} src={src} size="small" />;
  }
  return (
    <Box
      role="group"
      label={props.name}
      style={(): StyleSpec => ({
        w: 28,
        h: 28,
        minW: 28,
        minH: 28,
        radius: 9999,
        shrink: 0,
      })}
    >
      <Box
        style={(): StyleSpec => ({
          w: "fill",
          h: "fill",
          radius: 9999,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          fg: t().foreground,
          overflow: "clip",
          align: "center",
          justify: "center",
        })}
      >
        <Text
          accessHidden
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: 10,
            fontWeight: 500,
            noWrap: true,
          })}
        >
          {chatInitials(props.name)}
        </Text>
      </Box>
    </Box>
  );
}

/** Conversation thread with day/system rows, copy actions, typing shimmer and composer. */
export function UIArcChatThread(props: UIArcChatThreadProps): unknown {
  const { t, reduce } = uiarcTheme();
  const messages = () => asMessages(readReactive<ChatMessage[]>(props.messages, []));
  const draft = signal("");
  const typing = () => Boolean(readReactive(props.typing, false));
  const hideComposer = () => Boolean(readReactive(props.hideComposer, false));
  const hideCopy = () => Boolean(readReactive(props.hideCopy, false));
  const height = (): number => (props.height && props.height > 0 ? props.height : 380);
  const label = () => (props.label !== undefined ? strOf(props.label) : "Conversation");
  const typingLabel = () => (props.typingLabel !== undefined ? strOf(props.typingLabel) : "Thinking...");
  const placeholder = () => (props.placeholder !== undefined ? strOf(props.placeholder) : "Send a message...");
  const style = mergeStyle(
    (): StyleSpec => ({
      ...viewerPanelStyle(t()),
      h: height(),
    }),
    props.style
  );
  const send = () => {
    const text = String(draft.get()).trim();
    if (!text) return;
    draft.set("");
    if (props.onSend) props.onSend(text);
  };
  const bubbleStyle = (msg: ChatMessage): StyleSpec => {
    const tk = t();
    if (msg.own) {
      return {
        py: 10,
        px: 14,
        radius: 16,
        borderWidth: 1,
        borderColor: tk.foreground,
        bg: tk.foreground,
        fg: tk.background,
        minW: 0,
      };
    }
    return {
      py: 10,
      px: 14,
      radius: 16,
      borderWidth: 1,
      borderColor: tk.borderSubtle,
      bg: tk.surfaceMuted,
      fg: tk.foreground,
      minW: 0,
    };
  };
  const copyButton = (text: () => string) => (
    <Show when={() => !hideCopy()}>
      <ViewerCopyButton
        text={text}
        label="Copy message"
        variant="icon"
        size={26}
        radius={8}
        iconSize={16}
        style={() => ({ alignSelf: "center", borderWidth: 1, borderColor: "#00000000" })}
      />
    </Show>
  );
  return (
    <Column
      role="group"
      label={label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <ScrollView
        label={() => label() + " messages"}
        keepScrollbars
        followEnd
        fadeEdges={{ edges: "vertical", size: 28 }}
        scrollbar={() => ({
          trackWidth: 11,
          thumbWidth: 5,
          radius: 999,
          minLength: 28,
          thumb: alpha(t().foreground, 0.28),
          hover: alpha(t().foreground, 0.48),
          active: alpha(t().foreground, 0.62),
        })}
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          grow: 1,
          minH: 0,
        })}
      >
        <Column role="log" label="Chat messages" style={{ w: "fill", minW: 0, gap: 14, p: 16 }}>
          <For each={messages} key={(msg: ChatMessage) => msg.id || msg.author + ":" + msg.text}>
            {(msg: ChatMessage) => (
              <>
                <Show when={() => Boolean(msg.day)}>
                  <Row
                    style={(): StyleSpec => ({
                      direction: "horizontal",
                      justify: "center",
                      w: "fill",
                      py: 2,
                      px: 0,
                      shrink: 0,
                    })}
                  >
                    <Box
                      style={(): StyleSpec => ({
                        py: 3,
                        px: 10,
                        radius: 9999,
                        borderWidth: 1,
                        borderColor: t().borderSubtle,
                        bg: t().surfaceMuted,
                      })}
                    >
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().textMuted,
                          fontSize: 11,
                          fontWeight: TypeScale.labelWeight,
                          noWrap: true,
                        })}
                      >
                        {msg.day || ""}
                      </Text>
                    </Box>
                  </Row>
                </Show>
                <Show when={() => Boolean(msg.system)}>
                  <Row
                    style={{
                      w: "fill",
                      minW: 0,
                      direction: "horizontal",
                      justify: "center",
                      shrink: 0,
                    }}
                  >
                    <Box
                      style={(): StyleSpec => ({
                        py: 6,
                        px: 12,
                        radius: 9999,
                        borderWidth: 1,
                        borderColor: t().borderSubtle,
                        bg: t().surfaceMuted,
                        maxW: 520,
                        minW: 0,
                      })}
                    >
                      <Text
                        style={(): StyleSpec => ({
                          fg: t().textSecondary,
                          fontSize: TypeScale.xs,
                          textAlign: "center",
                          noWrap: false,
                          minW: 0,
                        })}
                      >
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
                      gap: 10,
                      shrink: 0,
                    })}
                  >
                    <Show when={() => !msg.own}>
                      <ChatAvatar name={msg.author || "Assistant"} src={msg.avatarSrc} />
                    </Show>
                    <Column
                      style={(): StyleSpec => ({
                        maxW: { percent: 78 },
                        minW: 0,
                        gap: 4,
                        align: msg.own ? "end" : "start",
                      })}
                    >
                      <Row
                        style={(): StyleSpec => ({
                          direction: "horizontal",
                          align: "center",
                          gap: 8,
                          minW: 0,
                        })}
                      >
                        <Show when={() => !msg.own && Boolean(msg.author)}>
                          <Text
                            style={(): StyleSpec => ({
                              fg: t().foreground,
                              fontSize: TypeScale.xs,
                              fontWeight: TypeScale.labelWeight,
                              noWrap: true,
                            })}
                          >
                            {msg.author}
                          </Text>
                        </Show>
                        <Show when={() => Boolean(msg.time)}>
                          <Text
                            style={(): StyleSpec => ({
                              fg: t().textMuted,
                              fontSize: 11,
                              fontFeatures: "tnum",
                              noWrap: true,
                            })}
                          >
                            {msg.time || ""}
                          </Text>
                        </Show>
                        <Show when={() => Boolean(msg.streaming)}>
                          <UIArcTextShimmer text="Streaming" size={TypeScale.xs} />
                        </Show>
                      </Row>
                      <Row
                        style={(): StyleSpec => ({
                          direction: "horizontal",
                          align: "end",
                          gap: 6,
                          minW: 0,
                        })}
                      >
                        <Show when={() => Boolean(msg.own)}>
                          {copyButton(() => msg.text)}
                        </Show>
                        <Box style={(): StyleSpec => bubbleStyle(msg)}>
                          <Text
                            style={(): StyleSpec => ({
                              fg: msg.own ? t().background : t().foreground,
                              fontSize: TypeScale.sm,
                              lineHeight: 1.48,
                              minW: 0,
                              noWrap: false,
                              selectable: true,
                            })}
                          >
                            {msg.text}
                          </Text>
                        </Box>
                        <Show when={() => !msg.own}>
                          {copyButton(() => msg.text)}
                        </Show>
                      </Row>
                    </Column>
                    <Show when={() => Boolean(msg.own)}>
                      <ChatAvatar name={msg.author || "You"} src={msg.avatarSrc} />
                    </Show>
                  </Row>
                </Show>
              </>
            )}
          </For>
          <Show when={typing}>
            <Row
              style={{
                direction: "horizontal",
                align: "center",
                gap: 10,
                shrink: 0,
              }}
            >
              <ChatAvatar name="Assistant" />
              <Box
                style={(): StyleSpec => ({
                  py: 8,
                  px: 12,
                  radius: 18,
                  borderWidth: 1,
                  borderColor: t().borderSubtle,
                  bg: t().surfaceMuted,
                })}
              >
                <UIArcTextShimmer text={typingLabel} size={TypeScale.xs} />
              </Box>
            </Row>
          </Show>
        </Column>
      </ScrollView>
      <Show when={() => !hideComposer()}>
        <Column style={{ w: "fill", minW: 0, gap: 0, shrink: 0 }}>
          <Box style={(): StyleSpec => ({ w: "fill", h: 1, minH: 1, bg: t().borderSubtle, shrink: 0 })} />
          <Row
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "center",
              gap: 8,
              py: 10,
              px: 12,
              shrink: 0,
              bg: t().surface,
            })}
          >
            <Input
              label="Chat message"
              placeholder={placeholder}
              value={draft}
              onSubmit={() => send()}
              onChange={(e: EventPayload) => draft.set(e.value === undefined ? "" : String(e.value))}
              style={(): StyleSpec => ({
                ...uiarcInputFaceLocal(t(), reduce(), false),
                h: 36,
                minH: 36,
                minW: 0,
                grow: 1,
                w: "auto",
              })}
            />
            <UIArcButton
              label="Send message"
              variant="primary"
              size="small"
              disabled={() => draft.get().trim() === ""}
              onClick={send}
              style={() => ({
                w: 36,
                h: 36,
                minW: 36,
                minH: 36,
                px: 0,
                py: 0,
                radius: 9999,
              })}
            >
              <UIArcIcon name="ArrowUp" size={15} tone="inherit" accessHidden />
            </UIArcButton>
          </Row>
        </Column>
      </Show>
    </Column>
  );
}
