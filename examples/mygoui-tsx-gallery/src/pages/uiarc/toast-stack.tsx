import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcToastStack } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const INITIAL = [
  { id: "build", title: "Build finished", description: "UI bundle compiled in 1.2s.", tone: "success" as const },
  { id: "sync", title: "Sync paused", description: "Waiting for network reconnect.", tone: "warning" as const },
];

export default defineControlPage({
  summary: "Stack reference toast cards with semantic icons, actions, swipe dismissal and close controls.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcToastStack } from "mygoui-tsx";',
    "",
    'const toasts = signal([{ id: "build", title: "Build finished", tone: "success" }]);',
    "",
    "<UIArcToastStack items={toasts} />",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<UIArcToastItem[]>", defaultValue: "[]", description: "Controlled toast queue; items accept action/type/onAction and dismissal writes back into the Signal." },
    { name: "onDismiss", type: "(id: string) => void", defaultValue: "—", description: "Called after an item is removed." },
    { name: "maxWidth", type: "number", defaultValue: "380", description: "Maximum stack width in DIP." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Action and Dismiss buttons are keyboard reachable." }],
  accessibility: "The stack exposes role=region; each SurfaceRaised r18 card announces its title/description as a status with a semantic icon, 28px action/close pills and pointer swipe dismissal (both directions).",
  related: ["Toast", "Alert", "Notification center"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const toasts = signal<Array<{ id: string; title: string; description: string; tone: string }>>([...INITIAL]);
  let seq = 2;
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
