import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessNavigationMenu,
  type HeadlessNavigationMenuProps,
} from "../headless/disclosure/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcPanelFace, uiarcRowFace } from "./styles";

export interface UIArcNavigationMenuProps extends HeadlessNavigationMenuProps {}

/** UIArc navigation menu: compact trigger row with grouped link panel. */
export function UIArcNavigationMenu(props: UIArcNavigationMenuProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      wrap: true,
    }),
    props.listStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      h: 34,
      minH: 34,
      px: 11,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      checked: { bg: t().accentSubtle, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.triggerStyle
  );
  const labelStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.labelStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 12,
      gap: 8,
      radius: 12,
      maxW: 320,
      minW: 200,
      shadow: t().shadows.raised,
    }),
    props.panelStyle
  );
  const panelTitleStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: 12,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.panelTitleStyle
  );
  const linkStyle = mergeStyle(
    () => uiarcRowFace(t(), reduce()),
    props.linkStyle
  );
  const linkLabelStyle = () => ({
    fg: t().foreground,
    fontSize: TypeScale.sm,
    noWrap: true,
  });
  const contentStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: 13,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.contentStyle
  );
  return (
    <HeadlessNavigationMenu
      {...props}
      style={style}
      listStyle={listStyle}
      triggerStyle={triggerStyle}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      panelTitleStyle={panelTitleStyle}
      linkStyle={linkStyle}
      linkLabelStyle={linkLabelStyle}
      contentStyle={contentStyle}
    />
  );
}
