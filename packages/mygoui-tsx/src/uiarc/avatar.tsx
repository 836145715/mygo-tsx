import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessAvatar, type HeadlessAvatarProps } from "../headless/display/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { mixOklab } from "../theme";
import { uiarcMotion } from "./styles";

export interface UIArcAvatarProps extends HeadlessAvatarProps {
  size?: "small" | "medium" | "large";
}

/** UIArc avatar: tinted circular initials or clipped photo. */
export function UIArcAvatar(props: UIArcAvatarProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const dim = props.size === "small" ? 32 : props.size === "large" ? 56 : 40;
  const style = mergeStyle(
    (): StyleSpec => ({
      w: dim,
      h: dim,
      minW: dim,
      minH: dim,
      radius: 9999,
      align: "center",
      justify: "center",
      shrink: 0,
      overflow: "clip",
      borderWidth: 1,
      borderColor: t().accentBorder,
      bg: t().accentSubtle,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const initialsStyle = mergeStyle(
    () => ({
      fg: mixOklab(t().accentStrong, t().foreground, 0.15),
      fontSize: props.size === "small" ? 12 : props.size === "large" ? 18 : 14,
      fontWeight: 600,
      noWrap: true,
    }),
    props.initialsStyle
  );
  const imageStyle = mergeStyle(
    () => ({ w: "fill", h: "fill", radius: 9999, overflow: "clip" }),
    props.imageStyle
  );
  return (
    <HeadlessAvatar
      {...props}
      style={style}
      initialsStyle={initialsStyle}
      imageStyle={imageStyle}
    />
  );
}
