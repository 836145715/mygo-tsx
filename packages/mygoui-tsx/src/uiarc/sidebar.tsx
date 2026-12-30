import { signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSidebar,
  type HeadlessSidebarProps,
} from "../headless/workspace/index";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcSidebarProps extends HeadlessSidebarProps {
  /** Default sidebar width in DIPs. */
  width?: number;
  /** Default collapsed rail width in DIPs. */
  collapsedWidth?: number;
}

/** UIArc sidebar: token-styled navigation groups with active selection, badges and collapsible rail mode. */
export function UIArcSidebar(props: UIArcSidebarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const width = props.width ?? 224;
  const collapsedWidth = props.collapsedWidth ?? 56;
  const localCollapsed = signal(Boolean(props.defaultCollapsed));
  const collapsedProp = props.collapsed !== undefined ? props.collapsed : localCollapsed;
  const collapsed = () =>
    props.collapsed !== undefined
      ? Boolean(readReactive(props.collapsed, false))
      : localCollapsed.get();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
      p: 8,
      radius: 0,
      bg: t().surface,
      borderWidth: 0,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      px: 4,
      py: 2,
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      noWrap: true,
      grow: 1,
      minW: 0,
    }),
    props.titleStyle
  );
  const collapseButtonStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce(), { w: 24, h: 24, minW: 24, minH: 24, radius: 6 }),
      shrink: 0,
    }),
    props.collapseButtonStyle
  );
  const groupStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start" }),
    props.groupStyle
  );
  const groupHeaderStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fill",
      minW: 0,
      px: 8,
      py: 4,
      radius: 6,
      borderWidth: 0,
      bg: "#00000000",
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    props.groupHeaderStyle
  );
  const groupLabelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: 600,
      letterSpacing: 0.4,
      noWrap: true,
    }),
    props.groupLabelStyle
  );
  const itemsStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start" }),
    props.itemsStyle
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      px: 9,
      py: 7,
      h: 34,
      minH: 34,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed },
      checked: { bg: t().accentSubtle, fg: t().foreground },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.itemStyle
  );
  const activeItemStyle = mergeStyle(
    (): StyleSpec => ({
      bg: t().accentSubtle,
      fg: t().foreground,
    }),
    props.activeItemStyle
  );
  const itemLabelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
      grow: 1,
      minW: 0,
    }),
    props.itemLabelStyle
  );
  const iconStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.base,
      fontWeight: 600,
      noWrap: true,
      shrink: 0,
    }),
    props.iconStyle
  );
  const badgeStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontFeatures: "tnum",
      noWrap: true,
      shrink: 0,
    }),
    props.badgeStyle
  );
  const footerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
      pt: 6,
      borderWidth: 0,
    }),
    props.footerStyle
  );
  const emptyStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      px: 8,
      py: 6,
      noWrap: true,
    }),
    props.emptyStyle
  );
  return (
    <HeadlessSidebar
      {...props}
      collapsible={props.collapsible !== false}
      collapsed={collapsedProp}
      onCollapsedChange={(next: boolean) => {
        localCollapsed.set(next);
        if (props.onCollapsedChange) props.onCollapsedChange(next);
      }}
      style={() => {
        const base = style() as StyleSpec;
        const targetWidth = collapsed() ? collapsedWidth : width;
        return { ...base, w: targetWidth, maxW: targetWidth };
      }}
      headerStyle={headerStyle}
      titleStyle={titleStyle}
      collapseButtonStyle={collapseButtonStyle}
      groupStyle={groupStyle}
      groupHeaderStyle={groupHeaderStyle}
      groupLabelStyle={groupLabelStyle}
      itemsStyle={itemsStyle}
      itemStyle={itemStyle}
      activeItemStyle={activeItemStyle}
      itemLabelStyle={itemLabelStyle}
      iconStyle={iconStyle}
      badgeStyle={badgeStyle}
      footerStyle={footerStyle}
      emptyStyle={emptyStyle}
    />
  );
}
