import { ButtonBase, Text } from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import type { ComponentBaseProps } from "../types";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcLinkProps extends ComponentBaseProps {
  text?: string | number | (() => string | number);
  children?: unknown;
  href?: string;
  onClick?: (event: EventPayload) => void;
  /** Invoked on activation with the resolved href (or label when no href). */
  onActivate?: (href: string) => void;
}

/** UIArc inline link: focusable role=link action with accent foreground/hover. */
export function UIArcLink(props: UIArcLinkProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const text = propText(props, "");
  const label = (): string => strOf(props.label) || text();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      w: "fit",
      alignSelf: "start",
      px: 2,
      py: 1,
      radius: 4,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().accent,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { fg: t().accentStrong },
      pressed: { fg: t().accentStrong },
      focused: { fg: t().accentStrong },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  return (
    <ButtonBase
      role="link"
      label={label}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={style}
      onClick={(event: EventPayload) => {
        if (props.onClick) props.onClick(event);
        if (props.onActivate) props.onActivate(props.href || label());
      }}
    >
      {props.children !== undefined ? (
        props.children
      ) : (
        <Text style={{ noWrap: true }}>{text}</Text>
      )}
    </ButtonBase>
  );
}
