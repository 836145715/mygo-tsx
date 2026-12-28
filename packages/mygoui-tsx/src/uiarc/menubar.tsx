import type { MenuItemDef, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessMenubar,
  type HeadlessMenubarProps,
  type MenuItemStyle,
} from "../headless/overlays/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export interface UIArcMenubarProps extends HeadlessMenubarProps {}

/** UIArc menubar: compact command triggers and a shared open menu panel. */
export function UIArcMenubar(props: UIArcMenubarProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      p: 3,
      w: "fit",
      radius: 10,
      bg: t().surfaceMuted,
    }),
    props.listStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      h: 32,
      minH: 32,
      px: 11,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { fg: t().foreground, bg: t().surfaceHover },
      checked: { bg: t().surface, fg: t().foreground },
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
  const menuStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 4,
      gap: 2,
      minW: 200,
      maxW: 280,
      radius: 12,
      shadow: t().shadows.raised,
    }),
    props.menuStyle
  );
  const itemStyle: MenuItemStyle = (item: MenuItemDef): StyleSpec => ({
    w: "fill",
    minW: 0,
    h: 32,
    minH: 32,
    px: 9,
    radius: 8,
    borderWidth: 0,
    bg: "#00000000",
    fg: item.danger ? t().danger : t().foreground,
    fontSize: TypeScale.sm,
    cursor: "pointer",
    hover: { bg: t().surfaceHover },
    pressed: { bg: t().surfacePressed },
    checked: { bg: t().accentSubtle },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: uiarcMotion(reduce()),
  });
  const separatorStyle = (): StyleSpec => ({
    w: "fill",
    h: 1,
    minH: 1,
    shrink: 0,
    bg: t().borderSubtle,
  });
  return (
    <HeadlessMenubar
      {...props}
      style={style}
      listStyle={listStyle}
      triggerStyle={triggerStyle}
      labelStyle={labelStyle}
      menuStyle={menuStyle}
      itemStyle={props.itemStyle || itemStyle}
      separatorStyle={props.separatorStyle || separatorStyle}
    />
  );
}
