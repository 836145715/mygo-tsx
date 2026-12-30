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
  summary: "Open a bell trigger with unread badge into an Overlay inbox with All/Unread filters and row actions.",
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
    { name: "maxWidth", type: "number", defaultValue: "380", description: "Panel width." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Bell, All/Unread tabs, Mark all read, row actions and Clear read are native buttons." }],
  accessibility: "The bell trigger has an unread BadgeAnchor and opens a 380px r26 Overlay dialog with All/Unread segmented filter, Mark all read, maxH310 scroll list, per-item Mark read/unread and Dismiss actions, empty states and a Clear read footer.",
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
