import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDocumentTabs,
  type HeadlessDocumentTabsProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcDocumentTabsProps extends HeadlessDocumentTabsProps {}

/** UIArc document tabs: tray tab strip with active document pill, dirty dot, close/add controls and overflow menu. */
export function UIArcDocumentTabs(props: UIArcDocumentTabsProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fill",
      minW: 0,
      p: 3,
      radius: 10,
      bg: t().surfaceMuted,
      animate: uiarcMotion(reduce()),
    }),
    props.listStyle
  );
  const cellStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 1,
      w: "fit",
      shrink: 0,
    }),
    props.cellStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 5,
      w: "fit",
      minW: 0,
      shrink: 0,
      px: 9,
      py: 6,
      h: 30,
      minH: 30,
      radius: 7,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.45, cursor: "default" },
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
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.titleStyle
  );
  const dirtyStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().accent,
      fontSize: TypeScale.sm,
      fontWeight: 700,
      noWrap: true,
    }),
    props.dirtyStyle
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce(), {
        w: 20,
        h: 20,
        minW: 20,
        minH: 20,
        radius: 5,
        fontSize: TypeScale.xs,
      }),
      fg: t().textMuted,
      hover: { bg: t().surfaceHover, fg: t().foreground },
      disabled: { opacity: 0.4, cursor: "default" },
    }),
    props.closeStyle
  );
  const addStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce(), {
        w: 26,
        h: 26,
        minW: 26,
        minH: 26,
        radius: 7,
      }),
      shrink: 0,
    }),
    props.addStyle
  );
  const overflowStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce(), {
        w: 26,
        h: 26,
        minW: 26,
        minH: 26,
        radius: 7,
      }),
      shrink: 0,
    }),
    props.overflowStyle
  );
  const menuStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 4,
      gap: 2,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      shadow: t().shadows.floating,
    }),
    props.menuStyle
  );
  const menuItemStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      px: 8,
      py: 5,
      radius: 7,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      checked: { bg: t().accentSubtle },
    }),
    props.menuItemStyle
  );
  const emptyStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      px: 6,
      py: 6,
      noWrap: true,
    }),
    props.emptyStyle
  );
  return (
    <HeadlessDocumentTabs
      {...props}
      style={style}
      listStyle={listStyle}
      cellStyle={cellStyle}
      tabStyle={tabStyle}
      activeTabStyle={activeTabStyle}
      titleStyle={titleStyle}
      dirtyStyle={dirtyStyle}
      closeStyle={closeStyle}
      addStyle={addStyle}
      overflowStyle={overflowStyle}
      menuStyle={menuStyle}
      menuItemStyle={menuItemStyle}
      emptyStyle={emptyStyle}
    />
  );
}
