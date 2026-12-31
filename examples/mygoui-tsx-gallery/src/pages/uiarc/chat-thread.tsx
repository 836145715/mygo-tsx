import { Column, signal } from "@mygo-tsx/core";
import { UIArcChatThread, UIArcSwitch } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

type ChatMessage = {
  id: string;
  author: string;
  text: string;
  time?: string;
  own?: boolean;
  system?: boolean;
  day?: string;
};

const INITIAL: ChatMessage[] = [
  { id: "sys", author: "System", text: "Session linked to workspace main", system: true, day: "Today" },
  {
    id: "m1",
    author: "Daniel",
    text: "Can we verify FollowEnd and streaming shimmer in the gallery?",
    time: "14:18",
    own: true,
  },
  {
    id: "m2",
    author: "Copilot",
    text: "Sure! ScrollView.FollowEnd keeps the newest reply pinned while streaming updates arrive.",
    time: "14:19",
  },
];

export default defineControlPage({
  summary: "Desktop AI and IM conversation thread powered by ScrollView.FollowEnd, Avatar, streaming TextShimmer, copy actions, and composer.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcChatThread, UIArcSwitch } from "mygoui-tsx";',
    "",
    "const typing = signal(false);",
    "const messages = signal([",
    '  { id: "sys", author: "System", text: "Session linked to workspace main", system: true, day: "Today" },',
    '  { id: "1", author: "Daniel", text: "Can we verify FollowEnd?", time: "14:18", own: true },',
    "]);",
    "",
    '<UIArcChatThread messages={messages} height={310} typing={typing.read}',
    '  typingLabel="Copilot is thinking..." onSend={(text) => messages.set(messages.get().concat({ id: "u", author: "Daniel", text, own: true }))} />',
    '<UIArcSwitch label="Simulate typing shimmer" checked={typing} onChange={(next) => typing.set(next)} />',
  ].join("\n"),
  api: [
    { name: "messages", type: "Reactive<ChatMessage[]>", defaultValue: "[]", description: "Ordered messages with author, text, time, own, avatarSrc, system and day." },
    { name: "typing / typingLabel", type: "Reactive<boolean> / string", defaultValue: "false / Copilot is thinking...", description: "Shows the animated TextShimmer typing indicator at the end." },
    { name: "onSend / hideComposer / hideCopy", type: "(text) => void / boolean / boolean", defaultValue: "— / false / false", description: "Handles Enter/button sends or hides the composer and per-message copy buttons." },
    { name: "height", type: "number", defaultValue: "310", description: "Maximum scroll view height for the thread." },
  ],
  keyboard: [{ keys: "Enter", description: "Send composer message when the input is non-empty." }],
  accessibility: "The thread exposes role=log; each message has a copy button, day/system notices are readable, and the composer input is labelled Message with a Send message button.",
  related: ["Comment thread", "Avatar", "Notification center"],
}, (_props: ControlPreviewProps): unknown => {
  const messages = signal<ChatMessage[]>([...INITIAL]);
  const typing = signal(false);
  return (
    <Column style={{ w: "fill", gap: 12, align: "start" }}>
      <UIArcChatThread
        messages={messages}
        label="Copilot chat thread"
        height={310}
        typing={typing}
        typingLabel="Copilot is thinking..."
        placeholder="Ask about logs, traces, or code..."
        onSend={(text: string) => {
          const n = messages.get().length + 1;
          messages.set(
            messages.get().concat([
              { id: "u-" + n, author: "Daniel", text, time: "Just now", own: true },
            ])
          );
        }}
      />
      <UIArcSwitch
        label="Simulate typing shimmer"
        checked={typing}
        onChange={(next: boolean) => typing.set(Boolean(next))}
      />
    </Column>
  );
});
