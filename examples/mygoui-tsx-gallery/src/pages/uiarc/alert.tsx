import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcAlert, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Highlight important inline messages with tone icons and dismissal.",
  code: [
    'import { UIArcAlert } from "mygoui-tsx";',
    "",
    '<UIArcAlert tone="warning" title="Low storage" dismissible',
    '  description="Only 2 GB remains in this workspace." />',
  ].join("\n"),
  api: [
    { name: "tone", type: "FeedbackTone", defaultValue: "info", description: "Tint, border and icon for the alert." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Headline and supporting copy." },
    { name: "dismissible / onDismiss", type: "boolean / () => void", defaultValue: "false", description: "Shows a Dismiss button and hides the alert." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "The dismiss button is a standard keyboard button." }],
  accessibility: "The alert exposes role=alert named by its title or description.",
  related: ["Callout", "Banner", "Toast stack"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(true);
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 10, align: "start" }}>
      <UIArcAlert
        tone="warning"
        title="Low storage"
        description="Only 2 GB remains in this workspace."
        dismissible
        open={open}
        onOpenChange={(next: boolean) => open.set(next)}
        onDismiss={() => open.set(false)}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Show alert" text="Show alert" variant="secondary" size="small" onClick={() => open.set(true)} />
        <Text style={stateStyle}>{() => "alert: " + (open.get() ? "open" : "closed")}</Text>
      </Row>
    </Column>
  );
});
