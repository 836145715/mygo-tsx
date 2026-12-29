import { Box, Image, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";

export type AvatarStatus = "loading" | "loaded" | "error";

export interface HeadlessAvatarProps {
  name: Reactive<string>;
  src?: Reactive<string>;
  /** Image load state supplied by the application; defaults to loaded when src is set. */
  status?: Reactive<AvatarStatus>;
  style?: StyleSpec | (() => StyleSpec);
  imageStyle?: StyleSpec | (() => StyleSpec);
  initialsStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Derive up to two uppercase initials from a display name. */
export function avatarInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Avatar behavior: shows a loaded avatar image when supplied, otherwise
 * fallback initials. The root carries the person's name; decorative initials
 * are hidden from assistive technology so the name is announced once.
 */
export function HeadlessAvatar(props: HeadlessAvatarProps): unknown {
  const name = () => strOf(props.name);
  const src = () => (props.src === undefined ? "" : strOf(props.src));
  const status = (): AvatarStatus => {
    if (props.status !== undefined) return readReactive<AvatarStatus>(props.status, "loading") as AvatarStatus;
    return src() !== "" ? "loaded" : "error";
  };
  const showImage = () => src() !== "" && status() === "loaded";
  return (
    <Box
      role="group"
      label={name}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={showImage}>
        <Image src={src} fit="cover" style={props.imageStyle} />
      </Show>
      <Show when={() => !showImage()}>
        <Text accessHidden style={props.initialsStyle}>
          {() => avatarInitials(name())}
        </Text>
      </Show>
    </Box>
  );
}
