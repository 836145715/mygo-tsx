import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcChatThread } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const INITIAL = [
  { id: "m1", author: "Ada Lovelace", text: "The gallery looks great on narrow windows.", time: "09:30" },
  { id: "m2", author: "You", text: "Thanks! The sidebar switches to a drawer under 780px.", time: "09:31", own: true },
  { id: "m3", author: "Ada Lovelace", text: "Perfect. Shipping the feedback components next?", time: "09:32" },
];

export default defineControlPage({
  summary: "Present a conversation with author avatars, timestamps and own-side bubbles.",
  code: [
    'import { UIArcChatThread } from "mygoui-tsx";',
    "",
    'const messages = [{ author: "Ada", text: "Looks great!", time: "09:30" }];',
    "",
    "<UIArcChatThread messages={messages} label=\"Design review\" />",
  ].join("\n"),
  api: [
    { name: "messages", type: "Reactive<ChatMessage[]>", defaultValue: "[]", description: "Ordered messages with author, text, time, own and avatarSrc." },
    { name: "label", type: "Reactive<string>", defaultValue: "Chat thread", description: "Accessible log name." },
  ],
  keyboard: [{ keys: "Tab", description: "The thread is read-only; message text remains selectable." }],
  accessibility: "The thread exposes role=log and own messages are labelled You while others use their author name.",
  related: ["Comment thread", "Avatar", "Notification center"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const messages = signal([...INITIAL]);
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 12, align: "start" }}>
      <UIArcChatThread messages={messages} label="Design review" />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Send message"
          text="Send message"
          variant="secondary"
          size="small"
          onClick={() => {
            const n = messages.get().length + 1;
            messages.set(messages.get().concat([{ id: "m" + n, author: "You", text: "Yes — feedback wave is ready.", time: "09:33", own: true }]));
          }}
        />
        <UIArcButton label="Reset chat" text="Reset chat" variant="ghost" size="small" onClick={() => messages.set([...INITIAL])} />
        <Text style={stateStyle}>{() => "messages: " + messages.get().length}</Text>
      </Row>
    </Column>
  );
});
