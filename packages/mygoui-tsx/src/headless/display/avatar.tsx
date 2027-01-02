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

/** Derive reference avatar initials: first and last word first letters (single word uses one letter). */
export function avatarInitials(name: string): string {
  let first = "";
  let last = "";
  let inWord = false;
  for (const ch of name) {
    const letter = /[\p{L}\p{N}]/u.test(ch);
    if (letter && !inWord) {
      if (first === "") first = ch.toUpperCase();
      else last = ch.toUpperCase();
    }
    inWord = letter;
  }
  if (first === "") return "";
  if (last === "") return first;
  return first + last;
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
      role="image"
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
        <Text style={props.initialsStyle}>
          {() => avatarInitials(name())}
        </Text>
      </Show>
    </Box>
  );
}
