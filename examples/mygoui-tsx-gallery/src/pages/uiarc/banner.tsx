import { Column, Show, signal } from "@mygo-tsx/core";
import { UIArcBanner, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Full-width edge-to-edge announcement strip with optional Inverted high-contrast mode and actions.",
  code: [
    'import { UIArcBanner } from "mygoui-tsx";',
    "",
    '<UIArcBanner tone="info" inverted',
    '  title="Scheduled maintenance Sunday 02:00 UTC" />',
  ].join("\n"),
  api: [
    { name: "inverted", type: "boolean", defaultValue: "false", description: "High-contrast Foreground background with Background ink" },
    { name: "tone", type: "NoticeTone", defaultValue: "info", description: "Semantic tone for the leading icon." },
    { name: "action / onDismiss", type: "unknown / () => void", defaultValue: "—", description: "Trailing action slot and optional dismiss." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Action and dismiss controls follow native button behavior." }],
  accessibility: "Banners expose role=status named by their title or label.",
  related: ["Alert", "Callout", "Toast stack"],
}, (_props: ControlPreviewProps): unknown => {
  const visible = signal(true);
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 10, align: "start" }}>
      <UIArcBanner
        tone="info"
        inverted
        title="v0.5.0 is available with unified native TitleBar"
        action={
          <UIArcButton
            label="Release notes"
            text="Release notes"
            variant="secondary"
            size="small"
          />
        }
      />
      <Show when={visible}>
        <UIArcBanner
          tone="warning"
          title="Read-only preview mode"
          dismissible
          onDismiss={() => visible.set(false)}
        />
      </Show>
    </Column>
  );
});
