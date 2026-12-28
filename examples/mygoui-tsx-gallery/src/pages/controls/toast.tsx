import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcToast } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const toastMeta: ControlMeta = {
  summary: "Show a transient notification over the window with automatic or manual dismissal.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcToast } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcToast triggerLabel="Show toast" open={open}',
    '  title="Deployment started" description="Build 482 is rolling out now." timeout={-1} />',
  ].join("\n"),
  api: [
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Toast headline and supporting text." },
    { name: "type", type: '"info" | "success" | "warning" | "error"', defaultValue: "info", description: "Native toast tone." },
    { name: "timeout", type: "number (ms)", defaultValue: "4000", description: "Auto-dismiss delay; negative keeps it until closed." },
    { name: "id", type: "string", defaultValue: "generated", description: "Adding with an existing id updates that toast." },
    { name: "open / onOpenChange", type: "Reactive<boolean> / fn", defaultValue: "false", description: "Toast mount/unmount lifecycle." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus to interactive content outside the transient toast." },
  ],
  accessibility: "The toast is presented by MyGo's native toast layer; the card look follows the active palette rather than custom UIArc card styling (documented limitation).",
  related: ["Alert", "Dialog", "Toast stack (UIArc)"],
};

export function ToastPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcToast
          triggerLabel="Show toast"
          open={open}
          title="Deployment started"
          description="Build 482 is rolling out now."
          type="info"
          timeout={-1}
          id="gallery-preview-toast"
        />
        <UIArcButton
          label="Dismiss toast"
          text="Dismiss toast"
          variant="ghost"
          size="small"
          onClick={() => open.set(false)}
        />
      </Row>
      <Text style={stateStyle}>{() => "toast: " + (open.get() ? "open" : "closed")}</Text>
    </Column>
  );
}
