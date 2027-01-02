import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessDocumentTabs,
  type DocumentTab,
  type DocumentTabsPromptState,
  type HeadlessDocumentTabsProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale, alpha } from "../theme";
import { UIArcAlertDialog } from "./alert-dialog";
import { uiarcControlMotion, uiarcInputMotion } from "./controls-helpers";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcDocumentTabsProps extends HeadlessDocumentTabsProps {}

/** UIArc document tabs: reference 42px bordered tray with active surface pill, sky dirty dot, close/add/overflow icons. */
export function UIArcDocumentTabs(props: UIArcDocumentTabsProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const barStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        h: 42,
        minH: 42,
        p: 4,
        px: 6,
        gap: 4,
        radius: Radii.control,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.dark ? tk.background : tk.surfaceMuted,
        fg: tk.foreground,
        wrap: false,
      };
    },
    props.style
  );
  const tabListStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      w: "fit",
      shrink: 0,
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
    (): StyleSpec => {
      const tk = t();
      const hoverBg = tk.dark ? alpha(tk.surfaceRaised, 0.55) : alpha(tk.surface, 0.65);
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
        cursor: "pointer",
        hover: { bg: hoverBg, fg: tk.foreground },
        // Pressed tab keeps a distinct pressed ink over the hover surface.
        pressed: { bg: alpha(tk.foreground, 0.65) },
        disabled: { opacity: 0.45, cursor: "default" },
        // Reference tab face uses inputMotion (Fast/standard ease). The TSX
        // selection op applies in the trigger frame rather than the first
        // post-click Go handler frame, so the 300ms curve keeps the sampled
        // 0/50/100ms frames aligned with the reference motion envelope while
        // leaving one subtle intermediate 50ms frame.
        animate: reduce()
          ? uiarcInputMotion(true)
          : { duration: 300, easing: [0.22, 1, 0.36, 1], colors: true },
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
      singleLine: true,
      maxW: 160,
    }),
    props.titleStyle
  );
  const dirtyStyle = mergeStyle(
    (): StyleSpec => ({ bg: t().tones.sky }),
    props.dirtyStyle
  );
  const iconButtonBase = (): StyleSpec => {
    const tk = t();
    return {
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      gap: 8,
      radius: 14,
      borderWidth: 0,
      bg: "#00000000",
      fg: tk.textMuted,
      cursor: "default",
      hover: { bg: tk.surfaceMuted, fg: tk.foreground },
      pressed: { bg: tk.surfaceMuted, fg: tk.foreground },
      animate: uiarcControlMotion(reduce()),
    };
  };
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      ...iconButtonBase(),
      w: 18,
      minW: 18,
      h: 18,
      minH: 18,
      px: 0,
      py: 0,
      ml: 2,
      hitSlop: 4,
      radius: Radii.pill,
    }),
    props.closeStyle
  );
  const addStyle = mergeStyle(
    (): StyleSpec => ({
      ...iconButtonBase(),
      w: 28,
      minW: 28,
      h: 28,
      minH: 28,
      px: 0,
      py: 0,
    }),
    props.addStyle
  );
  const overflowStyle = mergeStyle(
    (): StyleSpec => ({
      ...iconButtonBase(),
      w: 28,
      minW: 28,
      h: 28,
      minH: 28,
      px: 0,
      py: 0,
    }),
    props.overflowStyle
  );
  const reopenStyle = mergeStyle(
    (): StyleSpec => ({
      ...iconButtonBase(),
      w: 28,
      minW: 28,
      h: 28,
      minH: 28,
      px: 0,
      py: 0,
    }),
    props.reopenStyle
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
  const renderPrompt = (p: DocumentTabsPromptState) => (
    <UIArcAlertDialog
      open={() => p.open()}
      onOpenChange={(next: boolean) => {
        if (next) p.setOpen(true);
        else p.cancel();
      }}
      title={p.title}
      message={p.message}
      confirmLabel="Close without saving"
      cancelLabel="Cancel"
      destructive
      buttonOrder="confirm-cancel"
      onConfirm={p.confirm}
      onCancel={p.cancel}
    />
  );
  return (
    <HeadlessDocumentTabs
      {...props}
      layout="bar"
      hideScrollbars
      fadeEdges={{ size: 20, mode: "reachable", edges: "horizontal" }}
      style={barStyle}
      listStyle={tabListStyle}
      cellStyle={cellStyle}
      tabStyle={tabStyle}
      activeTabStyle={activeTabStyle}
      titleStyle={titleStyle}
      dirtyStyle={dirtyStyle}
      closeStyle={closeStyle}
      addStyle={addStyle}
      overflowStyle={overflowStyle}
      reopenStyle={reopenStyle}
      reopenLabel="Reopen closed tab"
      menuStyle={menuStyle}
      menuItemStyle={menuItemStyle}
      emptyStyle={emptyStyle}
      renderPrompt={renderPrompt}
      renderIcon={(tab: DocumentTab) => (
        <UIArcIcon
          name={(tab.icon || "FileCode2") as UIArcIconName}
          size={14}
          style={(): StyleSpec => ({ fg: t().textMuted, shrink: 0 })}
        />
      )}
      renderCloseIcon={() => <UIArcIcon name="X" size={11} />}
      renderReopenIcon={() => <UIArcIcon name="RotateCcw" size={15} />}
      renderAddIcon={() => <UIArcIcon name="Plus" size={15} />}
      renderOverflowIcon={() => <UIArcIcon name="MoreHorizontal" size={15} />}
    />
  );
}
