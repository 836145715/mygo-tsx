import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcAvatar, UIArcButton, avatarInitials } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const PHOTO =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#7747ff"/><circle cx="20" cy="18" r="8" fill="#ffffff"/></svg>';

export const avatarMeta: ControlMeta = {
  summary: "Display an image or initials based on loading state.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcAvatar } from "mygoui-tsx";',
    "",
    'const status = signal("loading");',
    'const photo = "<svg ...>...</svg>";',
    "",
    '<UIArcAvatar name="Ada Lovelace" src={photo} status={status} size="medium" />',
  ].join("\n"),
  api: [
    { name: "name", type: "Reactive<string>", defaultValue: "—", description: "Person name used as accessible label and initials." },
    { name: "src", type: "Reactive<string>", defaultValue: "—", description: "Image data URL or SVG markup." },
    { name: "status", type: "Reactive<\"loading\" | \"loaded\" | \"error\">", defaultValue: "loaded when src", description: "Shows the photo only once loaded; otherwise initials." },
    { name: "size", type: "small | medium | large", defaultValue: "medium", description: "Circle diameter 32/40/56 DIP." },
  ],
  keyboard: [
    { keys: "Tab", description: "Avatars are informational and not focusable by default." },
  ],
  accessibility: "The root is a named group carrying the person's name; decorative initials are hidden from assistive technology so the name is announced once.",
  related: ["Badge", "Avatar & Group (UIArc)", "Status dot (UIArc)"],
};

export function AvatarPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const status = signal<"loading" | "loaded" | "error">("loading");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 12, align: "center", wrap: true }}>
        <UIArcAvatar name="Ada Lovelace" src={PHOTO} status={status} size="medium" />
        <UIArcAvatar name="Linus Torvalds" size="small" />
        <UIArcAvatar name="Grace Hopper" size="large" />
      </Row>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Load photo"
          text="Load photo"
          variant="secondary"
          size="small"
          onClick={() => status.set("loaded")}
        />
        <UIArcButton
          label="Reset avatar"
          text="Reset avatar"
          variant="ghost"
          size="small"
          onClick={() => status.set("loading")}
        />
        <Text style={stateStyle}>
          {() => "avatar: " + avatarInitials("Ada Lovelace") + " / " + status.get()}
        </Text>
      </Row>
    </Column>
  );
}
