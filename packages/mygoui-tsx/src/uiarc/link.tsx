import { Box, ButtonBase, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mix, TypeScale, type BadgeTone } from "../theme";
import type { ComponentBaseProps } from "../types";
import { badgeColors, FEEDBACK_DISPLAY_ICONS } from "./feedback-display";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcLinkProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  href?: string;
  external?: boolean;
  tone?: BadgeTone;
  onClick?: (event: EventPayload) => void;
  /** Invoked on activation with the resolved href (or label when no href). */
  onActivate?: (href: string) => void;
}

/** Inline hyperlink: Foreground Medium text, hover underline and optional external arrow. */
export function UIArcLink(props: UIArcLinkProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const text = propText(props, "");
  const label = (): string => strOf(props.label) || text();
  const hovered = signal(false);
  const tone: BadgeTone = props.tone || "neutral";
  const ink = (): string => {
    const tk = t();
    if (tone !== "neutral") return badgeColors(tk, tone, false).fg;
    return tk.foreground;
  };
  const hoverInk = (): string => mix(ink(), t().background, 0.15);
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 3,
      w: "fit",
      alignSelf: "start",
      shrink: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: ink(),
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { fg: hoverInk() },
      pressed: { fg: hoverInk() },
      focused: { fg: hoverInk() },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: {
        duration: reduce() ? 0 : 160,
        easing: "easeOut",
        colors: true,
      },
    }),
    props.style
  );
  const labelBoxStyle: StyleSpec = {
    position: "relative",
    w: "fit",
    shrink: 0,
  };
  const underlineStyle = (): StyleSpec => ({
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -2,
    h: 1,
    minH: 1,
    bg: hoverInk(),
    shrink: 0,
  });
  const arrowStyle = (): StyleSpec => ({
    fg: tone !== "neutral" ? ink() : t().textMuted,
  });
  return (
    <ButtonBase
      role="link"
      label={label}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={style}
      onPointerEnter={() => hovered.set(true)}
      onPointerLeave={() => hovered.set(false)}
      onClick={(event: EventPayload) => {
        if (props.onClick) props.onClick(event);
        if (props.onActivate) props.onActivate(props.href || label());
      }}
    >
      <Box style={labelBoxStyle}>
        {props.children !== undefined ? (
          props.children
        ) : (
          <Text style={{ noWrap: true }}>{() => text()}</Text>
        )}
        <Show when={hovered}>
          <Box style={underlineStyle} />
        </Show>
      </Box>
      <Show when={() => Boolean(props.external)}>
        <UIArcIcon
          svg={FEEDBACK_DISPLAY_ICONS.ArrowUpRight}
          size={13}
          accessHidden
          style={arrowStyle}
        />
      </Show>
    </ButtonBase>
  );
}
