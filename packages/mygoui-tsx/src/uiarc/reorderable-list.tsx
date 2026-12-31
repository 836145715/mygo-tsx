import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessReorderableList,
  type ReorderableItem,
  type ReorderableListProps,
} from "../headless/collections/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcReorderableListProps extends ReorderableListProps {}

/** UIArc reorderable list: 56px rows, 36px drag handle, elevation while dragging. */
export function UIArcReorderableList(props: UIArcReorderableListProps): unknown {
  const { t, reduce } = uiarcTheme();
  const rowHeight = Math.max(1, Number(props.rowHeight ?? 56) || 56);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      alignSelf: "start",
      p: 6,
      gap: 0,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      overflow: "clip",
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const rowStyle = (
    item: ReorderableItem,
    index: number,
    state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean }
  ): StyleSpec | (() => StyleSpec) => {
    const upstream = props.rowStyle ? props.rowStyle(item, index, state) : undefined;
    const base = (): StyleSpec => {
      const tk = t();
      const dragging = state.dragging();
      const drop = state.dropTarget();
      const spec: StyleSpec = {
        direction: "horizontal",
        align: "center",
        gap: 12,
        w: "fill",
        minW: 0,
        pt: 7,
        pr: 14,
        pb: 7,
        pl: 7,
        radius: 6,
        borderWidth: 1,
        borderColor: dragging ? tk.borderStrong : drop ? tk.accent : "#00000000",
        bg: dragging ? tk.surfaceRaised : drop ? tk.accentSubtle : "#00000000",
        fg: tk.foreground,
        cursor: "default",
        hover: { bg: dragging ? tk.surfaceRaised : drop ? tk.accentSubtle : tk.surfaceMuted },
        animate: uiarcMotion(reduce()),
      };
      if (dragging) {
        spec.scale = reduce() ? 1 : 1.015;
        spec.shadow = tk.shadows.floating;
      }
      return spec;
    };
    return mergeStyle(base as () => StyleSpec, upstream as any);
  };
  const handleStyle = (
    _item: ReorderableItem,
    state: { dragging: () => boolean; dropTarget: () => boolean; selected: () => boolean }
  ): StyleSpec => {
    const tk = t();
    const dragging = state.dragging();
    if (dragging) {
      return {
        w: 36,
        h: 36,
        minW: 36,
        minH: 36,
        p: 0,
        radius: 8,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 0,
        bg: tk.border,
        fg: tk.foreground,
        cursor: "grabbing",
        animate: uiarcMotion(reduce()),
      };
    }
    return {
      w: 36,
      h: 36,
      minW: 36,
      minH: 36,
      p: 0,
      radius: 8,
      align: "center",
      justify: "center",
      shrink: 0,
      borderWidth: 0,
      bg: tk.surfaceMuted,
      fg: tk.textMuted,
      cursor: "grab",
      hover: { bg: tk.border, fg: tk.foreground },
      animate: uiarcMotion(reduce()),
    };
  };
  const buttonStyle = mergeStyle(
    (): StyleSpec => ({
      w: 0,
      minW: 0,
      h: 0,
      minH: 0,
      p: 0,
      overflow: "clip",
      opacity: 0,
      borderWidth: 0,
      bg: "#00000000",
      cursor: "default",
    }),
    props.buttonStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      noWrap: true,
    }),
    props.labelStyle
  );
  const descriptionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.descriptionStyle
  );
  const positionStyle = (): StyleSpec => ({
    fg: t().textMuted,
    fontSize: TypeScale.xs,
    fontFeatures: "tnum",
    noWrap: true,
    shrink: 0,
  });
  return (
    <HeadlessReorderableList
      {...props}
      rowHeight={rowHeight}
      fadeEdges={props.fadeEdges === undefined ? { edges: "vertical", size: 18 } : props.fadeEdges}
      style={style}
      rowStyle={rowStyle}
      handleStyle={handleStyle as any}
      buttonStyle={buttonStyle}
      labelStyle={labelStyle}
      descriptionStyle={descriptionStyle}
      positionStyle={props.positionStyle || positionStyle}
      showDividers={props.showDividers === undefined ? true : props.showDividers}
      dividerColor={props.dividerColor || t().borderSubtle}
      renderHandle={
        props.renderHandle ||
        (() => <UIArcIcon name="GripVertical" size={16} />)
      }
      renderMoveUp={
        props.renderMoveUp ||
        ((_item, disabled) => (
          <UIArcIcon name="ChevronUp" size={14} tone={disabled() ? "muted" : "secondary"} />
        ))
      }
      renderMoveDown={
        props.renderMoveDown ||
        ((_item, disabled) => (
          <UIArcIcon name="ChevronDown" size={14} tone={disabled() ? "muted" : "secondary"} />
        ))
      }
    />
  );
}
