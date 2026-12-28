import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessTabs, type HeadlessTabsProps } from "../headless/disclosure/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion } from "./styles";

export interface UIArcTabsProps extends HeadlessTabsProps {}

/** UIArc tabs: pill tray with a raised active tab and content panel. */
export function UIArcTabs(props: UIArcTabsProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      alignSelf: "start",
      gap: 2,
      p: 3,
      radius: 10,
      w: "fit",
      bg: t().surfaceMuted,
    }),
    props.listStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => ({
      px: 12,
      py: 7,
      h: 32,
      minH: 32,
      w: "fit",
      shrink: 0,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      cursor: "pointer",
      hover: { fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.tabStyle
  );
  const activeTabStyle = mergeStyle(
    (): StyleSpec => ({
      bg: t().surface,
      fg: t().foreground,
      shadow: t().shadows.resting,
    }),
    props.activeTabStyle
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
      w: "fill",
      minW: 0,
      gap: 6,
    }),
    props.panelStyle
  );
  const contentStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.contentStyle
  );
  return (
    <HeadlessTabs
      {...props}
      style={style}
      listStyle={listStyle}
      tabStyle={tabStyle}
      activeTabStyle={activeTabStyle}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      contentStyle={contentStyle}
    />
  );
}
