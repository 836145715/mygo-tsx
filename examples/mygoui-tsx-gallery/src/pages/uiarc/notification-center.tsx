import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcNotificationCenter } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const INITIAL = [
  { id: "n1", title: "Deploy finished", description: "Build 482 is live in production.", time: "2m", tone: "success" as const, read: false },
  { id: "n2", title: "New comment", description: "Ada replied on release readiness.", time: "12m", tone: "info" as const, read: false },
  { id: "n3", title: "Token rotated", description: "API key for CI was refreshed.", time: "1h", tone: "neutral" as const, read: true },
];

export default defineControlPage({
  summary: "Collect unread notifications with mark-read and dismiss actions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcNotificationCenter } from "mygoui-tsx";',
    "",
    'const items = signal([{ id: "n1", title: "Deploy finished", tone: "success" }]);',
    "",
    "<UIArcNotificationCenter notifications={items} />",
  ].join("\n"),
  api: [
    { name: "notifications", type: "Reactive<NotificationItem[]>", defaultValue: "[]", description: "Controlled notification list; actions write back into the Signal." },
    { name: "onMarkRead / onDismiss", type: "(id: string) => void", defaultValue: "—", description: "Called after mark-read/dismiss updates." },
    { name: "maxWidth", type: "number", defaultValue: "360", description: "Panel width." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Mark-all, notification rows and dismiss buttons are native buttons." }],
  accessibility: "Each row is a named button when unread and a dismiss button is always available; unread state is written in text.",
  related: ["Toast stack", "Badge anchor", "Alert"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const items = signal([...INITIAL]);
  return (
    <Column style={{ w: "fill", maxW: 400, gap: 10, align: "start" }}>
      <UIArcNotificationCenter notifications={items} title="Notifications" />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Reset notifications" text="Reset notifications" variant="ghost" size="small" onClick={() => items.set([...INITIAL])} />
        <Text style={stateStyle}>{() => "unread: " + items.get().filter((n) => !n.read).length}</Text>
      </Row>
    </Column>
  );
});
