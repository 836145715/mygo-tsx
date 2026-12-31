import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDocumentTabs,
  type DocumentTab,
  type HeadlessDocumentTabsProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale, alpha } from "../theme";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcDocumentTabsProps extends HeadlessDocumentTabsProps {}

/** UIArc document tabs: reference 42px bordered tray with active surface pill, sky dirty dot, close/add/overflow icons. */
export function UIArcDocumentTabs(props: UIArcDocumentTabsProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 4, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        gap: 4,
        w: "fill",
        minW: 0,
        h: 42,
        minH: 42,
        p: 4,
        px: 6,
        radius: Radii.control,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.dark ? tk.background : tk.surfaceMuted,
        fg: tk.foreground,
        wrap: false,
        animate: uiarcMotion(reduce()),
      };
    },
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
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        gap: 7,
        w: "fit",
        minW: 0,
        shrink: 0,
        h: 32,
        minH: 32,
        pl: 10,
        pr: 8,
        py: 0,
        radius: 14,
        borderWidth: 1,
        borderColor: "#00000000",
        bg: "#00000000",
        fg: tk.textSecondary,
        fontSize: TypeScale.sm,
        fontWeight: TypeScale.labelWeight,
        cursor: "pointer",
        hover: {
          bg: tk.dark ? alpha(tk.surfaceRaised, 0.55) : alpha(tk.surface, 0.65),
          fg: tk.foreground,
        },
        pressed: { bg: tk.surfaceMuted },
        disabled: { opacity: 0.45, cursor: "default" },
        animate: uiarcMotion(reduce()),
      };
    },
    props.tabStyle
  );
  const activeTabStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        bg: tk.dark ? tk.surfaceRaised : tk.surface,
        borderColor: tk.dark ? tk.borderStrong : tk.border,
        fg: tk.foreground,
        shadow: tk.shadows.resting,
      };
    },
    props.activeTabStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
      singleLine: true,
      maxW: 160,
      maxLines: 1,
    }),
    props.titleStyle
  );
  const dirtyStyle = mergeStyle(
    (): StyleSpec => ({ bg: t().tones.sky }),
    props.dirtyStyle
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 18,
        minW: 18,
        h: 18,
        minH: 18,
        px: 0,
        py: 0,
        ml: 2,
        radius: Radii.pill,
        borderWidth: 0,
        bg: "#00000000",
        fg: tk.textMuted,
        cursor: "pointer",
        hover: { bg: tk.surfaceHover, fg: tk.foreground },
        disabled: { opacity: 0.4, cursor: "default" },
        animate: uiarcMotion(reduce()),
      };
    },
    props.closeStyle
  );
  const addStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 28,
        minW: 28,
        h: 28,
        minH: 28,
        px: 0,
        py: 0,
        radius: 14,
        borderWidth: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        cursor: "pointer",
        hover: { bg: tk.surfaceHover, fg: tk.foreground },
        disabled: { opacity: 0.4, cursor: "default" },
        shrink: 0,
      };
    },
    props.addStyle
  );
  const overflowStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: 28,
        minW: 28,
        h: 28,
        minH: 28,
        px: 0,
        py: 0,
        radius: 14,
        borderWidth: 0,
        bg: "#00000000",
        fg: tk.textSecondary,
        cursor: "pointer",
        hover: { bg: tk.surfaceHover, fg: tk.foreground },
        shrink: 0,
      };
    },
    props.overflowStyle
  );
  const menuStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        w: "fill",
        minW: 0,
        p: 4,
        gap: 2,
        radius: 14,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.surface,
        shadow: tk.shadows.floating,
      };
    },
    props.menuStyle
  );
  const menuItemStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        px: 8,
        py: 5,
        radius: 8,
        fg: tk.foreground,
        fontSize: TypeScale.sm,
        cursor: "pointer",
        hover: { bg: tk.surfaceHover },
      };
    },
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
      renderIcon={(tab: DocumentTab) => (
        <UIArcIcon
          name={(tab.icon || "FileCode2") as UIArcIconName}
          size={14}
          style={(): StyleSpec => ({ fg: t().textMuted, shrink: 0 })}
        />
      )}
      renderCloseIcon={() => <UIArcIcon name="X" size={11} />}
      renderAddIcon={() => <UIArcIcon name="Plus" size={15} />}
      renderOverflowIcon={() => <UIArcIcon name="MoreHorizontal" size={15} />}
    />
  );
}
