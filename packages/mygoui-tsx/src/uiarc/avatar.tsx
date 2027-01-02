import { Box, For, Image, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { avatarInitials } from "../headless/display/avatar";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { avatarMetrics, type UIArcAvatarSize } from "./feedback-display";
import { uiarcTheme } from "./styles";

export type { UIArcAvatarSize } from "./feedback-display";

export interface UIArcAvatarProps {
  name: Reactive<string>;
  src?: Reactive<string>;
  /** Image load state supplied by the application; defaults to loaded when src is set. */
  status?: Reactive<"loading" | "loaded" | "error">;
  /** Corner presence indicator (online/offline). */
  presence?: Reactive<"online" | "offline" | "none">;
  size?: UIArcAvatarSize;
  style?: StyleSpec | (() => StyleSpec);
  imageStyle?: StyleSpec | (() => StyleSpec);
  initialsStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface AvatarCoreProps extends UIArcAvatarProps {
  bordered?: boolean;
}

function AvatarCore(props: AvatarCoreProps): unknown {
  const { t } = uiarcTheme();
  const m = avatarMetrics(props.size);
  const name = () => strOf(props.name);
  const src = () => (props.src === undefined ? "" : strOf(props.src));
  const imageStatus = (): "loading" | "loaded" | "error" => {
    if (props.status !== undefined) {
      return readReactive<"loading" | "loaded" | "error">(props.status, "loading");
    }
    return src() !== "" ? "loaded" : "error";
  };
  const showImage = () => src() !== "" && imageStatus() === "loaded";
  const presence = (): "online" | "offline" | "none" => {
    if (props.presence === undefined) return "none";
    return readReactive<"online" | "offline" | "none">(props.presence, "none");
  };
  const bordered = props.bordered !== false;
  const style = mergeStyle(
    (): StyleSpec => ({
      w: m.dim,
      h: m.dim,
      minW: m.dim,
      minH: m.dim,
      radius: 9999,
      shrink: 0,
    }),
    props.style
  );
  const innerStyle = (): StyleSpec => ({
    w: "fill",
    h: "fill",
    radius: 9999,
    borderWidth: bordered ? 1 : 0,
    borderColor: t().border,
    bg: t().surfaceMuted,
    fg: t().foreground,
    overflow: "clip",
    align: "center",
    justify: "center",
  });
  const initialsStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: m.fontSize,
      fontWeight: 500,
      noWrap: true,
    }),
    props.initialsStyle
  );
  const imageStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      h: "fill",
      radius: 9999,
      overflow: "clip",
    }),
    props.imageStyle
  );
  const dotStyle = (): StyleSpec => ({
    position: "absolute",
    right: m.dotInset,
    bottom: m.dotInset,
    w: m.dotSize,
    h: m.dotSize,
    radius: 9999,
    borderWidth: m.ringWidth,
    borderColor: t().surface,
    bg: presence() === "online" ? t().success : t().textMuted,
    shrink: 0,
  });
  return (
    <Box
      role="image"
      label={name}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Box style={innerStyle}>
        <Show
          when={showImage}
          fallback={
            <Text style={initialsStyle}>
              {() => avatarInitials(name())}
            </Text>
          }
        >
          <Image src={src} fit="cover" style={imageStyle} />
        </Show>
      </Box>
      <Show when={() => presence() !== "none"}>
        <Box accessHidden style={dotStyle} />
      </Show>
    </Box>
  );
}

/** Neutral 1px-bordered circular avatar with SM/MD/LG/XL presets and presence dot. */
export function UIArcAvatar(props: UIArcAvatarProps): unknown {
  return <AvatarCore {...props} bordered />;
}

export interface UIArcAvatarItem {
  name: string;
  src?: string;
  presence?: "online" | "offline" | "none";
}

export interface UIArcAvatarGroupProps {
  items: Reactive<UIArcAvatarItem[]>;
  size?: UIArcAvatarSize;
  max?: number;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Overlapping avatar stack with a 2px Surface ring and +N overflow chip. */
export function UIArcAvatarGroup(props: UIArcAvatarGroupProps): unknown {
  const { t } = uiarcTheme();
  const m = avatarMetrics(props.size);
  const maxVisible = props.max === undefined || props.max <= 0 ? 4 : Math.round(props.max);
  const items = () => {
    const raw = readReactive<UIArcAvatarItem[]>(props.items, []);
    return Array.isArray(raw) ? raw : [];
  };
  const visible = () => items().slice(0, maxVisible);
  const overflow = () => Math.max(0, items().length - maxVisible);
  const ringStyle = (): StyleSpec => ({
    ml: -6,
    radius: 9999,
    shrink: 0,
    borderWidth: 2,
    borderColor: t().surface,
    shadow: { spread: 1, color: t().border },
  });
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      alignSelf: "start",
      pl: 6,
      shrink: 0,
    }),
    props.style
  );
  const groupLabel = () => {
    const raw = strOf(props.label);
    return raw === "" ? "Team members" : raw;
  };
  return (
    <Row
      role="group"
      label={groupLabel}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={visible} key={(item: UIArcAvatarItem) => item.name}>
        {(item: UIArcAvatarItem) => (
          <Box style={ringStyle}>
            <AvatarCore
              name={item.name}
              src={item.src}
              presence={item.presence}
              size={props.size}
              bordered={false}
            />
          </Box>
        )}
      </For>
      <Show when={() => overflow() > 0}>
        <Row
          label={() => overflow() + " more"}
          style={(): StyleSpec => ({
            ...ringStyle(),
            direction: "horizontal",
            align: "center",
            justify: "center",
            w: m.dim,
            h: m.dim,
            minW: m.dim,
            minH: m.dim,
            bg: t().surfaceMuted,
            fg: t().textSecondary,
            fontSize: m.fontSize,
            fontWeight: 500,
            fontFeatures: "tnum",
          })}
        >
          <Text style={{ noWrap: true }}>{() => "+" + overflow()}</Text>
        </Row>
      </Show>
    </Row>
  );
}
