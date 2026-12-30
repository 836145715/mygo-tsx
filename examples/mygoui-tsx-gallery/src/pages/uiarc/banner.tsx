import { Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcBanner, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Announce workspace-wide notices with an action and dismiss control.",
  code: [
    'import { UIArcBanner, UIArcButton } from "mygoui-tsx";',
    "",
    '<UIArcBanner tone="accent" title="v0.6 is available" dismissible',
    '  description="Review the new components before upgrading."',
    '  action={<UIArcButton text="Review" />} />',
  ].join("\n"),
  api: [
    { name: "tone", type: "FeedbackTone", defaultValue: "accent", description: "Banner background and icon tint." },
    { name: "action", type: "unknown", defaultValue: "—", description: "Trailing action slot such as a button." },
    { name: "dismissible / onDismiss", type: "boolean / () => void", defaultValue: "false", description: "Shows a dismiss button in the trailing edge." },
  ],
  keyboard: [{ keys: "Tab, Enter, Space", description: "Action and dismiss controls follow native button behavior." }],
  accessibility: "Banners expose role=region named by their title or label.",
  related: ["Alert", "Callout", "Toast stack"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const visible = signal(true);
  return (
    <Column style={{ w: "fill", maxW: 480, gap: 10, align: "start" }}>
      <Show when={visible}>
        <UIArcBanner
          tone="accent"
          title="v0.6 is available"
          description="Review the new feedback and viewer components before upgrading."
          dismissible
          onDismiss={() => visible.set(false)}
          action={<UIArcButton label="Review" text="Review" variant="secondary" size="small" />}
        />
      </Show>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Restore banner" text="Restore banner" variant="secondary" size="small" onClick={() => visible.set(true)} />
        <Text style={stateStyle}>{() => "banner: " + (visible.get() ? "visible" : "dismissed")}</Text>
      </Row>
    </Column>
  );
});
