import { signal } from "@mygo-tsx/core";
import type { ScrollbarStyleSpec, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSidebar,
  type HeadlessSidebarProps,
} from "../headless/workspace/index";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale, alpha, mix } from "../theme";
import { UIArcBadge } from "./badge";
import { uiarcControlMotion, uiarcInputMotion } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcSidebarProps extends HeadlessSidebarProps {
  /** Default sidebar width in DIPs (reference 224). */
  width?: number;
  /** Default collapsed rail width in DIPs. */
  collapsedWidth?: number;
}

/**
 * UIArc sidebar: reference 224px navigation surface with right hairline,
 * neutral SurfaceMuted selection, 12px Medium muted section headers with
 * rotating chevrons and counts, 34px rows, 16px icons and badges.
 */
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
    (): StyleSpec => {
      const tk = t();
      const targetWidth = collapsed() ? collapsedWidth : width;
      return {
        w: targetWidth,
        minW: 0,
        minH: 0,
        shrink: 0,
        gap: 0,
        p: 0,
        radius: 0,
        bg: tk.background,
        fg: tk.foreground,
        borderWidth: 0,
        borderRightWidth: props.borderless ? 0 : 1,
        borderColor: tk.border,
        // The fixture card clips the reference outer focus ring; keep a
        // subtle inside ring so keyboard focus remains visible on the tree.
        focusRing: { color: mix(tk.foreground, tk.background, 0.92), offset: -2 },
      };
    },
    props.style
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      w: "fill",
      minW: 0,
      grow: 1,
      minH: 0,
      p: 10,
      gap: 2,
      align: "stretch",
    }),
    props.bodyStyle
  );
  const scrollbar = (): ScrollbarStyleSpec => {
    const tk = t();
    return {
      trackWidth: 11,
      thumbWidth: 5,
      radius: 999,
      minLength: 28,
      thumb: alpha(tk.foreground, 0.28),
      hover: alpha(tk.foreground, 0.48),
      active: alpha(tk.foreground, 0.62),
    };
  };
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      px: 10,
      py: 2,
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
      grow: 1,
      minW: 0,
    }),
    props.titleStyle
  );
  const collapseButtonStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 22,
        minW: 22,
        h: 22,
        minH: 22,
        px: 0,
        py: 0,
        radius: 6,
        borderWidth: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        cursor: "pointer",
        hover: { bg: tk.surfaceMuted, fg: tk.foreground },
        pressed: { bg: tk.surfacePressed },
        disabled: { opacity: 0.45, cursor: "default" },
        shrink: 0,
      };
    },
    props.collapseButtonStyle
  );
  const groupStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start", pt: 8, shrink: 0 }),
    props.groupStyle
  );
  const groupHeaderStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        gap: 6,
        w: "fill",
        minW: 0,
        px: 8,
        py: 5,
        radius: 8,
        shrink: 0,
        borderWidth: 0,
        bg: "#00000000",
        cursor: "pointer",
        hover: { bg: tk.surfaceMuted },
        disabled: { opacity: 0.45, cursor: "default" },
        animate: uiarcInputMotion(reduce()),
      };
    },
    props.groupHeaderStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 2,
      pt: 0,
      pr: 0,
      pb: 0,
      pl: 17,
      shrink: 0,
      align: "start",
      animate: { spring: { ...MotionTokens.spring.smooth } },
      enter: { collapse: true },
      exit: { collapse: true },
    }),
    props.panelStyle
  );
  const groupLabelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
      singleLine: true,
      grow: 1,
      minW: 0,
    }),
    props.groupLabelStyle
  );
  const groupCountStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.bodyWeight,
      fontFeatures: "tnum",
      noWrap: true,
      shrink: 0,
    }),
    props.groupCountStyle
  );
  const itemsStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start", shrink: 0 }),
    props.itemsStyle
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        gap: 8,
        w: "fill",
        minW: 0,
        px: 10,
        py: 7,
        radius: 8,
        borderWidth: 0,
        shrink: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.bodyWeight,
        noWrap: true,
        cursor: "pointer",
        hover: { bg: tk.surfaceHover, fg: tk.foreground },
        disabled: { opacity: 0.45, cursor: "default" },
        // Selected row color/pose transition uses the shared Snappy spring so
        // the 50/100/200ms acceptance frames carry the reference color change.
        animate: uiarcControlMotion(reduce()),
      };
    },
    props.itemStyle
  );
  const activeItemStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        bg: tk.surfaceMuted,
        fg: tk.foreground,
        fontWeight: TypeScale.labelWeight,
        hover: { bg: tk.surfaceMuted, fg: tk.foreground },
      };
    },
    props.activeItemStyle
  );
  const itemLabelStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: TypeScale.sm,
      noWrap: true,
      singleLine: true,
      grow: 1,
      minW: 0,
    }),
    props.itemLabelStyle
  );
  const iconStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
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
    (): StyleSpec => {
      const tk = t();
      return {
        w: "fill",
        minW: 0,
        gap: 6,
        pt: 6,
        px: 10,
        shrink: 0,
        borderWidth: 0,
        borderTopWidth: 1,
        borderColor: tk.borderSubtle,
      };
    },
    props.footerStyle
  );
  const emptyStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      px: 10,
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
      fadeEdges={props.fadeEdges === true}
      scrollbar={scrollbar}
      style={style}
      bodyStyle={bodyStyle}
      headerStyle={headerStyle}
      titleStyle={titleStyle}
      collapseButtonStyle={collapseButtonStyle}
      groupStyle={groupStyle}
      groupHeaderStyle={groupHeaderStyle}
      panelStyle={panelStyle}
      groupLabelStyle={groupLabelStyle}
      groupCountStyle={groupCountStyle}
      itemsStyle={itemsStyle}
      itemStyle={itemStyle}
      activeItemStyle={activeItemStyle}
      itemLabelStyle={itemLabelStyle}
      iconStyle={iconStyle}
      badgeStyle={badgeStyle}
      footerStyle={footerStyle}
      emptyStyle={emptyStyle}
      renderBadge={(badge: string) => <UIArcBadge text={badge} />}
      renderGroupChevron={(open: boolean) => (
        <UIArcIcon
          name="ChevronRight"
          size={13}
          style={(): StyleSpec => ({
            fg: t().textMuted,
            shrink: 0,
            rotate: open ? 90 : 0,
            animate: reduce()
              ? { duration: -1, pose: true, colors: true }
              : { spring: { ...MotionTokens.spring.snappy }, pose: true, colors: true },
          })}
          contentTransition={{ animation: { spring: { duration: 260, bounce: 0 } } }}
        />
      )}
      renderCollapseIcon={(isCollapsed: boolean) => (
        <UIArcIcon
          name={isCollapsed ? "PanelLeftOpen" : "PanelLeftClose"}
          size={16}
          style={(): StyleSpec => ({ fg: t().textSecondary, shrink: 0 })}
        />
      )}
    />
  );
}
