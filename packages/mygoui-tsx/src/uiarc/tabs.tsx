import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessTabs, type HeadlessTabsProps } from "../headless/disclosure/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { raisedTabStyle, trayStyle, underlineTabStyle } from "./choices-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcTabsProps extends HeadlessTabsProps {}

/** UIArc tabs: 18px tray, p4, raised Surface+Border+Resting active indicator. */
export function UIArcTabs(props: UIArcTabsProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec =>
      trayStyle(t(), reduce(), 4, 4, t().surfaceMuted, {
        alignSelf: "start",
      }),
    props.listStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec =>
      raisedTabStyle(t(), reduce(), t().accentStrong, 14, true),
    props.tabStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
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
    (): StyleSpec => ({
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
      activeTabStyle={props.activeTabStyle ?? {}}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      contentStyle={contentStyle}
    />
  );
}

/** UIArc underline tabs: 2px Foreground active bar, neutral text colors. */
export function UIArcTabsUnderline(props: UIArcTabsProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      alignSelf: "start",
      gap: 4,
      borderWidth: 0,
      borderBottomWidth: 1,
      borderColor: t().borderSubtle,
      w: "fit",
    }),
    props.listStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => underlineTabStyle(t(), reduce()),
    props.tabStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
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
    (): StyleSpec => ({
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
      activeTabStyle={props.activeTabStyle ?? {}}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      contentStyle={contentStyle}
    />
  );
}
