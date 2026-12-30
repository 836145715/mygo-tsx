import { Row, signal } from "@mygo-tsx/core";
import { UIArcAvatar, UIArcBadgeAnchor, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Corner notification dot or tabular count pill overlaid onto buttons, icons, or avatars without shifting layout.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcBadgeAnchor, UIArcButton } from "mygoui-tsx";',
    "",
    "const unread = signal(12);",
    "",
    '<UIArcBadgeAnchor count={unread} tone="danger" max={99}>',
    '  <UIArcButton label="Inbox" text="Inbox" variant="secondary" />',
    "</UIArcBadgeAnchor>",
  ].join("\n"),
  api: [
    { name: "Count", type: "Reactive<string | number>", defaultValue: "—", description: "Reactive numeric badge value" },
    { name: "Dot", type: "boolean", defaultValue: "false", description: "Render a compact dot instead of numeric count" },
    { name: "Placement", type: "UIArcBadgePlacement", defaultValue: "top-right", description: "TopRight, TopLeft, BottomRight, BottomLeft" },
  ],
  keyboard: [{ keys: "Tab", description: "The anchor itself is not focusable; wrap an interactive control inside it." }],
  accessibility: "The count text is exposed alongside the anchor content; decorative dot is not announced.",
  related: ["Badge", "Avatar", "Notification center"],
}, (_props: ControlPreviewProps): unknown => {
  const unread = signal(7);
  return (
    <Row style={{ direction: "horizontal", gap: 16, align: "center", wrap: true }}>
      <UIArcBadgeAnchor count={unread} tone="danger" max={99}>
        <UIArcButton
          label="Inbox"
          text="Inbox"
          variant="secondary"
          onClick={() => unread.update((n) => n + 1)}
        />
      </UIArcBadgeAnchor>
      <UIArcBadgeAnchor dot tone="success">
        <UIArcAvatar name="Olivia Chen" />
      </UIArcBadgeAnchor>
    </Row>
  );
});
