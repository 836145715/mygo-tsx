import { Row } from "@mygo-tsx/core";
import { UIArcAvatar, UIArcAvatarGroup } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "1px-bordered neutral Avatar presets (SM–XL) with presence dot and overlapping AvatarGroup +N stack.",
  code: [
    'import { UIArcAvatar, UIArcAvatarGroup } from "mygoui-tsx";',
    "",
    '<UIArcAvatarGroup max={3} items={[',
    '  { name: "Nathan Cole", presence: "online" },',
    '  { name: "Olivia Lin" },',
    '  { name: "Marcus Vance" },',
    '  { name: "Chloe Park" },',
    ']} />',
  ].join("\n"),
  api: [
    { name: "AvatarWith", type: "func(string, AvatarOptions)", defaultValue: "md", description: "Renders SM (28), MD (36), LG (48), or XL (88) avatar" },
    { name: "AvatarGroup", type: "func(items, options)", defaultValue: "max 4", description: "Overlapping stack with Max overflow chip" },
  ],
  keyboard: [{ keys: "Tab", description: "Avatars are informational and not focusable by default." }],
  accessibility: "Each avatar is a named group carrying the person's name; initials are hidden from assistive technology.",
  related: ["Badge", "Status dot", "Avatar"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
      <UIArcAvatar name="Nathan" size="sm" />
      <UIArcAvatar name="Olivia Chen" size="md" presence="online" />
      <UIArcAvatar name="Marcus" size="lg" presence="offline" />
      <UIArcAvatarGroup
        items={[
          { name: "Nathan" },
          { name: "Daniel" },
          { name: "Olivia" },
          { name: "Marcus" },
          { name: "Chloe" },
        ]}
        max={3}
        label="Maintainers"
      />
    </Row>
  );
});
