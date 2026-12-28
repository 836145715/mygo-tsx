import type { MenuItemDef, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessContextMenu,
  type HeadlessContextMenuProps,
  type MenuItemStyle,
} from "../headless/overlays/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export interface UIArcContextMenuProps extends HeadlessContextMenuProps {}

/** UIArc context menu: secondary target with an anchored action panel. */
export function UIArcContextMenu(props: UIArcContextMenuProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ position: "relative", w: "fill", minW: 0, gap: 0, align: "start" }),
    props.style
  );
  const targetStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 44,
      minH: 44,
      px: 16,
      radius: 12,
      borderWidth: 1,
      borderColor: t().borderStrong,
      bg: t().surface,
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.targetStyle
  );
  const menuStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 4,
      gap: 2,
      minW: 190,
      maxW: 260,
      top: 50,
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
    hover: { bg: item.danger ? t().surfaceHover : t().surfaceHover },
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
    <HeadlessContextMenu
      {...props}
      style={style}
      targetStyle={targetStyle}
      menuStyle={menuStyle}
      itemStyle={props.itemStyle || itemStyle}
      separatorStyle={props.separatorStyle || separatorStyle}
    />
  );
}
