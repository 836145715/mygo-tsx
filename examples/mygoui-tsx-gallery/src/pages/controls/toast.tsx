import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcToast } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Show a transient notification over the window with automatic or manual dismissal.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcToast } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcToast triggerLabel="Show stack" open={open} title="Draft saved" type="success" />',
    '<UIArcToast triggerLabel="" open={open} title="Sync paused" description="Waiting for a connection." type="warning" />',
    '<UIArcToast triggerLabel="" open={open} title="Link copied" type="info" />',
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
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Show stack"
          text="Show stack"
          variant="primary"
          size="small"
          onClick={() => {
            open.set(false);
            open.set(true);
          }}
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
      <UIArcToast
        open={open}
        title="Draft saved"
        type="success"
        timeout={-1}
        id="draft-saved"
      />
      <UIArcToast
        open={open}
        title="Sync paused"
        description="Waiting for a connection."
        type="warning"
        timeout={-1}
        id="sync-paused"
      />
      <UIArcToast
        open={open}
        title="Link copied"
        type="info"
        timeout={-1}
        id="link-copied"
      />
    </Column>
  );
});
