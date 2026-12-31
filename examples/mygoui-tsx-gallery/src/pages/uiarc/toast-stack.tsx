import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcToastStack } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const INITIAL = [
  { id: "changes-saved", title: "Changes saved", description: "3 files updated.", tone: "success" as const, action: "Undo" },
  { id: "sync-paused", title: "Sync paused", description: "Waiting for a connection.", tone: "warning" as const },
  { id: "link-copied", title: "Link copied", tone: "info" as const },
];

export default defineControlPage({
  summary: "3-card stacked toast deck with hover expansion, swipe dismissal, semantic icons, and inline actions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcToastStack } from "mygoui-tsx";',
    "",
    'const toasts = signal([{ id: "changes-saved", title: "Changes saved", tone: "success", action: "Undo" }]);',
    "",
    "<UIArcToastStack items={toasts} />",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<UIArcToastItem[]>", defaultValue: "[]", description: "Controlled toast queue; items accept action/type/onAction and dismissal writes back into the Signal." },
    { name: "position", type: '"bottom-right" | "top-left" | ...', defaultValue: "bottom-right", description: "Corner/edge deck order; top positions place the newest card first." },
    { name: "visibleCount", type: "number", defaultValue: "3", description: "Cards kept in the deck; older cards tuck beyond the limit or behind newer cards." },
    { name: "onDismiss", type: "(id: string) => void", defaultValue: "—", description: "Called after an item is removed." },
    { name: "maxWidth", type: "number", defaultValue: "380", description: "Maximum stack width in DIP." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Action and Dismiss buttons are keyboard reachable; focusing expands the deck." }],
  accessibility: "The stack exposes role=region; cards tuck to 12px peek strips until hovered/focused, then announce title/description as status with a semantic icon, 28px action/close pills and pointer swipe dismissal (both directions).",
  related: ["Toast", "Alert", "Notification center"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const toasts = signal<Array<{ id: string; title: string; description?: string; tone: string; action?: string }>>([
    ...INITIAL,
  ]);
  let seq = 3;
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <UIArcToastStack items={toasts} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Push toast"
          text="Push toast"
          variant="secondary"
          size="small"
          onClick={() => {
            seq += 1;
            toasts.set(
              toasts.get().concat([
                { id: "t" + seq, title: "Deploy queued", description: "Release 42 is waiting for approval.", tone: "info" },
              ])
            );
          }}
        />
        <UIArcButton label="Reset toasts" text="Reset toasts" variant="ghost" size="small" onClick={() => toasts.set([...INITIAL])} />
        <Text style={stateStyle}>{() => "toasts: " + toasts.get().length}</Text>
      </Row>
    </Column>
  );
});
