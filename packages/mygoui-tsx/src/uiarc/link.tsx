import { Box, ButtonBase, Row, Show, Text, host, signal } from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { ariaProps } from "../shared/aria";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mix, TypeScale, type BadgeTone } from "../theme";
import type { ComponentBaseProps } from "../types";
import { badgeColors } from "./feedback-display";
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
  const { t } = uiarcTheme();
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
      animate: { duration: 160, easing: [0.22, 1, 0.36, 1], colors: true },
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
  const linkText = () => (
    <Box style={labelBoxStyle}>
      {props.children !== undefined ? (
        props.children
      ) : (
        <Text
          style={(): StyleSpec => ({
            fg: hovered.get() ? hoverInk() : ink(),
            noWrap: true,
          })}
        >
          {() => text()}
        </Text>
      )}
      <Show when={hovered}>
        <Box style={underlineStyle} />
      </Show>
    </Box>
  );
  const openURL = (href: string) => {
    if (!href) return;
    try {
      if (!host.capabilities().openURL) return;
      const result = host.openURL(href);
      if (result && typeof (result as any).catch === "function") {
        (result as any).catch(() => {});
      }
    } catch (_) {
      // Host actions unavailable in this embedding; onActivate still runs.
    }
  };
  const activated = (event: EventPayload) => {
    if (props.onClick) props.onClick(event);
    const href = props.href || label();
    if (props.href) openURL(props.href);
    if (props.onActivate) props.onActivate(href);
  };
  const link = (
    <ButtonBase
      {...ariaProps(props as Record<string, unknown>)}
      role="link"
      label={label}
      disabled={props.disabled}
      hidden={props.hidden}
      style={style}
      onPointerEnter={() => hovered.set(true)}
      onPointerLeave={() => hovered.set(false)}
      onClick={activated}
    >
      {linkText()}
    </ButtonBase>
  );
  if (!props.external) return link;
  return (
    <Row
      style={() => ({
        direction: "horizontal",
        align: "center",
        shrink: 0,
        gap: 3,
        w: "fit",
        alignSelf: "start",
      })}
      hidden={props.hidden}
    >
      {link}
      <UIArcIcon
        name="ArrowUpRight"
        size={13}
        accessHidden
        style={() => ({
          fg: tone !== "neutral" ? ink() : t().textMuted,
        })}
      />
    </Row>
  );
}
