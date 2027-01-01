import type { ShadowSpec, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessReorderableList,
  type ReorderableItem,
  type ReorderableListProps,
} from "../headless/collections/index";
import { mergeStyle, resolveStyleSpec } from "../shared/style";
import { MotionTokens, TypeScale, alpha } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcTheme } from "./styles";

interface RowState {
  dragging: () => boolean;
  dropTarget: () => boolean;
  selected: () => boolean;
  ghost?: () => boolean;
}

export interface UIArcReorderableListProps extends ReorderableListProps {}

/** UIArc reorderable list: bordered list, 56px rows, drag handle, drag copy, drop line and focus ring. */
export function UIArcReorderableList(props: UIArcReorderableListProps): unknown {
  const { t, reduce } = uiarcTheme();
  const rowHeight = Math.max(1, Number(props.rowHeight ?? 56) || 56);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      minH: 0,
      p: 6,
      gap: 0,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      overflow: "scroll",
    }),
    props.style
  );
  const rowStyle = (
    item: ReorderableItem,
    index: number,
    state: RowState
  ): (() => StyleSpec) => {
    const upstream = props.rowStyle;
    return (): StyleSpec => {
      const tk = t();
      const dragging = state.dragging();
      const ghost = state.ghost ? state.ghost() : false;
      const tone = (c: string) => (ghost ? alpha(c, 0.75) : c);
      const shadow: ShadowSpec[] = tk.shadows.floating.map((layer) => ({
        ...layer,
        color: alpha(String(layer.color ?? "#000000"), ghost ? 0.75 : 1),
      }));
      const base: StyleSpec = {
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
        borderColor: tone(dragging ? tk.borderStrong : "#00000000"),
        bg: tone(dragging ? tk.surfaceRaised : state.selected() ? tk.surfaceMuted : "#00000000"),
        fg: tone(tk.foreground),
        cursor: "default",
        hover: { bg: dragging ? tk.surfaceRaised : tk.surfaceMuted },
        animate: reduce()
          ? { duration: -1, colors: true, shadow: true, pose: true }
          : { spring: { ...MotionTokens.spring.snappy }, colors: true, shadow: true, pose: true },
      };
      if (dragging) {
        base.scale = reduce() ? 1 : 1.015;
        base.shadow = shadow;
      }
      const user = resolveStyleSpec(upstream ? upstream(item, index, state) : undefined);
      return { ...base, ...user };
    };
  };
  const handleStyle = (item: ReorderableItem, state: RowState): StyleSpec => {
    const tk = t();
    const dragging = state.dragging();
    const ghost = state.ghost ? state.ghost() : false;
    const tone = (c: string) => (ghost ? alpha(c, 0.75) : c);
    const base: StyleSpec = {
      w: 36,
      h: 36,
      minW: 36,
      minH: 36,
      p: 0,
      radius: 8,
      borderWidth: 0,
      bg: tone(dragging ? tk.border : tk.surfaceMuted),
      fg: tone(dragging ? tk.foreground : tk.textMuted),
      cursor: dragging ? "grabbing" : "grab",
      hover: dragging ? {} : { bg: tk.border, fg: tk.foreground },
      animate: reduce()
        ? { duration: -1, colors: true }
        : {
            duration: MotionTokens.duration.fast,
            easing: MotionTokens.ease.standard,
            colors: true,
          },
    };
    const upstream = props.handleStyle;
    let user: StyleSpec = {};
    if (typeof upstream === "function") {
      if ((upstream as any).length >= 2) user = resolveStyleSpec((upstream as any)(item, state));
      else user = resolveStyleSpec(upstream as any);
    } else if (upstream) {
      user = upstream;
    }
    return { ...base, ...user };
  };
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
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
  const positionStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontFeatures: "tnum",
      noWrap: true,
      shrink: 0,
    }),
    props.positionStyle
  );
  const moveAnimation: StyleSpec["animate"] = reduce()
    ? { duration: -1, position: true }
    : { spring: { ...MotionTokens.spring.smooth }, position: true };
  return (
    <HeadlessReorderableList
      {...props}
      rowHeight={rowHeight}
      style={style}
      rowStyle={rowStyle as any}
      handleStyle={handleStyle as any}
      labelStyle={labelStyle}
      descriptionStyle={descriptionStyle}
      positionStyle={positionStyle}
      moveAnimation={props.moveAnimation ?? moveAnimation}
      dropIndicatorColor={props.dropIndicatorColor ?? "#2563eb"}
      focusRingStyle={(): StyleSpec => ({
        borderColor: t().focus,
        radius: 16,
      })}
      showDividers={props.showDividers === undefined ? true : props.showDividers}
      dividerColor={props.dividerColor || t().borderSubtle}
      renderHandle={
        props.renderHandle ||
        (() => <UIArcIcon name="GripVertical" size={16} tone="inherit" accessHidden />)
      }
    />
  );
}
