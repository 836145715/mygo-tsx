import { Column, Show, signal } from "@mygo-tsx/core";
import { UIArcAlert } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Elevated notification card with top-aligned leading tone icon, concise description, and optional dismiss.",
  code: [
    'import { UIArcAlert } from "mygoui-tsx";',
    "",
    '<UIArcAlert tone="warning" title="Backup paused"',
    '  description="Waiting for a stable network connection before resuming." />',
  ].join("\n"),
  api: [
    { name: "tone", type: "NoticeTone", defaultValue: "info", description: "InfoTone, SuccessTone, WarningTone, ErrorTone" },
    { name: "onDismiss", type: "() => void", defaultValue: "—", description: "Shows dismiss X button when provided" },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "The dismiss button is a standard keyboard button." }],
  accessibility: "The alert exposes role=alert named by its title or description.",
  related: ["Callout", "Banner", "Toast stack"],
}, (_props: ControlPreviewProps): unknown => {
  const open = signal(true);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <UIArcAlert
        tone="success"
        title="Deployment completed"
        description="Version 0.5.0 is now serving 100% of production traffic."
      />
      <Show when={open}>
        <UIArcAlert
          tone="warning"
          title="Certificate expires in 5 days"
          description="Renew TLS credentials before Dec 20 to avoid downtime."
          dismissible
          open={open}
          onOpenChange={(next: boolean) => open.set(next)}
          onDismiss={() => open.set(false)}
        />
      </Show>
    </Column>
  );
});
